// GenRank 응답 하나를 서가에 필요한 만큼만 남긴다. 답변 전문은 저장소에 두지 않는다.
import { key } from './shelves.mjs';

// 권한 책이 몇 쪽인지 말한 답만 센다. "하루 10~15쪽", "첫 10쪽만", "50쪽 안에 그만둬도", "… 페이지에서 확인" 은 두께가 아니다.
const NUM = /(\d{2,4})\s*(?:쪽|페이지|pages?\b)/gi;
const BEFORE = /(?:하루|매일|날마다|첫|처음|한\s*번에)\s*(?:에\s*)?(?:약\s*)?(?:\d{1,4}\s*[~\-–]\s*)?$/;
const AFTER = /^\s*(?:씩|만|안에|까지|처럼|부터|에서|를\s*참고|로\s*이동|에\s*접속)/;
export function saysPages(text) {
  const t = String(text || '');
  for (const m of t.matchAll(NUM)) {
    const end = m.index + m[0].length;
    if (+m[1] >= 30 && !BEFORE.test(t.slice(Math.max(0, m.index - 12), m.index)) && !AFTER.test(t.slice(end, end + 8))) return true;
  }
  return false;
}
// 답에 글자 그대로 섞여 온 HTML 표기(&lt;가호&gt;)를 사람이 읽는 글자로 돌린다.
const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', '#39': "'", nbsp: ' ' };
const plain = (s) => s.replace(/&(lt|gt|amp|quot|#39|nbsp);/g, (_, n) => ENT[n]);
// GenRank 한국어 화면이 쓰는 서비스 이름. API 는 영어 이름을 준다.
const KO = { 'Google AI Overviews': '구글 AI 개요', 'Naver AI Briefing': '네이버 AI 브리핑', 'Naver AI Tab': '네이버 AI탭' };

// 답 안에서 책 이름이 나온 줄. 목록 기호와 굵은 글씨 표시를 떼고 90자로 자른다.
export function lineFor(text, name) {
  const k = key(name);
  if (!k) return '';
  const raw = String(text || '').split('\n');
  // 굵은 글씨 표시(**)는 자리를 남기지 않고 떼어 원문의 띄어쓰기를 지킨다. 제목·인용·표 기호는 빈칸으로 바꾼다.
  const lines = raw.map((l) => plain(l.replace(/^\s*[*]\s+/, '').replace(/[*`]+/g, '').replace(/[_#>|]+/g, ' ').replace(/\[(.*?)\]\(.*?\)/g, '$1').replace(/^\s*(?:[-•·]|\d+[.)])\s*/, '')).replace(/\s+/g, ' ').trim());
  const i = lines.findIndex((l) => key(l).includes(k));
  if (i < 0) return '';
  // 이름뿐인 짧은 줄이면 그 책의 설명 줄을 잇는다. 남의 설명을 붙이지 않으려고 두 경우를 가른다.
  //  목록 항목: 바로 아랫줄만 본다. 빈 줄, 제목 줄, 같은 깊이의 다른 항목이면 잇지 않고 더 깊이 들여 쓴 항목은 잇는다.
  //  제목처럼 혼자 선 줄: 빈 줄을 건너 첫 문단을 잇는다. 그 자리에 또 제목이나 목록이 오면 잇지 않는다.
  const dent = (l) => l.match(/^\s*/)[0].length, isItem = (l) => /^\s*(?:[-•·*]\s|\d+[.)]\s)/.test(l);
  const isHead = (l) => /^\s*#/.test(l) || /^\s*\*\*[^*]+\*\*[\s:：]*$/.test(l);
  let next = '';
  if (isItem(raw[i])) {
    const nx = raw[i + 1] ?? '';
    if (nx.trim() && !isHead(nx) && !(isItem(nx) && dent(nx) <= dent(raw[i]))) next = lines[i + 1];
  } else {
    let j = i + 1; while (j < raw.length && !raw[j].trim()) j++;
    if (j < raw.length && j - i <= 3 && !isHead(raw[j]) && !isItem(raw[j])) next = lines[j];
  }
  // 이름뿐인 줄: 짧거나, 문장으로 끝나지 않고 뒤에 풀이가 없는 줄(예: 《제목》 (지은이 / 출판사))
  const bare = lines[i].length < name.length + 12 || (lines[i].length < 46 && !/[.!?]$|(?:다|요|죠)$/.test(lines[i]) && !/[:：]\s*\S/.test(lines[i]));
  const line = bare && next ? `${lines[i]} ${next}` : lines[i];
  return line.length > 90 ? line.slice(0, 89) + '…' : line;
}

export function shelf(result) {
  const names = new Map((result.models || []).map((m) => [m.model_id, KO[m.name] || m.name]));
  const answers = (result.responses || []).filter((r) => r.status !== 'failed');
  const books = new Map();
  for (const r of answers) {
    for (const e of r.entities || []) {
      const b = books.get(e.id) || { id: e.id, slug: e.slug, name: e.name, n: 0, line: '', by: '' };
      b.n++;
      // 여러 답이 권한 책은 이름만 적은 줄보다 한마디라도 이유를 적은 답의 줄을 싣는다.
      const rich = (s) => s.length >= key(e.name).length + 16, l = b.line && rich(b.line) ? '' : lineFor(r.response_text, e.name);
      if (l && (!b.line || rich(l))) { b.line = l; b.by = names.get(r.model_id) || r.model_id; }
      books.set(e.id, b);
    }
  }
  return {
    slug: result.question.slug, text: result.question.text, week: result.week_start,
    answers: answers.length,
    withPages: answers.filter((r) => saysPages(r.response_text)).length,
    books: [...books.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ko')),
  };
}

// 확인한 쪽수를 붙인다. 표에 없는 이름은 지어내지 않고 따로 모은다.
export function match(sh, table) {
  const idx = new Map();
  for (const b of table) for (const n of [b.title, ...(b.also || [])]) idx.set(key(n), b);
  const known = [], unknown = [], seen = new Map();
  for (const b of sh.books) {
    const t = idx.get(key(b.name));
    if (!t) { unknown.push(b); continue; }
    const old = seen.get(t.id);
    if (old) { old.n = Math.min(sh.answers, old.n + b.n); continue; }   // 같은 책이 두 이름으로 잡힌 때
    const row = { ...t, n: b.n, line: b.line, by: b.by, genrank: b.slug };
    seen.set(t.id, row); known.push(row);
  }
  known.sort((a, b) => a.pages - b.pages || a.title.localeCompare(b.title, 'ko'));
  return { ...sh, known, unknown };
}
