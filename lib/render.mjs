// 첫 HTML 에 책과 날수를 모두 써 둔다. 스크립트가 꺼져 있어도 읽히고, 검색 로봇도 같은 글을 본다.
import { DEFAULT, days, hoursText, perDay, total } from './plan.mjs';
import { SHELVES, questionUrl, brandUrl, categoryUrl } from './shelves.mjs';
import { PASSAGE, SOURCE } from './passage.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const NAME = '반납일까지';
export const nlUrl = (b) => `https://www.nl.go.kr/NL/contents/search.do?isMobile=false&innerYn=false#viewKey=${b.nl}&viewType=${b.nlType}&category=도서&pageIdx=1&jourId=`;
const CLOTH = 8;
const SHELF_CM = 24.5;
const hue = (id) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % CLOTH;
export const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const weekText = (w) => `${+w.slice(5, 7)}월 ${+w.slice(8, 10)}일 주`;
export const has = (w, l, r) => { const c = String(w).replace(/[^0-9A-Za-z가-힣]/g, '').slice(-1).charCodeAt(0); return w + ((c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : '013678lmnr'.includes(String.fromCharCode(c).toLowerCase())) ? l : r); };

export function head({ title, desc, path, og, site, up, noscript = '' }) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(site + path)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(site + path)}">
<meta property="og:image" content="${esc(`${site}og/${og}.png`)}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#2C3942">
<link rel="icon" href="${up}icon.svg" type="image/svg+xml">
<link rel="preload" href="${up}plex-b.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}style.css">
${noscript}</head>`;
}

export function spine(b, up) {
  const w = Math.round(Math.min(104, Math.max(27, b.pages / 7.4)));
  const n = [...b.title].length;
  const h = Math.round(Math.min(b.cm, SHELF_CM) * 10.4);      // 선반 한 칸보다 큰 책(대학 교재 등)은 칸 높이까지만 그린다
  const lines = w >= 44 && n > 12 ? 2 : 1;
  const fs = Math.max(11, Math.min(lines === 2 ? 17 : 19, Math.min(w * (lines === 2 ? 0.36 : 0.5), (h - 36) / (n / lines) * 0.98)));
  const d = days(b.pages, DEFAULT);
  return `<li class="b c${hue(b.id)}${b.fresh ? ' new' : ''}" data-id="${b.id}" style="--w:${w}px;--h:${h}px;--f:${fs.toFixed(1)}px"><a href="${up}book/${b.id}/"><span class="d"><b>${d}</b>일</span><span class="s"><span class="t">${esc(b.title)}</span></span><span class="vh">, ${b.pages}쪽, AI 답 ${b.n}개가 권함${b.fresh ? ', 지난주에 없던 책' : ''}</span></a></li>`;
}

// 늦게 열릴 때와 스크립트가 꺼진 때. 책과 날수는 첫 HTML 에 있어 그대로 읽히므로 무엇이 쉬는지만 알린다.
export const guard = `<p class="slow" id="slow" role="status" hidden>화면이 느리게 열리고 있습니다. 책과 날수는 지금도 읽을 수 있고, 속도 재기와 달력은 다 열리면 켜집니다. <button class="lnk" type="button" onclick="location.reload()">다시 열기</button></p>
<noscript><p class="slow">스크립트가 꺼져 있습니다. 책과 날수는 그대로 읽을 수 있고, 속도 재기와 달력에 넣기만 쉽니다.</p></noscript>
<script>setTimeout(function(){if(!window.shelfUp)document.getElementById('slow').hidden=false},4000)</script>`;
// 새 주 받기에 실패한 날에는 까닭과 지금 보이는 책장의 주를 적는다.
export const failNote = (fail, week) => (fail ? `<p class="warn" role="status">오늘 GenRank에서 새 주를 받아 오지 못했습니다(${esc(fail)}). ${week ? `${weekText(week)} 책장을 그대로 보여 드립니다.` : '받는 대로 책장을 채웁니다.'}</p>` : '');

export const stampHtml = `<li class="stamp" aria-label="여기까지가 대출 기간 안에 읽는 책"><span><i>반납</i><b id="due">14일 뒤</b></span></li>`;

const tabs = (cur, up, list) => `<nav class="tabs" aria-label="AI에게 물은 책장">${list.map((s) => `<a href="${s.slug === list[0].slug ? up || './' : `${up}q/${s.slug}/`}"${s.slug === cur ? ' aria-current="page"' : ''}>${esc(s.tab)}</a>`).join('')}</nav>`;

const reading = `<section class="read" id="read" aria-labelledby="rh">
<h2 id="rh">먼저 한 쪽 읽어 보세요</h2>
<div class="paper" id="paper" data-state="wait"><div class="txt">${PASSAGE.map((p) => `<p>${esc(p)}</p>`).join('')}</div><p class="own" hidden>손에 든 책을 아무 데나 펴세요. 단추를 누르고 한 쪽을 끝까지 읽은 다음 다시 누르면 됩니다.</p></div>
<button class="go" id="go" type="button">읽기 시작</button>
<p class="say" id="say" role="status"></p>
<p class="small"><button class="lnk" id="own" type="button">손에 든 책으로 재기</button> <span id="src">${SOURCE.author}, 「${SOURCE.title}」 첫머리</span></p>
</section>`;

export const sentence = `<form class="set" id="set" onsubmit="return false">한 쪽에 <label><span class="vh">한 쪽 읽는 초</span><input id="sec" type="number" inputmode="numeric" min="12" max="600" value="${DEFAULT.sec}"></label>초, 하루에 <label><span class="vh">하루 읽는 분</span><input id="min" type="number" inputmode="numeric" min="5" max="600" step="5" value="${DEFAULT.min}"></label>분, <label><span class="vh">빌리는 날수</span><input id="loan" type="number" inputmode="numeric" min="1" max="60" value="${DEFAULT.loan}"></label>일 동안 빌린다</form>`;

export function foot(week, up) {
  return `<footer class="foot"><p><strong>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></strong>${week ? ` ${weekText(week)} 측정, 책 분야 <a href="${categoryUrl}">순위 보기</a>` : ''}</p>
<p>쪽수와 책 높이는 국립중앙도서관 소장 기록에서 책마다 한 판을 골라 적었습니다. 판이 다르면 쪽수도 다릅니다.</p>
<p>날수는 어림입니다. 같은 한 쪽이라도 소설과 이론서는 걸리는 시간이 다릅니다. 읽은 시간과 빌린 책은 이 기기에만 저장됩니다.</p>
<p>책장은 매주 월요일과 화요일 오전에 GenRank의 새 주 측정을 받아 다시 꽂습니다.</p>
<p><a href="${up}thickness/">AI가 권한 책의 두께</a> <a href="${up || './'}">책장으로</a></p></footer>`;
}

const payload = (o) => `<script type="application/json" id="data">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
export const slim = (b) => ({ id: b.id, title: b.title, author: b.author, publisher: b.publisher, year: b.year, pages: b.pages, n: b.n, line: b.line, by: b.by, gr: brandUrl(b.genrank), nl: nlUrl(b), fresh: b.fresh || undefined });

// 다시 온 사람에게: 지난주 답에는 없다가 이번 주에 권한 책. 많이 권한 순서로 넷까지 이름을 적는다.
export const freshLine = (sh, up) => {
  const f = sh.known.filter((b) => b.fresh).sort((a, b) => b.n - a.n || a.pages - b.pages); if (!f.length) return '';
  return `<p class="fresh"><b>지난주 답에 없던 책 ${f.length}권</b> ${f.slice(0, 4).map((b) => `<a href="${up}book/${b.id}/">${esc(b.title)}</a> ${b.pages}쪽`).join(', ')}${f.length > 4 ? ` 밖 ${f.length - 4}권` : ''}</p>`;
};

export function shelfPage({ sh, list, site, up, home, fail }) {
  const meta = SHELVES.find((s) => s.slug === sh.slug), path = home ? '' : `q/${sh.slug}/`;
  const over = sh.known.filter((b) => days(b.pages, DEFAULT) > DEFAULT.loan), cut = sh.known.length - over.length;
  const thick = sh.known.at(-1);
  const title = home ? `${NAME}: AI가 권한 책, 반납 전에 다 읽을까` : `${meta.tab}, 2주 안에 다 읽을까 | ${NAME}`;
  const desc = `${home ? '' : `“${sh.text}” `}한 쪽 읽는 시간을 재면 AI가 권한 책 ${sh.known.length}권이 며칠 걸리는지 나옵니다. ${thick ? `가장 두꺼운 책은 ${thick.title}, ${thick.pages}쪽.` : ''}`;
  return `${head({ title, desc, path, og: home ? 'home' : sh.slug, site, up })}
<body>
<header class="top"><a class="name" href="${up || './'}">${NAME}</a>${tabs(sh.slug, up, list)}</header>
${guard}
<main>
<aside class="mine" id="mine" hidden></aside>
<div class="lead"><h1>한 쪽을 읽으면 AI가 권한 책이 <em>며칠</em> 걸리는지 나옵니다</h1></div>
<div class="desk">${reading}
<section class="case" aria-labelledby="ch">
<h2 id="ch"><a href="${questionUrl(sh.slug)}">“${esc(sh.text)}”</a></h2>
<p class="ask">이렇게 물었을 때 AI가 답 ${sh.answers}개에서 권한 책. <a href="${questionUrl(sh.slug)}">GenRank ${weekText(sh.week)}</a></p>
${failNote(fail, sh.week)}<p class="warn" id="old" role="status" hidden></p>
${sentence}
<p class="sum" id="sum" role="status">${sh.known.length}권 가운데 <b>${cut}권</b>을 반납 전에 덮습니다.${over.length ? ` ${esc(has(thick.title, '은', '는'))} ${days(thick.pages, DEFAULT)}일 걸립니다.` : ''}</p>
<ol class="row" id="row">${sh.known.slice(0, cut).map((b) => spine(b, up)).join('')}${stampHtml}${over.map((b) => spine(b, up)).join('')}</ol>
${freshLine(sh, up)}<p class="tip">책을 누르면 하루에 몇 쪽씩 읽을지 나눠 줍니다.</p>
</section></div>
<section class="notes">
<div><h2>답은 두께를 말해 줬을까</h2><p>답 ${sh.answers}개 가운데 권한 책이 몇 쪽인지 적은 답은 <b>${sh.withPages}개</b>입니다. ${sh.known.length > 1 ? `그런데 가장 얇은 ${esc(has(sh.known[0].title, '은', '는'))} ${sh.known[0].pages}쪽, 가장 두꺼운 ${esc(has(thick.title, '은', '는'))} ${thick.pages}쪽으로 ${(thick.pages / sh.known[0].pages).toFixed(1)}배 차이가 납니다.` : ''} <a href="${up}thickness/">책장마다 보기</a></p></div>
<div><h2>찾는 책이 없다면</h2><form class="any" id="any" onsubmit="return false"><label>쪽수만 넣기 <input id="anyp" type="number" inputmode="numeric" min="1" max="3000" placeholder="320"></label>쪽 <output id="anyo"></output></form>${sh.unknown.length ? `<p class="small">쪽수를 확인하지 못했거나 책 한 권이 아니어서(작가 이름, 여러 권짜리) 꽂지 않은 이름: ${sh.unknown.slice(0, 14).map((b) => `<a href="${brandUrl(b.slug)}">${esc(b.name)}</a>`).join(', ')}${sh.unknown.length > 14 ? ` 밖 ${sh.unknown.length - 14}개` : ''}</p>` : ''}</div>
</section>
</main>
${foot(sh.week, up)}
<dialog id="dlg" aria-labelledby="dt"></dialog>
${payload({ page: 'shelf', week: sh.week, answers: sh.answers, q: questionUrl(sh.slug), up, books: sh.known.map(slim) })}
<script type="module" src="${up}main.js"></script>
</body></html>`;
}

export function bookPage({ b, on, site, up, week }) {
  const d = days(b.pages, DEFAULT), title = `${b.title} ${b.pages}쪽, 며칠이면 다 읽을까 | ${NAME}`;
  const desc = `${b.author}, ${has(b.title, '은', '는')} ${b.pages}쪽입니다. 하루 20분씩 읽으면 ${d}일, 2주 안에 덮으려면 하루 ${perDay(b.pages, 14)}쪽입니다.`;
  return `${head({ title, desc, path: `book/${b.id}/`, og: b.id, site, up })}
<body class="one">
<header class="top"><a class="name" href="${up}">${NAME}</a></header>
${guard}
<main><article class="book" id="book">
<h1>${esc(b.title)}</h1><p class="by">${esc(b.author)}, ${esc(b.publisher)} ${b.year}, <a href="${esc(nlUrl(b))}">${b.pages}쪽</a></p>
<p class="ans">한 쪽에 60초, 하루 20분이면 <b>${d}일</b> 걸립니다. 다 읽는 데 드는 시간은 ${hoursText(total(b.pages, 60))}입니다. 2주 안에 덮으려면 하루 ${perDay(b.pages, 14)}쪽씩 읽어야 합니다.</p>
</article>
<section class="on"><h2>이 책을 권한 답</h2><ul>${on.map((o) => `<li><a href="${questionUrl(o.slug)}">“${esc(o.text)}”</a> 답 ${o.answers}개 가운데 ${o.n}개${o.line ? `<q>${esc(o.line)}</q><cite>${esc(o.by)}</cite>` : ''}</li>`).join('')}</ul>
<p><a href="${brandUrl(b.genrank)}">GenRank에서 ${esc(b.title)} 보기</a> ${weekText(week)} 측정</p></section></main>
${foot(week, up)}
<dialog id="dlg" aria-labelledby="dt"></dialog>
${payload({ page: 'book', week, answers: on[0]?.answers, q: questionUrl(on[0]?.slug), up, books: [slim(b)] })}
<script type="module" src="${up}main.js"></script>
</body></html>`;
}

export function thicknessPage({ all, site, up, week }) {
  const ans = all.reduce((n, s) => n + s.answers, 0), wp = all.reduce((n, s) => n + s.withPages, 0);
  const rows = all.filter((s) => s.known.length).map((s) => ({ s, m: median(s.known.map((b) => b.pages)), out: s.known.filter((b) => days(b.pages, DEFAULT) > 14).length }));
  const max = Math.max(...all.flatMap((s) => s.known.map((b) => b.pages)), 1);
  // 여러 책장에 거듭 나온 책은 한 번만 센다.
  const uniq = [...new Map(all.flatMap((s) => s.known).map((b) => [b.id, b])).values()].sort((a, b) => a.pages - b.pages);
  const late = uniq.filter((b) => days(b.pages, DEFAULT) > 14).length;
  return `${head({ title: `AI가 권한 책의 두께 | ${NAME}`, desc: `AI 답 ${ans}개 가운데 권한 책이 몇 쪽인지 적은 답은 ${wp}개. 질문마다 권한 책의 쪽수를 국립중앙도서관 기록과 맞춰 보았습니다.`, path: 'thickness/', og: 'thickness', site, up })}
<body class="thick">
<header class="top"><a class="name" href="${up}">${NAME}</a></header>
<main><h1>AI 답 ${ans}개 가운데 책이 몇 쪽인지 적은 답은 ${wp}개입니다</h1>
<p class="ask">${wp * 4 < ans ? '책을 권하면서 얼마나 두꺼운지는 좀처럼 말하지 않습니다. ' : ''}권한 책을 도서관 기록과 맞춰 쪽수를 붙였습니다. 옆으로 누운 책 한 권이 한 줄이고, 길이가 두께입니다.</p>
${uniq.length > 1 ? `<p class="ans">쪽수를 붙여 꽂은 책은 겹친 것을 빼고 ${uniq.length}권입니다. 하루 20분, 한 쪽에 60초로 읽으면 그 가운데 <b>${late}권</b>이 2주를 넘깁니다. 가장 얇은 ${esc(has(uniq[0].title, '은', '는'))} ${uniq[0].pages}쪽, 가장 두꺼운 ${esc(has(uniq.at(-1).title, '은', '는'))} ${uniq.at(-1).pages}쪽입니다.</p>` : ''}
${rows.map(({ s, m, out }) => `<section class="pile"><h2><a href="${up}q/${s.slug}/">${esc(SHELVES.find((x) => x.slug === s.slug).tab)}</a></h2><p>가운데 값 ${m}쪽. 하루 20분, 한 쪽에 60초로 2주를 넘기는 책이 ${s.known.length}권 가운데 ${out}권. <a href="${questionUrl(s.slug)}">질문 원문</a></p><ul>${s.known.map((b) => `<li class="c${hue(b.id)}" style="--p:${(b.pages / max * 100).toFixed(1)}%"><a href="${up}book/${b.id}/">${esc(b.title)}</a> <span>${b.pages}</span></li>`).join('')}</ul></section>`).join('')}
</main>${foot(week, up)}</body></html>`;
}

export function emptyPage({ site, fail }) {
  return `${head({ title: `${NAME}: AI가 권한 책, 반납 전에 다 읽을까`, desc: '한 쪽 읽는 시간을 재면 책 한 권이 며칠 걸리는지 나옵니다.', path: '', og: 'home', site, up: '' })}
<body><header class="top"><a class="name" href="./">${NAME}</a></header>
${guard}
<main><aside class="mine" id="mine" hidden></aside>
<div class="lead"><h1>한 쪽을 읽으면 책 한 권이 <em>며칠</em> 걸리는지 나옵니다</h1></div>
<div class="desk">${reading}<section class="case"><h2 id="ch">책장이 비어 있습니다</h2><p class="ask">GenRank에서 이번 주 자료를 아직 받지 못했습니다. 속도 재기와 쪽수 셈은 지금도 됩니다.</p>${failNote(fail, null)}${sentence}<p class="sum" id="sum" role="status"></p>
<form class="any" id="any" onsubmit="return false"><label>읽으려는 책이 몇 쪽인가요 <input id="anyp" type="number" inputmode="numeric" min="1" max="3000" placeholder="320"></label>쪽 <output id="anyo"></output></form></section></div></main>${foot(null, '')}
<dialog id="dlg"></dialog>${payload({ page: 'empty', up: '', books: [] })}<script type="module" src="main.js"></script></body></html>`;
}
