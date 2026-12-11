// History state must contain only cloneable values, even when a link is made reactive.
export function searchHistory(search: { q: string; page: number; all: boolean }) {
  return { ytvSearch: search.q, ytvPage: search.page, ytvAll: search.all }
}

export function useSearchReturn() {
  const router = useRouter()
  const search = computed(() => {
    const entry = router.currentRoute.value
    const { ytvSearch: q, ytvPage: page, ytvAll } = router.options.history.state
    if (entry.matched.length && typeof q === 'string' && q && typeof page === 'number')
      return { q, page, all: ytvAll === true }
  })
  const returnTo = computed(() => {
    const s = search.value
    return s && { path: '/search', query: { q: s.q, ...(s.page > 1 ? { page: s.page } : {}) }, state: { ytvAll: s.all } }
  })
  function withSearch(path: string) {
    return { path, state: search.value ? searchHistory(search.value) : {} }
  }
  return { returnTo, withSearch }
}
