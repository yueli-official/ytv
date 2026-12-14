export default defineEventHandler(event => {
  const origin = new URL(String(useRuntimeConfig(event).public.publicBase)).origin;
  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8');
  return [
    'User-agent: *', 'Allow: /', 'Disallow: /api/', 'Disallow: /manage/', 'Disallow: /auth/',
    '', 'Sitemap: ' + origin + '/sitemap.xml', ''
  ].join('\n');
});
