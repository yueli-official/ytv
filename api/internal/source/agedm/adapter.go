// Package agedm reads the public AGE mobile catalog. Only the reviewed FF
// route is supported. The browser fetches media directly.
package agedm

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/yueli-official/ytv/api/internal/source"
)

const (
	endpoint  = "https://api.agedm.io/v2/"
	player    = "https://m3u8.wuzhoupai.com:8443/?url="
	line      = "ffm3u8"
	mediaHost = "vip.ffzy-plays.com"
)

func Definition() source.Definition {
	return source.Definition{
		Key: "age", Name: "AGE动漫", Kind: source.KindAGE, Catalog: "AGE", CatalogVersion: "v2",
		Endpoint: endpoint, PlaybackHosts: []string{mediaHost},
		ImageHosts:           []string{"gimg0.baidu.com", "gimg1.baidu.com", "gimg2.baidu.com", "gimg3.baidu.com", "gimg4.baidu.com"},
		InitiallyUninstalled: true, Priority: 200,
		Compatibility: []source.CompatibilityNotice{{Level: "notice", Code: "age_ff", Message: "仅支持搜索和公开的 FF 线路。部分搜索结果可能无法播放。"}},
	}
}

type Adapter struct{ client *http.Client }

func New(timeout time.Duration) *Adapter {
	return &Adapter{client: &http.Client{Timeout: timeout, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}

// Keep upstream URLs (which can contain player parameters) out of errors.
func (a *Adapter) read(ctx context.Context, target string, limit int64) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil {
		return nil, source.ErrUnavailable
	}
	req.Header.Set("User-Agent", "YTV/1.0")
	res, err := a.client.Do(req)
	if err != nil {
		return nil, source.ErrUnavailable
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, source.ErrUnavailable
	}
	data, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if err != nil || int64(len(data)) > limit {
		return nil, source.ErrUnavailable
	}
	return data, nil
}

type video struct {
	ID                              int64
	Name, Premiere, Cover, Uptodate string
}

func (v video) title(d source.Definition) source.Title {
	year, _, _ := strings.Cut(v.Premiere, "-")
	if n, err := strconv.Atoi(year); err != nil || n < 1000 || n > 9999 {
		year = ""
	}
	return source.Title{
		Locator:    source.TitleLocator{SourceKey: d.Key, ExternalID: strconv.FormatInt(v.ID, 10)},
		SourceName: d.Name, Name: strings.TrimSpace(v.Name), Year: year, Category: "动漫",
		Remarks: v.Uptodate, ImageURL: source.AllowedImageURL(d, v.Cover),
	}
}

func (*Adapter) Browse(context.Context, source.Definition, int) (source.Page, error) {
	return source.Page{}, nil
}

func (a *Adapter) Search(ctx context.Context, d source.Definition, q source.Query) (source.Page, error) {
	page := max(q.Page, 1)
	params := url.Values{"query": {strings.TrimSpace(q.Text)}, "page": {strconv.Itoa(page)}}
	body, err := a.read(ctx, endpoint+"search?"+params.Encode(), 2<<20)
	if err != nil {
		return source.Page{}, err
	}
	var response struct {
		Code int
		Data struct {
			Videos []struct {
				video
				Intro string
			}
			Total, TotalPage int
		}
	}
	if json.Unmarshal(body, &response) != nil || response.Code != 200 || response.Data.Videos == nil {
		return source.Page{}, source.ErrUnavailable
	}
	data := response.Data
	result := source.Page{Total: data.Total, TotalPages: data.TotalPage}
	if page < data.TotalPage {
		result.NextPage = page + 1
	}
	for _, v := range data.Videos {
		if v.ID <= 0 || strings.TrimSpace(v.Name) == "" {
			continue
		}
		title := v.title(d)
		title.Summary = strings.TrimSpace(v.Intro)
		result.Items = append(result.Items, title)
	}
	return result, nil
}

type detailResponse struct {
	Video struct {
		video
		Area       string
		Intro      string `json:"intro_clean"`
		Restricted *int   `json:"cpraid"`
		Playlists  struct {
			FF [][]string `json:"ffm3u8"`
		}
	}
	VIP     *string             `json:"player_vip"`
	Players struct{ ZJ string } `json:"player_jx"`
}

// Tokens are already percent-encoded by AGE. Accept one query value only.
var tokenPattern = regexp.MustCompile(`^(?:[a-zA-Z0-9_.~-]|%[0-9a-fA-F]{2})+$`)

func (a *Adapter) detail(ctx context.Context, d source.Definition, id string) (source.Title, map[string]string, error) {
	n, err := strconv.ParseInt(id, 10, 64)
	if err != nil || n <= 0 || strconv.FormatInt(n, 10) != id {
		return source.Title{}, nil, source.ErrNotFound
	}
	body, err := a.read(ctx, endpoint+"detail/"+id, 4<<20)
	if err != nil {
		return source.Title{}, nil, err
	}
	var response detailResponse
	if json.Unmarshal(body, &response) != nil || response.Video.ID != n || strings.TrimSpace(response.Video.Name) == "" {
		return source.Title{}, nil, source.ErrUnavailable
	}
	v := response.Video
	if v.Restricted == nil || *v.Restricted != 0 || response.VIP == nil || response.Players.ZJ != player {
		return source.Title{}, nil, source.ErrUnavailable
	}
	for _, key := range strings.Split(*response.VIP, ",") {
		if strings.EqualFold(strings.TrimSpace(key), line) {
			return source.Title{}, nil, source.ErrUnavailable
		}
	}
	title := v.title(d)
	title.Area = v.Area
	title.Summary = strings.TrimSpace(v.Intro)
	tokens := make(map[string]string)
	for _, entry := range v.Playlists.FF {
		if len(entry) != 2 || len(entry[1]) > 2048 || !tokenPattern.MatchString(entry[1]) {
			continue
		}
		label := strings.TrimSpace(entry[0])
		if label == "" || len(label) > 96 {
			continue
		}
		// The label is stable across token rotation and playlist reordering.
		key := line + "-" + base64.RawURLEncoding.EncodeToString([]byte(label))
		if _, duplicate := tokens[key]; duplicate {
			return source.Title{}, nil, source.ErrUnavailable
		}
		tokens[key] = entry[1]
		title.Episodes = append(title.Episodes, source.Episode{Key: key, Title: label, LineKey: line, LineName: "FF"})
	}
	if len(tokens) == 0 {
		return source.Title{}, nil, source.ErrUnavailable
	}
	title.EpisodeCount = len(title.Episodes)
	return title, tokens, nil
}

func (a *Adapter) ResolveTitle(ctx context.Context, d source.Definition, loc source.TitleLocator) (source.Title, error) {
	title, _, err := a.detail(ctx, d, loc.ExternalID)
	return title, err
}

// Read the literal assigned by the reviewed player without running its script.
var mediaAssignment = regexp.MustCompile(`(?m)^[ \t]*var[ \t]+Vurl[ \t]*=[ \t]*'(https://[^'\\\s]+)'[ \t]*;`)

func (a *Adapter) ResolveEpisode(ctx context.Context, d source.Definition, loc source.EpisodeLocator) (source.Title, source.Episode, error) {
	title, tokens, err := a.detail(ctx, d, loc.Title.ExternalID)
	if err != nil {
		return source.Title{}, source.Episode{}, err
	}
	for _, ep := range title.Episodes {
		if ep.Key != loc.EpisodeKey {
			continue
		}
		body, err := a.read(ctx, player+tokens[ep.Key], 256<<10)
		if err != nil {
			return source.Title{}, source.Episode{}, err
		}
		matches := mediaAssignment.FindAllSubmatch(body, 2)
		if len(matches) != 1 {
			return source.Title{}, source.Episode{}, source.ErrUnavailable
		}
		u, err := url.Parse(string(matches[0][1]))
		if err != nil || u.User != nil || !slices.Contains(d.PlaybackHosts, u.Host) || !strings.HasSuffix(u.Path, ".m3u8") {
			return source.Title{}, source.Episode{}, source.ErrUnavailable
		}
		ep.PlaybackURL = u.String()
		return title, ep, nil
	}
	return source.Title{}, source.Episode{}, source.ErrNotFound
}

func (a *Adapter) Probe(ctx context.Context, d source.Definition) (source.Health, error) {
	start := time.Now()
	_, err := a.Search(ctx, d, source.Query{Text: "芙莉莲", Page: 1})
	health := source.Health{Available: err == nil, CheckedAt: time.Now(), Latency: time.Since(start)}
	if err != nil {
		health.Detail = "搜索链路检测失败"
	}
	return health, err
}
