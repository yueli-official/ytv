package trending

import (
	"context"
	"fmt"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Bangumi v0 subjects, animation categories TV (1), theatrical (3), WEB (5).
var animeCategories = map[string]string{
	"热门": "1", "高分番剧": "1", "网络动画": "5", "剧场版": "3",
}

var chinaTime = time.FixedZone("UTC+8", 8*60*60)
var bangumiCover = regexp.MustCompile(`^https://lain\.bgm\.tv/r/800/pic/cover/l/[a-f0-9]{2}/[a-f0-9]{2}/[0-9]+(_[a-zA-Z0-9]+)?\.jpg$`)

func (service *Service) bangumi(ctx context.Context, query Query, year string) (Page, error) {
	endpoint, _ := url.Parse("https://api.bgm.tv/v0/subjects")
	values := endpoint.Query()
	values.Set("type", "2")
	values.Set("cat", animeCategories[query.Tag])
	values.Set("sort", "rank")
	values.Set("limit", strconv.Itoa(query.Limit))
	values.Set("offset", strconv.Itoa((query.Page-1)*query.Limit))
	if year != "" {
		values.Set("year", year)
	}
	endpoint.RawQuery = values.Encode()
	var payload struct {
		Data []struct {
			ID     int64  `json:"id"`
			Type   int    `json:"type"`
			Name   string `json:"name"`
			NameCN string `json:"name_cn"`
			NSFW   bool   `json:"nsfw"`
			Rating struct {
				Score float64 `json:"score"`
			} `json:"rating"`
			Images struct {
				Medium string `json:"medium"`
			} `json:"images"`
		} `json:"data"`
	}
	if err := service.fetch(ctx, endpoint, "yueli-official/YTV (https://tv.yuelili.com)", &payload); err != nil {
		return Page{}, err
	}
	if payload.Data == nil {
		return Page{}, fmt.Errorf("invalid Bangumi subject list")
	}
	page := Page{Query: query, Items: make([]Item, 0, len(payload.Data))}
	for _, subject := range payload.Data {
		title := strings.TrimSpace(subject.Name)
		if localized := strings.TrimSpace(subject.NameCN); localized != "" {
			title = localized
		}
		if subject.ID <= 0 || subject.Type != 2 || subject.NSFW || title == "" {
			continue
		}
		item := Item{ID: strconv.FormatInt(subject.ID, 10), Title: title}
		if n := subject.Rating.Score; n > 0 && n <= 10 {
			item.Score = strconv.FormatFloat(n, 'f', 1, 64)
		}
		if bangumiCover.MatchString(subject.Images.Medium) {
			item.CoverURL = subject.Images.Medium
		}
		page.Items = append(page.Items, item)
	}
	return page, nil
}
