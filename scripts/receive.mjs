// 새 주의 서가를 GenRank API v2 에서 받는다.  GENRANK_API_KEY=... npm run receive
// 질문 여덟 개를 /questions/results 한 번으로 받고, 응답은 data/weeks/<주>.json 으로 줄여 둔다.
import { mkdir, writeFile, access } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { SHELVES } from '../lib/shelves.mjs';
import { shelf } from '../lib/collect.mjs';

const SAY = {
  400: '요청 값이 잘못됐습니다', 401: '키를 확인해 주세요', 403: '이 키로는 볼 수 없는 자료입니다',
  429: '요청 한도를 넘었습니다', 503: 'GenRank 점검 중입니다',
};
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

export async function ask(path, { key, base = 'https://www.genrank.com/api/v2', get = fetch, pause = sleep, tries = 4 }) {
  let last = '';
  for (let n = 1; n <= tries; n++) {
    let res;
    try { res = await get(base + path, { headers: { authorization: `Bearer ${key}`, accept: 'application/json' }, signal: AbortSignal.timeout(30000) }); }
    catch { last = '연결이 끊겼습니다'; await pause(n * 4000); continue; }
    if (res.ok) return res.json();
    last = `${res.status} ${SAY[res.status] || '알 수 없는 응답'}`;
    const body = await res.json().catch(() => ({}));
    if (body.code === 'QUOTA_EXCEEDED' || ![429, 500, 502, 503, 504].includes(res.status)) break;
    await pause(1000 * Math.min(90, Number(res.headers.get('retry-after')) || n * 8));
  }
  throw Object.assign(new Error(`GenRank 자료를 받지 못했습니다: ${last}`), { why: last });
}

export async function receive(opt, dir) {
  const slugs = SHELVES.map((s) => s.slug).join(',');
  const body = await ask(`/questions/results?slugs=${slugs}&language=ko`, opt);
  const shelves = (body.results || []).filter((r) => (r.responses || []).length).map(shelf);
  if (!shelves.length) return { week: null, why: '답이 담긴 질문이 없습니다' };
  const week = shelves.map((s) => s.week).sort().at(-1);
  const file = new URL(`${week}.json`, dir);
  if (await access(file).then(() => true, () => false)) return { week, why: '이미 받은 주입니다' };
  await mkdir(dir, { recursive: true });
  await writeFile(file, JSON.stringify({ week, from: 'GenRank.com API v2 /questions/results', missing: body.missing || [], shelves }, null, 1) + '\n');
  return { week, shelves };
}

// 지난주 파일이 없으면 질문마다 지난주 답을 받아 채운다. 이번 주에 새로 나온 책을 가릴 때 쓴다.
export async function backfill(opt, dir, week) {
  const [y, m, d] = week.split('-').map(Number), prev = new Date(Date.UTC(y, m - 1, d - 7)).toISOString().slice(0, 10);
  const file = new URL(`${prev}.json`, dir);
  if (await access(file).then(() => true, () => false)) return null;
  const shelves = [];
  for (const s of SHELVES) {
    const r = await ask(`/questions/${s.slug}/results?language=ko&week=${prev}`, opt);
    if (r.week_start === prev && (r.responses || []).length) shelves.push(shelf(r));
  }
  if (shelves.length !== SHELVES.length) return null;      // 일부만 받은 주와 견주면 새 책이 부풀려진다
  await writeFile(file, JSON.stringify({ week: prev, from: 'GenRank.com API v2 /questions/{slug}/results', missing: [], shelves }, null, 1) + '\n');
  return prev;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const key = process.env.GENRANK_API_KEY;
  // 이번 받기가 어떻게 끝났는지 적어 둔다. make 가 읽어 실패한 날에는 화면에 까닭을 쓴다. 저장소에는 올리지 않는다(.gitignore).
  const note = (ok, why) => writeFile(new URL(process.env.RECEIVE_STATUS || 'data/.last-receive.json', new URL('../', import.meta.url)), JSON.stringify({ ok, why, at: new Date().toISOString() }) + '\n').catch(() => {});
  if (!key) { await note(false, '열쇠가 없습니다'); console.error('GENRANK_API_KEY 가 없습니다. 받은 것 없이 끝냅니다.'); process.exit(2); }
  const opt = { key, base: process.env.GENRANK_API_BASE }, dir = new URL('../data/weeks/', import.meta.url);
  try {
    const r = await receive(opt, dir);
    await note(Boolean(r.week), r.shelves ? '새 주를 받았습니다' : r.why);
    console.log(r.shelves ? `${r.week} 주: 서가 ${r.shelves.length}개, 답 ${r.shelves.reduce((n, s) => n + s.answers, 0)}개` : `${r.week || ''} ${r.why}`);
    const got = r.week && await backfill(opt, dir, r.week).catch((e) => { console.error('지난주는 못 채웠습니다:', e.why || e.message); });
    if (got) console.log(`${got} 주도 받아 견줄 자료로 둡니다`);
  } catch (e) { await note(false, e.why || '연결이 끊겼습니다'); console.error(e.message); process.exit(1); }
}
