package jsoncatalog

import (
	"context"
	"encoding/json"
	"fmt"
	"html"
	"io"
	"net/http"
	"net/url"
	"slices"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/yueli-official/ytv/api/internal/source"
	htmltoken "golang.org/x/net/html"
)

const maxResponseBytes = 4 << 20

type Doer interface {
	Do(*http.Request) (*http.Response, error)
}

type Adapter struct {
	client     Doer
	pageClient Doer
	clock      func() time.Time
	mu         sync.Mutex
	titles     map[source.TitleLocator]catalogTitle
}

type catalogTitle struct {
	title   source.Title
	expires time.Time
}

func New(client Doer) (*Adapter, error) {
	if client == nil {
		return nil, fmt.Errorf("json catalog adapter requires an HTTP client")
	}
	pageClient := client
	if original, ok := client.(*http.Client); ok {
		bounded := *original
		bounded.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
		pageClient = &bounded
	}
	return &Adapter{client: client, pageClient: pageClient, clock: time.Now, titles: make(map[source.TitleLocator]catalogTitle)}, nil
}

func (adapter *Adapter) Browse(ctx context.Context, definition source.Definition, page int) (source.Page, error) {
	if page < 1 {
		page = 1
	}
	response, err := adapter.fetch(ctx, definition, map[string]string{
		"ac": "videolist", "pg": strconv.Itoa(page),
	})
	if err != nil {
		return source.Page{}, err
	}
	return mapPage(definition, response, page), nil
}

// Provider category identifiers belong to the resolved title, never to the caller.
func (adapter *Adapter) Related(ctx context.Context, definition source.Definition, title source.Title) ([]source.Title, error) {
	id, err := strconv.ParseUint(title.CategoryID, 10, 32)
	if err != nil || id == 0 {
		return nil, nil
	}
	response, err := adapter.fetch(ctx, definition, map[string]string{
		"ac": "videolist", "t": strconv.FormatUint(id, 10), "pg": "1",
	})
	if err != nil {
		return nil, err
	}
	return mapPage(definition, response, 1).Items, nil
}

func (adapter *Adapter) Search(ctx context.Context, definition source.Definition, query source.Query) (source.Page, error) {
	text := strings.TrimSpace(query.Text)
	if text == "" {
		return source.Page{}, fmt.Errorf("%w: search text is required", source.ErrInvalid)
	}
	page := query.Page
	if page < 1 {
		page = 1
	}
	response, err := adapter.fetch(ctx, definition, map[string]string{
		"ac": "list", "wd": text, "pg": strconv.Itoa(page),
	})
	if err != nil {
		return source.Page{}, err
	}
	// Search owns the result set and pagination. Some MacCMS providers ignore wd
	// on detail actions and otherwise return their entire catalog here.
	if len(response.List) > 0 {
		ids := make([]string, 0, len(response.List))
		for _, item := range response.List {
			ids = append(ids, string(item.ID))
		}
		details, err := adapter.fetch(ctx, definition, map[string]string{
			"ac": "videolist", "ids": strings.Join(ids, ","),
		})
		if err != nil {
			return source.Page{}, err
		}
		byID := make(map[scalar]vodItem, len(details.List))
		for _, item := range details.List {
			byID[item.ID] = item
		}
		items := make([]vodItem, 0, len(response.List))
		for _, item := range response.List {
			if detail, exists := byID[item.ID]; exists {
				items = append(items, detail)
			}
		}
		response.List = items
	}
	return mapPage(definition, response, page), nil
}

func mapPage(definition source.Definition, response catalogResponse, page int) source.Page {
	items := make([]source.Title, 0, len(response.List))
	for _, item := range response.List {
		title := mapTitle(definition, item)
		if title.Name == "" || title.Locator.ExternalID == "" || title.EpisodeCount == 0 {
			continue
		}
		items = append(items, title)
	}
	next := 0
	if page < response.PageCount {
		next = page + 1
	}
	return source.Page{Items: items, Total: response.Total, NextPage: next, TotalPages: response.PageCount}
}

func (adapter *Adapter) ResolveTitle(ctx context.Context, definition source.Definition, locator source.TitleLocator) (source.Title, error) {
	if strings.TrimSpace(locator.ExternalID) == "" || locator.SourceKey != definition.Key {
		return source.Title{}, fmt.Errorf("%w: source title locator is invalid", source.ErrInvalid)
	}
	// The initial document, player and related shelf all need the same catalog
	// entry. Definitions are fixed for this adapter's lifetime. The registry
	// still checks enablement on each call and owns the editable display name.
	adapter.mu.Lock()
	cached, ok := adapter.titles[locator]
	adapter.mu.Unlock()
	if ok && adapter.clock().Before(cached.expires) {
		title := cached.title
		title.SourceName = definition.Name
		title.Episodes = slices.Clone(title.Episodes)
		return title, nil
	}
	response, err := adapter.fetch(ctx, definition, map[string]string{"ac": "videolist", "ids": locator.ExternalID})
	if err != nil {
		return source.Title{}, err
	}
	if len(response.List) == 0 {
		return source.Title{}, fmt.Errorf("%w: %s/%s", source.ErrNotFound, locator.SourceKey, locator.ExternalID)
	}
	title := mapTitle(definition, response.List[0])
	if title.Locator.ExternalID != locator.ExternalID {
		return source.Title{}, fmt.Errorf("%w: upstream returned another title", source.ErrUnavailable)
	}
	// Keep only small successful catalog responses in memory, never video data
	// or resolved share pages. Expire promptly for rotating media links.
	if len(response.List[0].PlayURL) < 64<<10 && len(title.Episodes) <= 500 {
		entry := catalogTitle{title: title, expires: adapter.clock().Add(20 * time.Second)}
		entry.title.Episodes = slices.Clone(title.Episodes)
		adapter.mu.Lock()
		if len(adapter.titles) >= 128 {
			clear(adapter.titles)
		}
		adapter.titles[locator] = entry
		adapter.mu.Unlock()
	}
	return title, nil
}

func (adapter *Adapter) ResolveEpisode(ctx context.Context, definition source.Definition, locator source.EpisodeLocator) (source.Title, source.Episode, error) {
	title, err := adapter.ResolveTitle(ctx, definition, locator.Title)
	if err != nil {
		return source.Title{}, source.Episode{}, err
	}
	for _, episode := range title.Episodes {
		if episode.Key == locator.EpisodeKey {
			if !isDirectMedia(episode.PlaybackURL) && isReviewedSharePage(definition.Key, episode.PlaybackURL) {
				episode.PlaybackURL, err = adapter.resolveSharePage(ctx, definition.Key, episode.PlaybackURL)
				if err != nil {
					return source.Title{}, source.Episode{}, err
				}
			}
			return title, episode, nil
		}
	}
	return source.Title{}, source.Episode{}, fmt.Errorf("%w: episode %s", source.ErrNotFound, locator.EpisodeKey)
}

func (adapter *Adapter) Probe(ctx context.Context, definition source.Definition) (source.Health, error) {
	started := adapter.clock()
	_, err := adapter.fetch(ctx, definition, map[string]string{"ac": "list"})
	health := source.Health{Available: err == nil, CheckedAt: adapter.clock(), Latency: adapter.clock().Sub(started)}
	if err != nil {
		health.Detail = "catalog request failed"
		return health, err
	}
	health.Detail = "catalog responded"
	return health, nil
}

func (adapter *Adapter) fetch(ctx context.Context, definition source.Definition, query map[string]string) (catalogResponse, error) {
	endpoint, err := url.Parse(definition.Endpoint)
	if err != nil {
		return catalogResponse{}, fmt.Errorf("%w: parse endpoint", source.ErrInvalid)
	}
	values := endpoint.Query()
	for key, value := range query {
		values.Set(key, value)
	}
	endpoint.RawQuery = values.Encode()
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint.String(), nil)
	if err != nil {
		return catalogResponse{}, fmt.Errorf("%w: build request", source.ErrInvalid)
	}
	request.Header.Set("Accept", "application/json")
	request.Header.Set("User-Agent", "YTV/1.0")
	response, err := adapter.client.Do(request)
	if err != nil {
		return catalogResponse{}, fmt.Errorf("%w: %v", source.ErrUnavailable, err)
	}
	defer response.Body.Close()
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		return catalogResponse{}, fmt.Errorf("%w: upstream status %d", source.ErrUnavailable, response.StatusCode)
	}
	decoder := json.NewDecoder(io.LimitReader(response.Body, maxResponseBytes+1))
	decoder.UseNumber()
	var payload catalogResponse
	if err := decoder.Decode(&payload); err != nil {
		return catalogResponse{}, fmt.Errorf("%w: decode catalog response: %v", source.ErrUnavailable, err)
	}
	return payload, nil
}

type catalogResponse struct {
	PageCount int       `json:"pagecount"`
	Total     int       `json:"total"`
	List      []vodItem `json:"list"`
}

type scalar string

func (value *scalar) UnmarshalJSON(data []byte) error {
	text := strings.TrimSpace(string(data))
	if text == "null" || text == "" {
		*value = ""
		return nil
	}
	if strings.HasPrefix(text, "\"") {
		var decoded string
		if err := json.Unmarshal(data, &decoded); err != nil {
			return err
		}
		*value = scalar(decoded)
		return nil
	}
	*value = scalar(text)
	return nil
}

type vodItem struct {
	ID         scalar `json:"vod_id"`
	Name       string `json:"vod_name"`
	Year       scalar `json:"vod_year"`
	Category   string `json:"type_name"`
	CategoryID scalar `json:"type_id"`
	Actors     string `json:"vod_actor"`
	Directors  string `json:"vod_director"`
	Area       string `json:"vod_area"`
	Language   string `json:"vod_lang"`
	Score      scalar `json:"vod_douban_score"`
	Remarks    string `json:"vod_remarks"`
	Summary    string `json:"vod_blurb"`
	Content    string `json:"vod_content"`
	ImageURL   string `json:"vod_pic"`
	PlayURL    string `json:"vod_play_url"`
	PlayFrom   string `json:"vod_play_from"`
}

func mapTitle(definition source.Definition, item vodItem) source.Title {
	episodes := parseLines(item.PlayURL, item.PlayFrom)
	// Assign locators before filtering. Some catalogs put an HTML share page
	// first, or repeat the same stream under two different line names.
	if definition.DirectMediaOnly {
		seen := make(map[string]bool, len(episodes))
		direct := episodes[:0]
		for _, episode := range episodes {
			raw := episode.PlaybackURL
			if seen[raw] || !isDirectMedia(raw) {
				continue
			}
			u, err := url.Parse(raw)
			if err != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil {
				continue
			}
			seen[raw] = true
			direct = append(direct, episode)
		}
		episodes = direct
	}
	return source.Title{
		Locator:    source.TitleLocator{SourceKey: definition.Key, ExternalID: strings.TrimSpace(string(item.ID))},
		SourceName: definition.Name,
		Name:       strings.TrimSpace(item.Name), Year: strings.TrimSpace(string(item.Year)),
		CategoryID: strings.TrimSpace(string(item.CategoryID)),
		Actors:     item.Actors, Directors: item.Directors, Category: strings.TrimSpace(item.Category), Area: strings.TrimSpace(item.Area),
		Language: strings.TrimSpace(item.Language), Score: strings.TrimSpace(string(item.Score)), Remarks: strings.TrimSpace(item.Remarks),
		Summary: synopsis(item), ImageURL: source.AllowedImageURL(definition, item.ImageURL),
		EpisodeCount: source.EpisodeTotal(episodes), Episodes: episodes,
	}
}

// Source summaries are often clipped mid-sentence. Pick the most complete
// plain-text synopsis and never pass catalog markup through to public pages.
func synopsis(item vodItem) string {
	var best string
	for _, raw := range []string{item.Summary, item.Content} {
		if raw == "" {
			continue
		}
		tokenizer := htmltoken.NewTokenizer(strings.NewReader(html.UnescapeString(raw)))
		var text strings.Builder
		skip := false
		for {
			token := tokenizer.Next()
			if token == htmltoken.ErrorToken {
				break
			}
			switch token {
			case htmltoken.StartTagToken, htmltoken.EndTagToken, htmltoken.SelfClosingTagToken:
				name, _ := tokenizer.TagName()
				switch string(name) {
				case "style", "script":
					skip = token == htmltoken.StartTagToken
				case "p", "br", "div":
					text.WriteByte(' ')
				}
			case htmltoken.TextToken:
				if !skip {
					text.Write(tokenizer.Text())
				}
			}
		}
		value := strings.Join(strings.Fields(text.String()), " ")
		if len(value) > len(best) {
			best = value
		}
	}
	chars := []rune(best)
	if len(chars) > 1500 {
		return string(chars[:1499]) + "…"
	}
	return best
}

func parseEpisodes(raw string) []source.Episode {
	parts := strings.Split(raw, "#")
	result := make([]source.Episode, 0, len(parts))
	for _, part := range parts {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		fields := strings.SplitN(part, "$", 2)
		title := ""
		playbackURL := strings.TrimSpace(fields[0])
		if len(fields) == 2 {
			title = strings.TrimSpace(fields[0])
			playbackURL = strings.TrimSpace(fields[1])
		}
		if playbackURL == "" {
			continue
		}
		result = append(result, source.Episode{
			Key: strconv.Itoa(len(result)), Title: title, PlaybackURL: playbackURL,
		})
	}
	return result
}

// MacCMS separates lines with $$$, episodes with # and labels with $.
// Keep the first line's numeric keys so existing links and progress still resolve.
func parseLines(raw, names string) []source.Episode {
	result := make([]source.Episode, 0)
	labels := strings.Split(names, "$$$")
	for index, line := range strings.Split(raw, "$$$") {
		key := strconv.Itoa(index)
		name := "线路 " + strconv.Itoa(index+1)
		if index < len(labels) && strings.TrimSpace(labels[index]) != "" {
			name = strings.TrimSpace(labels[index])
		}
		for _, episode := range parseEpisodes(line) {
			if index > 0 {
				episode.Key = "line" + key + "-" + episode.Key
			}
			episode.LineKey, episode.LineName = key, name
			result = append(result, episode)
		}
	}
	// A catalog may put its share webpage before the native playback line.
	// Prefer playable media while preserving locator keys and upstream order within each class.
	sort.SliceStable(result, func(i, j int) bool {
		return isDirectMedia(result[i].PlaybackURL) && !isDirectMedia(result[j].PlaybackURL)
	})
	return result
}
