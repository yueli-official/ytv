export function useHorizontalRail() {
  const rail = ref<HTMLElement | null>(null);
  const canPrevious = ref(false);
  const canNext = ref(false);

  function update() {
    const element = rail.value;
    if (!element) {
      canPrevious.value = false;
      canNext.value = false;
      return;
    }
    canPrevious.value = element.scrollLeft > 2;
    canNext.value = element.scrollLeft + element.clientWidth < element.scrollWidth - 2;
  }

  function move(direction: -1 | 1) {
    const element = rail.value;
    if (!element || element.children.length < 2) return;
    const first = element.children[0]!.getBoundingClientRect();
    const step = element.children[1]!.getBoundingClientRect().left - first.left;
    if (step <= 0) return;
    const count = Math.max(1, Math.floor((element.clientWidth + step - first.width + 1) / step));
    // The last page can overlap the previous one. Return to its actual start.
    const page = count * step;
    const offset = element.scrollLeft;
    const target = direction > 0 ? Math.floor((offset + 2) / page) + 1 : Math.ceil((offset - 2) / page) - 1;
    element.scrollTo({
      left: target * page,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    });
  }

  watch(rail, (element, _previous, onCleanup) => {
    if (!element) return;
    let width = element.clientWidth;
    const resize = new ResizeObserver(() => {
      if (element.clientWidth !== width) {
        width = element.clientWidth;
        // Cancel smooth scrolling to an old pixel offset and let CSS snap to the new grid.
        element.scrollTo({ left: element.scrollLeft, behavior: "instant" });
      }
      update();
    });
    const mutation = new MutationObserver(update);
    resize.observe(element);
    mutation.observe(element, { childList: true });
    element.addEventListener("scroll", update, { passive: true });
    void nextTick(update);
    onCleanup(() => {
      resize.disconnect();
      mutation.disconnect();
      element.removeEventListener("scroll", update);
    });
  }, { flush: "post" });

  return {
    rail,
    canPrevious: readonly(canPrevious),
    canNext: readonly(canNext),
    previous: () => move(-1),
    next: () => move(1)
  };
}
