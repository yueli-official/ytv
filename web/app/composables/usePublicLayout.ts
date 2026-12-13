import type { InjectionKey } from 'vue';

type PublicLayout = { mobile: Ref<boolean>; narrowPlayer: Ref<boolean> };
const layoutKey: InjectionKey<PublicLayout> = Symbol('ytv-public-layout');

// The public SPA owns one pair of media queries for the lifetime of its layout.
export function providePublicLayout() {
  const phone = window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-height: 767px) and (max-width: 1024px)');
  const small = window.matchMedia('(max-width: 1023px)');
  const mobile = ref(phone.matches);
  const compact = ref(small.matches);
  function update() {
    mobile.value = phone.matches;
    compact.value = small.matches;
  }
  phone.addEventListener('change', update);
  small.addEventListener('change', update);
  onScopeDispose(() => {
    phone.removeEventListener('change', update);
    small.removeEventListener('change', update);
  });
  const layout = { mobile, narrowPlayer: computed(() => mobile.value || compact.value) };
  provide(layoutKey, layout);
  return layout;
}

export function usePublicLayout() {
  const layout = inject(layoutKey);
  if (!layout) throw new Error('Public layout is required');
  return layout;
}
