import { publicMetadata, publicPage, scriptJSON, shareMeta } from '../../shared/seo';
import type { PublicSiteMeta, TitleResponse } from '~/types/ytv';

export function usePublicSeo(detail?: Ref<TitleResponse | null | undefined>) {
  const route = useRoute();
  const config = useRuntimeConfig();
  const { data: profile } = useNuxtData<PublicSiteMeta>('ytv-site-meta');
  useHead(() => {
    const page = publicPage(route.path);
    const data = profile.value && page && publicMetadata(config.public.publicBase, profile.value, page, detail?.value ?? undefined);
    if (!data) return { title: config.public.siteBrand, meta: [{ name: 'robots', content: 'noindex' }] };
    return {
      title: data.title,
      meta: shareMeta(data),
      link: [{ rel: 'canonical', href: data.url }],
      script: [{ key: 'ytv-page', type: 'application/ld+json', innerHTML: scriptJSON(data.schema) }]
    };
  });
}
