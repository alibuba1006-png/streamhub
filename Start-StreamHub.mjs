import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { proxyRequest } from './deploy/vercel-proxy/lib/streamhub-proxy.mjs';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT ?? 7010);

const server = createServer(async (request, response) => {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (value === undefined) continue;
    headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }

  const method = request.method ?? 'GET';
  const options = { method, headers };
  if (method !== 'GET' && method !== 'HEAD') {
    options.body = Readable.toWeb(request);
    options.duplex = 'half';
  }

  try {
    const proxiedResponse = await proxyRequest(new Request(
      `http://${HOST}:${PORT}${request.url ?? '/'}`,
      options,
    ));
    for (const [name, value] of proxiedResponse.headers) response.setHeader(name, value);
    response.writeHead(proxiedResponse.status);

    if (!proxiedResponse.body) {
      response.end();
      return;
    }

    Readable.fromWeb(proxiedResponse.body)
      .on('error', (error) => {
        console.error('Proxied response stream failed:', error.message);
        response.destroy(error);
      })
      .pipe(response);
  } catch (error) {
    console.error('Local proxy request failed:', error);
    if (!response.headersSent) {
      response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Local StreamHub proxy failed.');
    } else {
      response.destroy(error);
    }
  }
});

server.on('error', (error) => {
  console.error('Could not start the local StreamHub bridge:', error.message);
  process.exitCode = 1;
});

server.listen(PORT, HOST, () => {
  console.log(`Local StreamHub bridge: http://${HOST}:${PORT}/manifest.json`);
  console.log('Upstream: https://streamhub.treamz.me');
  console.log('Press Ctrl+C to stop.');
});
