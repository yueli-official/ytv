export default defineNuxtRouteMiddleware((to) => {
  // Force the viewer theme without overwriting the preference used by the console.
  if ((to.meta.layout ?? 'default') === 'default') to.meta.colorMode = 'dark';
});
