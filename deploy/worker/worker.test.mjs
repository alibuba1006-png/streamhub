import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.js';

test('adds CORS headers to proxied addon responses', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('{"name":"StreamHub"}', {
    headers: { 'Content-Type': 'application/json' },
  }));

  const response = await worker.fetch(
    new Request('https://streamhub.treamz.me/manifest.json', {
      headers: { Origin: 'https://web.stremio.com' },
    }),
    { STREMIO_URL: 'https://stremio-upstream.example' },
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal(response.headers.get('Content-Type'), 'application/json');
});

test('answers CORS preflight without contacting an upstream', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch');

  const response = await worker.fetch(
    new Request('https://streamhub.treamz.me/manifest.json', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://web.stremio.com',
        'Access-Control-Request-Method': 'GET',
      },
    }),
    {},
  );

  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  assert.match(response.headers.get('Access-Control-Allow-Methods'), /GET/);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('includes CORS headers when the upstream is not configured', async () => {
  const response = await worker.fetch(
    new Request('https://streamhub.treamz.me/manifest.json'),
    {},
  );

  assert.equal(response.status, 500);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
});
