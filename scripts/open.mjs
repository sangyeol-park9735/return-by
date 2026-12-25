// dist 를 http://localhost:4510 으로 연다. 배포와 같은 주소 규칙을 쓴다.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const dir = new URL(`../${process.argv[2] || 'dist'}/`, import.meta.url), port = +process.env.PORT || 4510;
const type = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', xml: 'application/xml', txt: 'text/plain; charset=utf-8' };
createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1); if (!p || p.endsWith('/')) p += 'index.html';
  const u = new URL(p, dir);
  if (!u.href.startsWith(dir.href)) return r.writeHead(403).end();
  try { const b = await readFile(u); r.writeHead(200, { 'content-type': type[p.split('.').pop()] || 'application/octet-stream' }).end(b); }
  catch { r.writeHead(404, { 'content-type': type.html }).end(await readFile(new URL('404.html', dir)).catch(() => '')); }
}).listen(port, () => console.log(`http://localhost:${port}`));
