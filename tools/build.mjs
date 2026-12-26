// Makes dist/: the game's files, an offline service worker and strict headers. No bundler.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = path.join(root, 'dist'), sha = (b, a = 'sha256', e = 'hex') => createHash(a).update(b).digest(e);
await rm(dist, { recursive: true, force: true }); await mkdir(dist);
for (const f of ['index.html', 'style.css', 'manifest.webmanifest', 'src', 'vendor', 'assets', 'icons', 'LICENSE']) await cp(path.join(root, f), path.join(dist, f), { recursive: true, filter: s => !/\/\.|\.(md|blend\d?|json)$/.test(s) });

let html = await readFile(path.join(dist, 'index.html'), 'utf8'); html = html.replace('<html lang="en">', '<html lang="en" data-sw>'); await writeFile(path.join(dist, 'index.html'), html);
const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${sha(m[1], 'sha256', 'base64')}'`);

const files = []; async function walk(d) { for (const e of await readdir(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) await walk(p); else files.push(path.relative(dist, p).split(path.sep).join('/')); } } await walk(dist); files.sort();
const total = createHash('sha256'); let bytes = 0; for (const f of files) { const b = await readFile(path.join(dist, f)); total.update(f).update(b); bytes += b.length; } const version = total.digest('hex').slice(0, 12);
// The page and its code are kept at once. The pictures are kept as they are used, then the rest are fetched quietly.
const core = ['./', ...files.filter(f => /\.(js|css|woff2|webmanifest)$/.test(f)), 'icons/icon-192.png'], rest = files.filter(f => f.startsWith('assets/') && !f.includes('fonts/'));
await writeFile(path.join(dist, 'sw.js'), `const NAME='lock-up-${version}',CORE=${JSON.stringify(core)},REST=${JSON.stringify(rest)};
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('lock-up-')&&n!==NAME).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data!=='keep')return;e.waitUntil(caches.open(NAME).then(async c=>{for(const u of REST)if(!await c.match(u))await c.add(u).catch(()=>{});const p=await self.clients.matchAll();p.forEach(x=>x.postMessage('kept'));}));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(NAME).then(c=>c.put('./',k));}return r;}).catch(()=>caches.match('./')));return;}
 e.respondWith(caches.open(NAME).then(async c=>{const hit=await c.match(e.request,{ignoreSearch:true});if(hit)return hit;const r=await fetch(e.request);if(r.ok&&r.status===200)c.put(e.request,r.clone());return r;}));});
`);
const csp = `default-src 'none'; script-src 'self' ${inline.join(' ')}; style-src 'self'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self' blob:; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`;
await writeFile(path.join(dist, '_headers'), `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Cross-Origin-Opener-Policy: same-origin
  Strict-Transport-Security: max-age=31536000
/assets/*
  Cache-Control: public, max-age=3600, must-revalidate
/sw.js
  Cache-Control: no-cache
`);
const mb = n => (n / 1048576).toFixed(2) + ' MB', size = async re => { let n = 0; for (const f of files) if (re.test(f)) n += (await stat(path.join(dist, f))).size; return n; };
console.log(`dist/ ${files.length} files, ${mb(bytes)} (pictures of the house ${mb(await size(/^assets\/probe/))}). Version ${version}.`);
if (bytes > 22 * 1048576) { console.error('Over the 22 MB budget.'); process.exitCode = 1; }
for (const f of files) if (/\.(js|css|html)$/.test(f) && !f.startsWith('vendor/')) { const s = await readFile(path.join(dist, f), 'utf8'); if (/https?:\/\/(?!lockup\.baffico\.me|www\.w3\.org)/.test(s)) console.warn('outside address in ' + f); }
