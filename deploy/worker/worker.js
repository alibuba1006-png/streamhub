// Public address of StreamHub (streamhub.treamz.me) → the adapters on the VPS.
// Lampa's paths go to the Lampa adapter, everything else to the Stremio adapter.
// The VPS addresses are Worker secrets (wrangler secret put STREMIO_URL / LAMPA_URL),
// not in the repo. Redirects (e.g. /play 302 to an m3u8) are passed through, not followed.
const LAMPA_PATHS = /^\/(plugin\.js|online_mod\.js|streams)(\/|$)/;
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Range',
};

function corsHeaders(headers) {
  const result = new Headers(headers);
  for (const [name, value] of Object.entries(CORS_HEADERS)) result.set(name, value);
  return result;
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    const u = new URL(req.url);
    const upstream = LAMPA_PATHS.test(u.pathname) ? env.LAMPA_URL : env.STREMIO_URL;
    if (!upstream) return new Response('upstream not configured', { status: 500, headers: corsHeaders() });
    const target = upstream.replace(/\/+$/, '') + u.pathname + u.search;
    const h = new Headers(req.headers);
    h.delete('host');
    h.set('X-Forwarded-Host', u.host);
    h.set('X-Forwarded-Proto', 'https');
    let r;
    try {
      r = await fetch(target, {
        method: req.method,
        headers: h,
        body: req.method === 'GET' || req.method === 'HEAD' ? undefined : req.body,
        redirect: 'manual',
      });
    } catch (e) {
      return new Response('StreamHub unavailable: ' + e.message, { status: 502, headers: corsHeaders() });
    }
    return new Response(r.body, { status: r.status, headers: corsHeaders(r.headers) });
  },
};
