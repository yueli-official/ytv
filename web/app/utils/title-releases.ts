import type { SearchCandidate, SearchGroup } from '~/types/ytv';

// The catalog deliberately groups namesakes. Keep a card per title and select
// its cover, synopsis and playable links from one release year at a time.
export function releaseGroups(group: SearchGroup) {
  const years = [...new Set(group.candidates.map(item => item.year?.trim() || ''))];
  if (years.length <= 1) return [group];
  return years.map(year => {
    const candidates = group.candidates.filter(item => (item.year?.trim() || '') === year);
    return { ...group, year, category: candidates.find(item => item.category)?.category || '', candidates };
  }).sort((a, b) => Number(b.year === group.year) - Number(a.year === group.year));
}

export function sameRelease(source: SearchCandidate, candidate: SearchCandidate) {
  return Boolean(source.year?.trim()) && source.year.trim() === candidate.year?.trim()
    && /短剧/u.test(source.category) === /短剧/u.test(candidate.category);
}
