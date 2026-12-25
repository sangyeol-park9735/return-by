// data/weeks 의 가장 새 주로 dist/ 를 만든다.  SITE_URL=https://…/ npm run make
import { mkdir, readdir, readFile, writeFile, copyFile, rm } from 'node:fs/promises';
import { SHELVES, key } from '../lib/shelves.mjs';
import { match } from '../lib/collect.mjs';
import { shelfPage, bookPage, thicknessPage, emptyPage, NAME } from '../lib/render.mjs';
import { DEFAULT, days } from '../lib/plan.mjs';

const root = new URL('../', import.meta.url);
const weeksDir = process.env.WEEKS_DIR ? new URL(process.env.WEEKS_DIR.replace(/\/?$/, '/'), root) : new URL('data/weeks/', root);
const out = new URL((process.env.OUT_DIR || 'dist').replace(/\/?$/, '/'), root);
const site = (process.env.SITE_URL || 'http://localhost:4510/').replace(/\/?$/, '/');

const files = (await readdir(weeksDir).catch(() => [])).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
const read = async (f) => JSON.parse(await readFile(new URL(f, weeksDir), 'utf8'));
const cur = files.length ? await read(files.at(-1)) : null, prev = files.length > 1 ? await read(files.at(-2)) : null;
const table = JSON.parse(await readFile(new URL('data/books.json', root), 'utf8'));
// 방금(여섯 시간 안) 받기가 실패했으면 까닭을 화면에 적는다. 오래된 기록은 쓰지 않는다.
const last = await readFile(new URL(process.env.RECEIVE_STATUS || 'data/.last-receive.json', root), 'utf8').then(JSON.parse).catch(() => null);
const fail = last && last.ok === false && Date.now() - Date.parse(last.at) < 6 * 3600e3 ? String(last.why || '까닭을 알 수 없습니다').slice(0, 60) : '';

await rm(out, { recursive: true, force: true });
await mkdir(new URL('og/', out), { recursive: true });
const urls = [], og = [];
const put = async (path, html) => { const dir = new URL(path, out); await mkdir(dir, { recursive: true }); await writeFile(new URL('index.html', dir), html); urls.push(site + path); };

const all = cur ? SHELVES.map((s) => cur.shelves.find((x) => x.slug === s.slug)).filter(Boolean).map((s) => match(s, table)) : [];
const list = SHELVES.filter((s) => all.some((a) => a.slug === s.slug && a.known.length));
if (prev) for (const s of all) {
  const old = prev.shelves.find((x) => x.slug === s.slug); if (!old) continue;
  const had = new Set(old.books.map((b) => key(b.name)));
  for (const b of s.known) if (![b.title, ...b.also].some((n) => had.has(key(n)))) b.fresh = true;
}
const lines = (books) => books.map((b) => ({ p: b.pages, c: b.cm, t: b.title, late: days(b.pages, DEFAULT) > DEFAULT.loan }));
if (!list.length) {
  await put('', emptyPage({ site, fail })); og.push({ file: 'home', title: 'AI가 권한 책, 반납 전에 다 읽을까', books: [] });
} else {
  const shelves = list.map((l) => all.find((a) => a.slug === l.slug));
  await put('', shelfPage({ sh: shelves[0], list, site, up: '', home: true, fail }));
  og.push({ file: 'home', title: 'AI가 권한 책, 반납 전에 다 읽을까', books: lines(shelves[0].known) });
  for (const sh of shelves) {
    await put(`q/${sh.slug}/`, shelfPage({ sh, list, site, up: '../../', home: false, fail }));
    og.push({ file: sh.slug, title: SHELVES.find((s) => s.slug === sh.slug).tab, books: lines(sh.known) });
  }
  const seen = new Map();
  for (const sh of shelves) for (const b of sh.known) { const o = seen.get(b.id) || { b, on: [] }; o.on.push({ slug: sh.slug, text: sh.text, answers: sh.answers, n: b.n, line: b.line, by: b.by }); seen.set(b.id, o); }
  for (const { b, on } of seen.values()) {
    await put(`book/${b.id}/`, bookPage({ b, on, site, up: '../../', week: cur.week }));
    og.push({ file: b.id, title: b.title, line: `${b.pages}쪽, 하루 20분이면 ${days(b.pages, DEFAULT)}일`, books: lines([b]) });
  }
  await put('thickness/', thicknessPage({ all: shelves, site, up: '../', week: cur.week }));
  og.push({ file: 'thickness', title: 'AI가 권한 책의 두께', books: lines(shelves.flatMap((s) => s.known).slice(0, 24)) });
}
for (const f of ['style.css', 'main.js', 'icon.svg']) await copyFile(new URL(`site/${f}`, root), new URL(f, out));
await copyFile(new URL('lib/plan.mjs', root), new URL('plan.mjs', out));
for (const f of ['plex-m', 'plex-b', 'batang']) await copyFile(new URL(`fonts/${f}.woff2`, root), new URL(`${f}.woff2`, out));
await writeFile(new URL('robots.txt', out), `User-agent: *\nAllow: /\nSitemap: ${site}sitemap.xml\n`);
await writeFile(new URL('sitemap.xml', out), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${u}</loc>${cur ? `<lastmod>${cur.week}</lastmod>` : ''}</url>`).join('')}</urlset>\n`);
await writeFile(new URL('404.html', out), `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>없는 책장 | ${NAME}</title><body style="font:18px/1.6 sans-serif;padding:15vh 24px"><h1>이 자리에는 책이 없습니다</h1><p>주소가 바뀌었거나 이번 주 답에서 빠진 책입니다.</p><p><a href="${site}">책장으로 돌아가기</a></p></body></html>`);
await writeFile(new URL('og.json', out), JSON.stringify(og));
console.log(`${cur ? cur.week + ' 주' : '받은 자료 없음'}: 페이지 ${urls.length}개${fail ? `, 받기 실패 안내 붙임(${fail})` : ''}`);
if (all.length) console.log('쪽수를 못 붙인 이름:', [...new Set(all.flatMap((s) => s.unknown.map((b) => b.name)))].slice(0, 60).join(', ') || '없음');
