import type { SearchCandidate, SearchGroup } from '~/types/ytv';

function releaseYear(value?: string) {
  return (value || '').trim().replace(/^(\d{4})\s*[-–—]$/u, '$1');
}

// The catalog deliberately groups namesakes. Keep a card per title and select
// its cover, synopsis and playable links from one release year at a time.
export function releaseGroups(group: SearchGroup) {
  const years = [...new Set(group.candidates.map(item => releaseYear(item.year)))];
  if (years.length <= 1) return [group];
  return years.map(year => {
    const candidates = group.candidates.filter(item => releaseYear(item.year) === year);
    return { ...group, year, category: candidates.find(item => item.category)?.category || '', candidates };
  }).sort((a, b) => Number(b.year === releaseYear(group.year)) - Number(a.year === releaseYear(group.year)));
}

export function sameRelease(source: SearchCandidate, candidate: SearchCandidate) {
  return Boolean(releaseYear(source.year)) && releaseYear(source.year) === releaseYear(candidate.year)
    && /短剧/u.test(source.category) === /短剧/u.test(candidate.category);
}
