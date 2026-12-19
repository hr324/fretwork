import http from 'node:http';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const host = '127.0.0.1';
const port = 4173;
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8', '.mp3': 'audio/mpeg', '.md': 'text/plain; charset=utf-8' };

if (!existsSync(resolve(root, 'index.html'))) {
  console.error('No built application found. Run npm ci && npm run build first.');
  process.exit(1);
}

/** Serve only compiled application files on the local loopback interface. */
const server = http.createServer((request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const url = new URL(request.url, `http://${host}:${port}`);
    const pathname = decodeURIComponent(url.pathname);
    const path = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    // Resolve and check paths before reading them, including URL-encoded traversal.
    if (!path.startsWith(resolve(root) + sep) || !existsSync(path) || !statSync(path).isFile()) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, {
      'Content-Type': mime[extname(path)] ?? 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
    });
    if (request.method === 'HEAD') { response.end(); return; }
    createReadStream(path).on('error', () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(400).end('Bad request');
  }
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'Port 4173 is already in use. If Fretwork is running, open http://127.0.0.1:4173.' : error.message);
  process.exit(1);
});
server.listen(port, host, () => {
  const url = 'http://127.0.0.1:4173';
  console.log('Fretwork is running at ' + url + '\nPress Ctrl+C to stop.');
  // Windows launcher requests browser opening only after the server is ready.
  if (process.argv.includes('--open') && process.platform === 'win32') {
    const browser = spawn('cmd.exe', ['/c', 'start', '', url], { stdio: 'ignore' });
    browser.on('error', () => console.log('Open ' + url + ' manually in your browser.'));
    browser.unref();
  }
});
