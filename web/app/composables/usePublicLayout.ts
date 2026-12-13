// Keep the same page and player instances when the viewport changes.
export function usePublicLayout() {
  const mobile = useState('ytv-mobile-layout', () => false);
  const ready = useState('ytv-layout-ready', () => false);
  const narrowPlayer = useState('ytv-narrow-player', () => false);
  let phone: MediaQueryList | undefined;
  let small: MediaQueryList | undefined;
  function update() {
    mobile.value = !!phone?.matches;
    narrowPlayer.value = mobile.value || !!small?.matches;
    ready.value = true;
  }
  onMounted(() => {
    phone = window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-height: 767px) and (max-width: 1024px)');
    small = window.matchMedia('(max-width: 1023px)');
    update();
    phone.addEventListener('change', update);
    small.addEventListener('change', update);
  });
  onBeforeUnmount(() => {
    phone?.removeEventListener('change', update);
    small?.removeEventListener('change', update);
  });
  return { mobile, ready, narrowPlayer };
}
