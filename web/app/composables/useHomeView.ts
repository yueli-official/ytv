export function useHomeView() {
  const api = useYtvApi();
  const sourcePage = ref(1);
  // Keep the current shelf when returning from a title search in this tab.
  const shelf = useState('ytv-home-shelf', () => ({ type: 'movie', tag: '热门', page: 1 }));
  const trendingType = computed(() => shelf.value.type);
  const trendingTag = computed(() => shelf.value.tag);
  const trendingPage = computed({
    get: () => shelf.value.page,
    set: page => { shelf.value = { ...shelf.value, page }; }
  });
  const anime = computed(() => trendingType.value === 'anime');
  const tags = computed(() => {
    if (anime.value) return ['热门', '高分番剧', '网络动画', '剧场版'];
    if (trendingType.value === 'tv') return ['热门', '美剧', '英剧', '日剧', '韩剧', '港剧', '综艺', '纪录片'];
    return [];
  });
  const shelfTitle = computed(() => anime.value ? '番组计划' : '豆瓣热门');
  const category = computed(() => {
    if (anime.value) return trendingTag.value === '热门' ? '年度番剧' : trendingTag.value;
    if (trendingType.value === 'movie') return '热门电影';
    return trendingTag.value === '热门' ? '热门电视剧' : '热门' + trendingTag.value;
  });

  const { data: sourceData, pending: sourcePending, error: sourceError, refresh: refreshSources } = useAsyncData(
    () => `ytv-discover-${sourcePage.value}`,
    () => api.discover(sourcePage.value)
  );
  const { data: trendingData, pending: trendingPending, error: trendingError, refresh: refreshTrending } = useAsyncData(
    () => `ytv-trending-${shelf.value.type}-${shelf.value.tag}-${shelf.value.page}`,
    () => api.trending(shelf.value.type, shelf.value.tag, shelf.value.page, 12)
  );

  const features = computed(() => {
    const items = trendingData.value?.items ?? [];
    const picks = items.filter(item => Number(item.score) >= 7).slice(0, 3).sort((a, b) => Number(b.score) - Number(a.score));
    return [...picks, ...items.filter(item => !picks.includes(item))].slice(0, 3);
  });
  // Keep every title in the rail, with the featured posters at the far end.
  const trending = computed(() => {
    const items = trendingData.value?.items ?? [];
    const featured = new Set(features.value.map(item => item.id));
    return [...items.filter(item => !featured.has(item.id)), ...items.filter(item => featured.has(item.id))];
  });
  function selectType(type: string) {
    if (type === trendingType.value) return;
    shelf.value = { type, tag: '热门', page: 1 };
  }
  function selectTag(value: string) {
    shelf.value = { ...shelf.value, tag: value, page: 1 };
  }

  useSeoMeta({ title: '发现好电影', description: '浏览热门电影与电视剧，搜索电影、剧集和动漫，接着上次的进度继续观看。' });
  return {
    anime, category, shelfTitle,
    sourcePage, sourceData, sourcePending: useMinimumLoading(sourcePending), sourceError, refreshSources,
    trendingPage, trendingType, trendingTag, tags, trending, trendingPending: useMinimumLoading(trendingPending),
    trendingError, refreshTrending, features, selectType, selectTag,
  };
}
