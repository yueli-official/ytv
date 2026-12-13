// History state must contain only cloneable values, even when a link is made reactive.
export type SearchNavigation = { q: string; page: number; explicitPage: boolean; all: boolean }

export function searchHistory(search: SearchNavigation) {
  return { ytvSearch: search.q, ytvPage: search.page, ytvExplicitPage: search.explicitPage, ytvAll: search.all }
}

export function useSearchReturn() {
  const router = useRouter()
  const search = computed(() => {
    const entry = router.currentRoute.value
    const { ytvSearch: q, ytvPage: page, ytvExplicitPage, ytvAll } = router.options.history.state
    if (entry.matched.length && typeof q === 'string' && q && typeof page === 'number')
      return { q, page, explicitPage: ytvExplicitPage === true, all: ytvAll === true }
  })
  const returnTo = computed(() => {
    const s = search.value
    return s && { path: '/search', query: { q: s.q, ...(s.page > 1 || s.explicitPage ? { page: s.page } : {}) }, state: { ytvAll: s.all } }
  })
  function withSearch(path: string) {
    return { path, state: search.value ? searchHistory(search.value) : {} }
  }
  return { search, returnTo, withSearch }
}
