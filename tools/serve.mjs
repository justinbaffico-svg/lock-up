// Tiny static server, no dependencies. Local only by default; --lan also lets phones on your Wi-Fi connect.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), lan = args.includes('--lan'), port = Number(process.env.PORT || 5180);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', args.includes('--dist') ? 'dist' : '.');
// With --dist, send the same headers as the live site.
let head = {}; if (args.includes('--dist')) { const t = await readFile(path.join(root, '_headers'), 'utf8').catch(() => ''); for (const l of t.split('\n').slice(1)) { if (!l.startsWith('  ')) break; const i = l.indexOf(':'); const k = l.slice(2, i); if (k !== 'Strict-Transport-Security') head[k] = l.slice(i + 2); } }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

http.createServer(async (q, s) => {
  try {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p), type = TYPES[path.extname(f)];
    if (!f.startsWith(root + path.sep) || p.split('/').some(x => x.startsWith('.')) || !type || !(await stat(f)).isFile()) throw 0;
    s.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache', ...head }); s.end(await readFile(f));
  } catch { s.writeHead(404, { 'content-type': 'text/plain' }); s.end('Not found'); }
}).listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Lock Up: http://localhost:${port}`);
  if (lan) for (const a of Object.values(os.networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log(`On your phone: http://${a.address}:${port}`);
}).on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Try: PORT=5181 npm start` : e.message); process.exit(1); });
