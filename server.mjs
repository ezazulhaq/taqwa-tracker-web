import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist', 'taqwa-tracker', 'browser');
const port = Number(process.env.PORT) || 3000;
const apiTarget = new URL('https://api.thetaqwatracker.com');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
};

function proxyApiRequest(req, res) {
  const upstreamPath = (req.url || '/').replace(/^\/api/, '') || '/';
  const headers = { ...req.headers };
  delete headers.host;
  delete headers.connection;
  headers.host = apiTarget.host;
  headers.origin = 'https://thetaqwatracker.com';

  const proxyReq = https.request(
    {
      protocol: apiTarget.protocol,
      hostname: apiTarget.hostname,
      port: 443,
      path: upstreamPath,
      method: req.method,
      headers,
    },
    (proxyRes) => {
      const responseHeaders = { ...proxyRes.headers };
      delete responseHeaders['access-control-allow-origin'];
      res.writeHead(proxyRes.statusCode || 502, responseHeaders);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', (err) => {
    console.error('API proxy error:', err.message);
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
    }
    res.end(JSON.stringify({ detail: 'Upstream API unavailable' }));
  });

  req.pipe(proxyReq);
}

function serveStaticFile(req, res) {
  const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(distDir, safePath === '/' ? 'index.html' : safePath);

  if (!filePath.startsWith(distDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      if (path.extname(reqPath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
      filePath = path.join(distDir, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const baseName = path.basename(filePath);
    const noCache =
      baseName === 'index.html' ||
      baseName === 'ngsw-worker.js' ||
      baseName === 'ngsw.json' ||
      baseName.endsWith('.webmanifest');

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': noCache
        ? 'no-store, no-cache, must-revalidate, max-age=0'
        : 'public, max-age=31536000',
    });

    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  if (req.url === '/api' || req.url?.startsWith('/api/')) {
    proxyApiRequest(req, res);
    return;
  }
  serveStaticFile(req, res);
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${port}`);
});
