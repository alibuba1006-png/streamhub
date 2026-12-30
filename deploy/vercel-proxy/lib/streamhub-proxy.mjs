const UPSTREAM = new URL('https://streamhub.treamz.me');
const INTERNAL_PATH_PARAM = '__streamhub_proxy_path';
const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'content-length',
  'content-encoding',
  'expect',
  'host',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Range',
  'Access-Control-Allow-Private-Network': 'true',
  'Cache-Control': 'no-store',
};

function targetUrl(requestUrl) {
  const parsed = new URL(requestUrl);
  const path = parsed.searchParams.get(INTERNAL_PATH_PARAM) ?? parsed.pathname;
  parsed.searchParams.delete(INTERNAL_PATH_PARAM);

  const target = new URL(`/${path.replace(/^\/+/, '')}`, UPSTREAM);
  target.search = parsed.searchParams.toString();
  return target;
}

export async function proxyRequest(request) {
  const headers = new Headers();
  for (const name of ['accept', 'accept-language', 'content-type', 'range', 'user-agent']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const options = {
    method: request.method,
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(240000),
  };
  if (request.method !== 'GET' && request.method !== 'HEAD' && request.body) {
    options.body = request.body;
    options.duplex = 'half';
  }

  try {
    const upstreamResponse = await fetch(targetUrl(request.url), options);
    const responseHeaders = new Headers();
    for (const [name, value] of upstreamResponse.headers) {
      if (!HOP_BY_HOP_HEADERS.has(name.toLowerCase())) responseHeaders.set(name, value);
    }
    for (const [name, value] of Object.entries(CORS_HEADERS)) responseHeaders.set(name, value);

    return new Response(
      request.method === 'HEAD' ? null : upstreamResponse.body,
      { status: upstreamResponse.status, headers: responseHeaders },
    );
  } catch (error) {
    console.error('StreamHub upstream request failed:', error);
    return new Response('StreamHub upstream is unavailable.', {
      status: 502,
      headers: { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}
