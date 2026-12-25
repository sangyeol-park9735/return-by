import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, statSync, existsSync } from 'node:fs';
import { shelf } from '../lib/collect.mjs';
import { SHELVES } from '../lib/shelves.mjs';
import { results } from './mock.mjs';
const root = new URL('../', import.meta.url), at = (p) => new URL(p, root);
const make = (out, weeks, status = '.try/none/status.json') => spawnSync(process.execPath, ['scripts/make.mjs'], { cwd: root, encoding: 'utf8', env: { ...process.env, OUT_DIR: out, WEEKS_DIR: weeks, RECEIVE_STATUS: status, SITE_URL: 'https://example.org/r/' } });
const walk = (u) => readdirSync(u).flatMap((f) => (statSync(new URL(f, u)).isDirectory() ? walk(new URL(f + '/', u)) : [new URL(f, u)]));
mkdirSync(at('.try/weeks/'), { recursive: true }); mkdirSync(at('.try/none/'), { recursive: true });
writeFileSync(at('.try/weeks/2026-12-20.json'), JSON.stringify({ week: '2026-12-20', shelves: results(SHELVES.map((s) => s.slug)).map(shelf) }));
const full = make('.try/full', '.try/weeks'), none = make('.try/empty', '.try/none');
const pages = walk(at('.try/full/')).filter((u) => u.href.endsWith('index.html')).map((u) => ({ u, h: readFileSync(u, 'utf8') }));
test('만들어진다', () => { assert.equal(full.status, 0, full.stderr); assert.equal(none.status, 0, none.stderr); assert.ok(pages.length > 40); });
test('주소마다 제목, 설명, 미리보기 그림이 따로 있고 검색을 막지 않는다', () => {
  const pick = (h, r) => h.match(r)?.[1];
  for (const r of [/<title>(.*?)<\/title>/, /name="description" content="(.*?)"/, /og:image" content="(.*?)"/]) { const v = pages.map((p) => pick(p.h, r)); assert.ok(v.every(Boolean)); assert.equal(new Set(v).size, v.length, String(r)); }
  assert.ok(!pages.some((p) => /noindex/i.test(p.h))); assert.match(readFileSync(at('.try/full/robots.txt'), 'utf8'), /Allow: \//);
});
test('첫 HTML 에 책과 날수, 질문 원문, 출처, 측정 주가 있다', () => {
  const h = readFileSync(at('.try/full/index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  for (const s of ['불편한 편의점', '<b>14</b>일', '술술 읽히는', '출처: <a href="https://www.genrank.com/ko-kr">GenRank.com', '12월 20일 주', 'genrank.com/ko-kr/q/books-best-general-2']) assert.ok(h.includes(s), s);
});
test('안쪽 링크가 모두 있는 파일을 가리킨다', () => {
  for (const p of pages) for (const [, href] of p.h.matchAll(/(?:href|src)="([^"#]+)"/g)) { if (/^https?:|^data:/.test(href)) continue; let t = new URL(href, p.u); if (t.href.endsWith('/')) t = new URL('index.html', t); assert.ok(existsSync(t), `${p.u.pathname} → ${href}`); }
});
test('자료가 없으면 빈 책장이라고 말하고 쪽수 셈은 남긴다', () => { const h = readFileSync(at('.try/empty/index.html'), 'utf8'); assert.match(h, /책장이 비어 있습니다/); assert.match(h, /id="anyp"/); });
test('받기에 실패한 날에는 화면에 까닭과 보이는 주를 적고, 오래된 실패 기록은 쓰지 않는다', () => {
  const put = (f, at) => writeFileSync(at_(f), JSON.stringify({ ok: false, why: '429 요청 한도를 넘었습니다', at }));
  const at_ = (f) => at(`.try/${f}`);
  put('status-fail.json', new Date().toISOString()); put('status-old.json', new Date(Date.now() - 2 * 86400e3).toISOString());
  assert.equal(make('.try/fail', '.try/weeks', '.try/status-fail.json').status, 0); assert.equal(make('.try/failold', '.try/weeks', '.try/status-old.json').status, 0);
  assert.equal(make('.try/failempty', '.try/none', '.try/status-fail.json').status, 0);
  const h = readFileSync(at('.try/fail/index.html'), 'utf8');
  assert.match(h, /새 주를 받아 오지 못했습니다\(429 요청 한도를 넘었습니다\)\. 12월 20일 주 책장을 그대로/);
  assert.match(readFileSync(at('.try/fail/q/books-best-general/index.html'), 'utf8'), /새 주를 받아 오지 못했습니다/);
  assert.ok(!/class="warn" role="status">오늘/.test(readFileSync(at('.try/failold/index.html'), 'utf8')));
  assert.match(readFileSync(at('.try/failempty/index.html'), 'utf8'), /새 주를 받아 오지 못했습니다\(429/);
  assert.ok(!/class="warn" role="status">오늘/.test(readFileSync(at('.try/full/index.html'), 'utf8')));
});
test('느리게 열릴 때와 스크립트가 꺼진 때의 안내가 첫 HTML 에 있고, 스크립트가 없는 쪽에는 붙지 않는다', () => {
  for (const f of ['.try/full/index.html', '.try/full/q/books-best-general/index.html', '.try/full/book/almond/index.html', '.try/empty/index.html']) {
    const h = readFileSync(at(f), 'utf8'); assert.match(h, /id="slow"[^>]*hidden/, f); assert.match(h, /<noscript>/, f); assert.match(h, /다시 열기/, f); assert.match(h, /window\.shelfUp/, f);
  }
  assert.match(readFileSync(at('site/main.js'), 'utf8'), /window\.shelfUp = 1/);
  assert.ok(!readFileSync(at('.try/full/thickness/index.html'), 'utf8').includes('id="slow"'));
});
test('두께 쪽은 꽂은 책을 겹치지 않게 세고, 2주를 넘기는 책의 수와 가장 얇은·두꺼운 책을 적는다', () => {
  const h = readFileSync(at('.try/full/thickness/index.html'), 'utf8');
  const m = h.match(/겹친 것을 빼고 (\d+)권입니다\. 하루 20분, 한 쪽에 60초로 읽으면 그 가운데 <b>(\d+)권<\/b>이 2주를 넘깁니다\. 가장 얇은 .+? (\d+)쪽, 가장 두꺼운 .+? (\d+)쪽/);
  assert.ok(m, '두께 쪽 요약 줄');
  const books = new Set(pages.filter((p) => p.u.pathname.includes('/book/')).map((p) => p.u.pathname));
  assert.equal(+m[1], books.size); assert.ok(+m[2] <= +m[1]); assert.ok(+m[3] < +m[4]);
  assert.match(h, /AI 답 \d+개 가운데 책이 몇 쪽인지 적은 답은 \d+개입니다/);
});
test('지난주 자료가 있으면 이번 주에 새로 나온 책을 적고, 없으면 적지 않는다', () => {
  mkdirSync(at('.try/two/'), { recursive: true });
  const cur = JSON.parse(readFileSync(at('.try/weeks/2026-12-20.json'), 'utf8')), prev = structuredClone(cur); prev.week = '2026-12-13';
  prev.shelves[0].books = prev.shelves[0].books.filter((b) => b.name !== '아몬드');
  writeFileSync(at('.try/two/2026-12-20.json'), JSON.stringify(cur)); writeFileSync(at('.try/two/2026-12-13.json'), JSON.stringify(prev));
  assert.equal(make('.try/twoout', '.try/two').status, 0);
  assert.match(readFileSync(at('.try/twoout/index.html'), 'utf8'), /지난주 답에 없던 책 1권<\/b> <a href="book\/almond\/">아몬드/);
  assert.ok(!/지난주 답에 없던 책/.test(readFileSync(at('.try/full/index.html'), 'utf8')));
});
test('새 주를 언제 다시 받는지 화면에 적고, 오래된 책장을 알릴 자리가 있다', () => {
  const h = readFileSync(at('.try/full/index.html'), 'utf8');
  assert.match(h, /매주 월요일과 화요일 오전에 GenRank의 새 주 측정을 받아/); assert.match(h, /id="old"[^>]*hidden/);
  assert.match(readFileSync(at('.github/workflows/shelf.yml'), 'utf8'), /cron: '40 1 \* \* 1,2'/);
});
test('실제 자료로 만든 첫 화면은 빈 책장 문구를 쓰지 않는다(실패 안내가 붙은 날에도)', () => {
  const blank = /(자료를|답을)\s*(아직\s*)?받지 못(했습니다|해)|아직 못 받았다|책장이 비어 있습니다/;
  for (const f of ['.try/full/index.html', '.try/fail/index.html']) assert.ok(!blank.test(readFileSync(at(f), 'utf8')), f);
  assert.ok(blank.test(readFileSync(at('.try/empty/index.html'), 'utf8')));
});
test('열쇠가 저장소와 결과물에 없다', () => {
  const src = ['lib/', 'scripts/', 'site/', '.try/full/'].flatMap((d) => walk(at(d))).filter((u) => /\.(m?js|html|css|py|json)$/.test(u.pathname));
  for (const u of src) { const t = readFileSync(u, 'utf8'); assert.ok(!/grk?_[A-Za-z0-9]{12,}|Bearer [A-Za-z0-9_-]{16,}/.test(t), u.pathname); if (/\.try/.test(u.pathname)) assert.ok(!/GENRANK_API_KEY|api\/v2/.test(t), u.pathname); }
});
test('두께 막대는 제목 길이와 상관없이 쪽수 비율로만 길어진다', () => {
  const css = readFileSync(at('site/style.css'), 'utf8'), rule = css.slice(css.indexOf('.pile li{'));
  assert.ok(!/min-width:fit-content/.test(rule.slice(0, 700))); assert.match(rule, /span:before\{[^}]*width:calc\(var\(--p\)/);
});
