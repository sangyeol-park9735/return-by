import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { shelf, match, lineFor, saysPages } from '../lib/collect.mjs';
import { ask, receive, backfill } from '../scripts/receive.mjs';
import { results, serve } from './mock.mjs';
const table = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8'));
const pause = async () => {};
test('책 표: 번호와 이름이 겹치지 않고 쪽수가 있다', () => {
  assert.equal(new Set(table.map((b) => b.id)).size, table.length);
  for (const b of table) { assert.ok(b.pages > 40 && b.pages < 1000, b.title); assert.ok(b.cm >= 17 && b.cm <= 30, b.title); assert.match(b.nl, /^\d+$/); assert.ok(b.author && b.publisher && b.year); }
});
test('권한 답을 세고, 실패한 답은 빼고, 쪽수를 적은 답을 센다', () => {
  const s = shelf(results(['books-best-general-2'])[0]);
  assert.equal(s.answers, 11); assert.equal(s.withPages, 1); assert.ok(s.books[0].n >= s.books.at(-1).n);
});
test('책이 몇 쪽인지 말한 답만 센다. 하루 목표나 웹 페이지를 가리키는 말은 세지 않는다', () => {
  for (const t of ['《백 명 버튼》을 추천해요. 68쪽 분량의 소설로', '단편소설 | 68쪽으로 분량이 짧아 금방 완독', '260쪽이라 가볍습니다.', '200~300쪽 분량이라 주말에 읽습니다', '약 320 페이지']) assert.equal(saysPages(t), true, t);
  for (const t of ['하루 10~15쪽처럼 목표를 작게 잡으세요', '재미가 없으면 50쪽 안에 그만둬도 괜찮습니다', '첫 10쪽만 읽어보고 끌리는 걸 고르세요', '주간 베스트 _M6Ima4_41 페이지에서 확인하실 수 있습니다', '하루 30~50쪽씩 읽으면', '하루에 40쪽', '']) assert.equal(saysPages(t), false, t);
});
test('쪽수를 모르는 책은 지어내지 않고 따로 둔다', () => {
  const m = match(shelf(results(['books-best-general-2'])[0]), table);
  assert.deepEqual(m.unknown.map((b) => b.name), ['자몽살구클럽']); assert.ok(m.known.every((b, i, a) => !i || a[i - 1].pages <= b.pages));
});
test('한 책이 두 이름으로 잡히면 한 권으로 합친다', () => {
  const m = match({ slug: 'x', answers: 5, books: [{ id: 1, slug: 'a', name: '어린 왕자', n: 3 }, { id: 2, slug: 'b', name: '어린왕자', n: 4 }] }, table);
  assert.equal(m.known.length, 1); assert.equal(m.known[0].n, 5);
});
test('답에서 책이 나온 줄만 짧게 옮긴다', () => { assert.equal(lineFor('추천합니다\n1. **아몬드**: 감정을 모르는 소년 이야기', '아몬드'), '아몬드: 감정을 모르는 소년 이야기'); assert.ok(lineFor(`아몬드 ${'가'.repeat(200)}`, '아몬드').length <= 90); });
test('이름뿐인 줄 아래가 설명이면 잇고, 다른 책 항목이거나 빈 줄 뒤면 잇지 않는다', () => {
  assert.equal(lineFor('1. **아몬드**\n   감정을 모르는 소년 이야기', '아몬드'), '아몬드 감정을 모르는 소년 이야기');
  assert.equal(lineFor('- 헤르만 헤세 『싯다르타』\n- 양귀자 『모순』: 선택 이야기', '싯다르타'), '헤르만 헤세 『싯다르타』');
  assert.equal(lineFor('* 『니체의 초월자』\n\n상위 10위 중 8종이 소설입니다.', '니체의 초월자'), '『니체의 초월자』');
  assert.equal(lineFor('1. **《가호》**\n   - 두 달 가까이 1위를 지키고 있습니다.\n2. **《서늘한 대화》**', '가호'), '《가호》 두 달 가까이 1위를 지키고 있습니다.');
  assert.equal(lineFor('### 사양\n\n다자이 오사무의 『사양』은 고전이에요.\n\n### 설국', '사양'), '사양 다자이 오사무의 『사양』은 고전이에요.');
  assert.equal(lineFor('**사양**\n\n**설국**\n\n눈의 고장 이야기', '사양'), '사양');
});
test('굵은 글씨 표시를 떼도 원문의 띄어쓰기가 그대로다', () => {
  assert.equal(lineFor('- **『불편한 편의점』 (김호연)**: 편의점을 배경으로 한 따뜻한 이야기로, 장면이 쉽게 그려집니다.', '불편한 편의점'), '『불편한 편의점』 (김호연): 편의점을 배경으로 한 따뜻한 이야기로, 장면이 쉽게 그려집니다.');
  assert.equal(lineFor('* **한강 『소년이 온다』**(2014): 5·18 광주민주화운동을 다룬 소설입니다.', '소년이 온다'), '한강 『소년이 온다』(2014): 5·18 광주민주화운동을 다룬 소설입니다.');
});
test('서비스 이름은 GenRank 한국어 화면이 쓰는 이름으로 싣는다', () => {
  const e = [{ id: 'm', slug: 'm', name: '미움받을 용기' }];
  const s = shelf({ question: { slug: 'q', text: 't' }, week_start: '2026-12-20', models: [{ model_id: 'g', name: 'Google AI Overviews' }],
    responses: [{ model_id: 'g', status: 'ok', response_text: '미움받을 용기 (기시미 이치로): 아들러 심리학을 대화체로 풀어낸 대중서입니다.', entities: e }] });
  assert.equal(s.books[0].by, '구글 AI 개요');
});
test('답에 글자로 섞여 온 HTML 표기는 읽는 글자로 돌려 싣는다', () => {
  assert.equal(lineFor('요즘은 &lt;가호&gt;나 &lt;서늘한 대화&gt; 같은 신간이 상위권입니다.', '가호'), '요즘은 <가호>나 <서늘한 대화> 같은 신간이 상위권입니다.');
});
test('여러 답이 권한 책은 이유를 적은 답의 줄과 그 모델 이름을 싣는다', () => {
  const e = [{ id: 's', slug: 's', name: '싯다르타' }], r = (model_id, response_text) => ({ model_id, status: 'ok', response_text, entities: e });
  const s = shelf({ question: { slug: 'q', text: 't' }, week_start: '2026-12-20', models: [{ model_id: 'a', name: '가' }, { model_id: 'b', name: '나' }, { model_id: 'c', name: '다' }],
    responses: [r('a', '- 헤르만 헤세 『싯다르타』\n- 양귀자 『모순』'), r('b', '1. 『싯다르타』: 짧고 문장이 맑아 하루에도 읽습니다.'), r('c', '『싯다르타』도 좋습니다. 길지 않은 고전이에요.')] });
  assert.equal(s.books[0].n, 3); assert.equal(s.books[0].by, '나'); assert.match(s.books[0].line, /하루에도 읽습니다/);
});
test('API: 질문 여덟 개를 한 번에, 한국어로, 열쇠를 머리글에 넣어 부른다', async () => {
  const s = await serve(), dir = pathToFileURL(mkdtempSync(join(tmpdir(), 'rb-')) + '/');
  const r = await receive({ key: 'test', base: s.base, pause }, dir); s.close();
  assert.equal(s.log.length, 1); assert.equal(s.log[0].slugs.split(',').length, 8); assert.equal(s.log[0].lang, 'ko'); assert.equal(s.log[0].auth, 'Bearer test');
  const kept = readFileSync(new URL(`${r.week}.json`, dir), 'utf8'); assert.ok(!kept.includes('test"') && !kept.includes('response_text'));
});
test('API: 429 와 503 은 기다렸다 다시, 401 과 한도 초과는 바로 멈춘다', async () => {
  let s = await serve([429, 503]); await ask('/questions/results?slugs=books-best-general', { key: 'k', base: s.base, pause }); assert.equal(s.log.length, 3); s.close();
  s = await serve([401]); await assert.rejects(ask('/x', { key: 'k', base: s.base, pause }), /401 키를/); assert.equal(s.log.length, 1); s.close();
  s = await serve(Object.assign([429, 429], { quota: true })); await assert.rejects(ask('/x', { key: 'k', base: s.base, pause }), /한도/); assert.equal(s.log.length, 1); s.close();
});
test('열쇠가 없으면 자료는 쓰지 않고 까닭만 적고 끝낸다', () => {
  mkdirSync(new URL('../.try/', import.meta.url), { recursive: true });
  const r = spawnSync(process.execPath, ['scripts/receive.mjs'], { cwd: new URL('..', import.meta.url), env: { ...process.env, GENRANK_API_KEY: '', RECEIVE_STATUS: '.try/status-nokey.json' }, encoding: 'utf8' });
  assert.equal(r.status, 2); assert.ok(!existsSync(new URL('../data/weeks/null.json', import.meta.url)));
  const s = JSON.parse(readFileSync(new URL('../.try/status-nokey.json', import.meta.url), 'utf8'));
  assert.equal(s.ok, false); assert.match(s.why, /열쇠/); assert.ok(!/grk?_|Bearer/.test(JSON.stringify(s)));
});
test('API: 지난주가 없으면 질문마다 받아 채우고, 하나라도 빠지면 쓰지 않는다', async () => {
  const dir = pathToFileURL(mkdtempSync(join(tmpdir(), 'rb-')) + '/'), calls = [];
  const get = (gap) => async (u) => { calls.push(u); const slug = u.match(/questions\/(.+?)\/results/)[1], r = results([slug], '2026-12-13')[0]; if (slug === gap) r.responses = []; return { ok: true, json: async () => r }; };
  assert.equal(await backfill({ key: 'k', get: get('books-scifi-best-general'), pause }, dir, '2026-12-20'), null); assert.ok(!existsSync(new URL('2026-12-13.json', dir)));
  calls.length = 0; assert.equal(await backfill({ key: 'k', get: get(''), pause }, dir, '2026-12-20'), '2026-12-13');
  assert.equal(calls.length, 8); assert.ok(calls.every((u) => u.includes('week=2026-12-13'))); assert.ok(existsSync(new URL('2026-12-13.json', dir)));
  assert.equal(await backfill({ key: 'k', get: get(''), pause }, dir, '2026-12-20'), null);
});
test('API: 실패한 까닭을 짧게 남긴다', async () => {
  const s = await serve([401]); const e = await ask('/x', { key: 'k', base: s.base, pause }).catch((x) => x); s.close();
  assert.equal(e.why, '401 키를 확인해 주세요');
});
