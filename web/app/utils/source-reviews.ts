import type { SourceReviewSummary } from '~/types/ytv';

export const adsOptions = [
  { value: 'few', label: '广告少', text: '少', key: 'adsFew' },
  { value: 'normal', label: '广告一般', text: '中', key: 'adsNormal' },
  { value: 'many', label: '广告多', text: '多', key: 'adsMany' },
] as const;
export const qualityOptions = [
  { value: 'hd', label: '高清', text: '高清', key: 'hd' },
  { value: 'normal', label: '一般', text: '一般', key: 'normal' },
  { value: 'blurry', label: '模糊', text: '模糊', key: 'blurry' },
] as const;

export type SourceOrder = 'default' | 'hd' | 'adsFew';

export function compareVotes(order: SourceOrder, a?: SourceReviewSummary, b?: SourceReviewSummary) {
  return order === 'default' ? 0 : (b?.[order] ?? 0) - (a?.[order] ?? 0);
}

// People may vote on one question only. Use the vote count for that question.
export function sourceVotes(reviews: SourceReviewSummary, order: SourceOrder) {
  return [qualityOptions, adsOptions].flatMap(options => {
    const votes = options.map(option => ({
      key: option.key, label: option.key === 'normal' || option.key === 'blurry' ? '画质' + option.label : option.label,
      count: reviews[option.key]
    })).filter(item => item.count > 0);
    const total = votes.reduce((sum, option) => sum + option.count, 0);
    if (!total) return [];
    const high = Math.max(...votes.map(option => option.count));
    const preferred = votes.find(item => item.key === order);
    const leaders = preferred ? [preferred] : votes.filter(item => item.count === high);
    return [{
      title: votes.map(item => item.label + ' ' + item.count + ' 票').join(' · '),
      leaders, total, share: Math.round(leaders[0]!.count * 100 / total)
    }];
  });
}
