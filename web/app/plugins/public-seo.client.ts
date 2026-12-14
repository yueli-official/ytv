export default defineNuxtPlugin(nuxt => {
  const initial = document.getElementById('ytv-public-data');
  if (initial?.textContent) {
    Object.assign(nuxt.payload.data, JSON.parse(initial.textContent));
    initial.remove();
  }
  // Hand off to reactive Unhead entries before it scans the DOM.
  document.head.querySelectorAll('[data-ytv-head]').forEach(tag => tag.remove());
});
