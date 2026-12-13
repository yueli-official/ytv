// Only expose feeds reachable from the production service. Search sources are independent.
export const trendingChannels = [
  { key: 'movie', label: '电影', shortLabel: '电影' },
  { key: 'tv', label: '电视剧', shortLabel: '剧集' },
] as const;
