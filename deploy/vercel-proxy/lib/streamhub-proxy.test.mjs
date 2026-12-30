import assert from 'node:assert/strict';
import test from 'node:test';
import { proxyRequest } from './streamhub-proxy.mjs';

test('proxies rewritten Vercel routes to the fixed StreamHub origin', async (t) => {
  let calledUrl;
  t.mock.method(globalThis, 'fetch', async (url) => {
    calledUrl = String(url);
    return new Response('{"name":"StreamHub"}', {
      headers: { 'Content-Type': 'application/json' },
    });
  });

  const response = await proxyRequest(new Request(
    'https://project.vercel.app/api/proxy?__streamhub_proxy_path=manifest.json&lang=en',
  ));

  assert.equal(calledUrl, 'https://streamhub.treamz.me/manifest.json?lang=en');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal((await response.json()).name, 'StreamHub');
});

test('answers preflight requests without contacting the upstream', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch');

  const response = await proxyRequest(new Request(
    'https://project.vercel.app/api/proxy?__streamhub_proxy_path=manifest.json',
    {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://web.stremio.com',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Private-Network': 'true',
      },
    },
  ));

  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal(response.headers.get('Access-Control-Allow-Private-Network'), 'true');
  assert.equal(fetchMock.mock.callCount(), 0);
});
