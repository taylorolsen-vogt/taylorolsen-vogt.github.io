// Serves the portfolio at https://taylorolsen-vogt.com from GitHub Pages, so a
// push to main still publishes the site. Redeploy only when this file changes:
//   cd .github/domain && npx wrangler deploy
const DOMAIN = 'taylorolsen-vogt.com';
const PAGES = 'taylorolsen-vogt.github.io';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.hostname !== DOMAIN || url.protocol !== 'https:') {
      url.hostname = DOMAIN;
      url.protocol = 'https:';
      return Response.redirect(url.href, 301);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    url.hostname = PAGES;
    const page = await fetch(url.href, { method: request.method, headers: request.headers, redirect: 'manual' });

    // GitHub's own redirects (/FORGE -> /FORGE/) should stay on this domain.
    const location = page.headers.get('Location');
    if (!location) return page;
    const target = new URL(location, url);
    if (target.hostname === PAGES) {
      target.hostname = DOMAIN;
      target.protocol = 'https:';
    }
    const moved = new Response(page.body, page);
    moved.headers.set('Location', target.href);
    return moved;
  },
};
