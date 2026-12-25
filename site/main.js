import { DEFAULT, days, total, hoursText, perDay, minutesNeeded, check, iso, add, gap, nice, today, calendar } from './plan.mjs';

const $ = (id) => document.getElementById(id);
window.shelfUp = 1; $('slow')?.setAttribute('hidden', '');      // 다 열렸으니 느림 안내를 거둔다
const data = JSON.parse($('data').textContent);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const now = () => iso(new Date());

// 저장이 막힌 브라우저에서도 이번 화면 안에서는 그대로 쓴다.
const mem = {};
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return mem[k] ?? d; } };
const save = (k, v) => { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 없이 계속 */ } };

const clamp = (v, a, b, d) => (Number.isFinite(+v) && +v > 0 ? Math.min(b, Math.max(a, Math.round(+v))) : d);
const tidy = (s) => ({ sec: clamp(s.sec, 12, 600, DEFAULT.sec), min: clamp(s.min, 5, 600, DEFAULT.min), loan: clamp(s.loan, 1, 60, DEFAULT.loan) });
let set = tidy(load('pace', DEFAULT)), measured = load('measured', false);
let loans = load('loans', []).filter((l) => l && l.id && l.pages > 0 && l.due);

const jong = (w) => { const c = w.replace(/[^0-9A-Za-z가-힣]/g, '').slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 > 0 : /[013678lmnr]/i.test(String.fromCharCode(c)); };
const josa = (w, a, b) => w + (jong(w) ? a : b);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 책장 */
function paint(first) {
  for (const k of ['sec', 'min', 'loan']) if ($(k) && document.activeElement !== $(k)) $(k).value = set[k];
  const row = $('row');
  if (row) {
    const stamp = row.querySelector('.stamp'), lis = [...row.querySelectorAll('.b')], was = stamp.getBoundingClientRect();
    let cut = 0;
    lis.forEach((li, i) => {
      const b = data.books[i], d = days(b.pages, set), el = li.querySelector('.d b'), ok = d <= set.loan;
      el.textContent = d; li.classList.toggle('late', !ok); if (ok) cut++;
    });
    const before = lis[cut] || null;
    if (stamp.nextElementSibling !== before) {
      row.insertBefore(stamp, before);
      const is = stamp.getBoundingClientRect();
      if (!first && !calm) stamp.animate([{ transform: `translate(${was.left - is.left}px,${was.top - is.top}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    $('due').textContent = nice(add(now(), set.loan)).replace(/\(.\)/, '');
    const last = data.books.at(-1), n = data.books.length;
    $('sum').innerHTML = cut === n ? `${n}권 모두 반납 전에 덮습니다. 가장 두꺼운 ${esc(josa(last.title, '이', '가'))} ${days(last.pages, set)}일입니다.`
      : cut ? `${n}권 가운데 <b>${cut}권</b>을 반납 전에 덮습니다. ${esc(josa(last.title, '은', '는'))} ${days(last.pages, set)}일 걸립니다.`
        : `이 속도로는 반납 전에 덮는 책이 없습니다. 가장 얇은 ${esc(josa(data.books[0].title, '도', '도'))} 하루 ${minutesNeeded(data.books[0].pages, set)}분이 필요합니다.`;
  } else if ($('sum')) $('sum').textContent = `이대로면 반납 전에 ${Math.floor(set.loan * set.min * 60 / set.sec)}쪽까지 읽습니다.`;
  if (data.page === 'book') onePage();
  any(); mine();
}

function any() {
  const i = $('anyp'); if (!i) return;
  const p = Math.round(+i.value), o = $('anyo');
  if (!i.value) { o.textContent = ''; return; }
  if (!(p >= 1 && p <= 3000)) { o.textContent = '1쪽에서 3,000쪽 사이로 넣어 주세요.'; return; }
  const d = days(p, set);
  o.innerHTML = `<b>${d}일</b> 걸립니다. ${d <= set.loan ? '반납 전에 덮습니다.' : `${set.loan}일 안에 덮으려면 하루 ${minutesNeeded(p, set)}분입니다.`}`;
}

/* 한 쪽 재기 */
const go = $('go');
if (go) {
  const paper = $('paper'), say = $('say'); let t0 = 0, own = false;
  const state = (s) => { paper.dataset.state = s; go.textContent = s === 'run' ? '다 읽었다' : s === 'done' ? '다시 재기' : '읽기 시작'; go.classList.toggle('run', s === 'run'); };
  go.addEventListener('click', () => {
    if (paper.dataset.state !== 'run') { t0 = performance.now(); say.textContent = ''; state('run'); return; }
    const sec = (performance.now() - t0) / 1000, bad = check(sec);
    if (bad) { state('wait'); say.textContent = bad; return; }
    state('done'); set.sec = Math.round(sec); measured = true; save('pace', set); save('measured', true);
    say.textContent = `한 쪽에 ${set.sec}초 걸렸습니다. 책장의 날수를 고쳐 썼습니다.`;
    paint();
    ($('row') || $('sum')).scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
  });
  $('own').addEventListener('click', () => {
    own = !own; state('wait'); say.textContent = '';
    paper.querySelector('.txt').hidden = own; paper.querySelector('.own').hidden = !own; $('src').hidden = own;
    $('own').textContent = own ? '여기 있는 글로 재기' : '손에 든 책으로 재기';
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && paper.dataset.state === 'run' && !own) { state('wait'); say.textContent = '화면을 벗어나서 재기를 멈췄습니다. 다시 눌러 주세요.'; }
  });
  if (measured) say.textContent = `지난번에 잰 속도는 한 쪽에 ${set.sec}초입니다.`;
}
for (const k of ['sec', 'min', 'loan']) {
  $(k)?.addEventListener('input', () => { if (!$(k).value || !$(k).checkValidity()) return; set = tidy({ ...set, [k]: $(k).value }); save('pace', set); paint(); });
  $(k)?.addEventListener('change', () => { set = tidy({ ...set, [k]: $(k).value }); $(k).value = set[k]; save('pace', set); paint(); });
}
$('anyp')?.addEventListener('input', any);

/* 책 한 권 */
function plan(b) {
  const d = days(b.pages, set), due = add(now(), set.loan), ok = d <= set.loan, held = loans.find((l) => l.id === b.id);
  return { d, due, ok, held, html: `<p class="ans">${ok
    ? `<b>${d}일</b>이면 덮습니다. ${set.loan - d ? `반납일까지 ${set.loan - d}일이 남습니다.` : '반납하는 날 딱 맞게 끝납니다.'}`
    : `<b>${d}일</b> 걸립니다. ${set.loan}일 안에 덮으려면 하루 ${set.min}분을 <b>${minutesNeeded(b.pages, set)}분</b>으로 늘려야 합니다.`}</p>
<p class="cut">오늘 빌리면 ${nice(due)}까지 하루 <b>${perDay(b.pages, set.loan)}쪽</b>. 다 읽는 데 모두 ${hoursText(total(b.pages, set.sec))}입니다.</p>
<div class="acts">${held ? '<p>이미 빌린 책입니다. 첫 화면 위쪽에 오늘 읽을 자리가 있습니다.</p>' : '<button type="button" class="go" data-do="borrow">오늘 빌렸다</button>'}<button type="button" class="lnk" data-do="ics">달력에 넣기</button><button type="button" class="lnk" data-do="copy">문장 복사</button></div><p class="say" data-say role="status"></p>` };
}
function act(root, b) {
  root.querySelectorAll('[data-do]').forEach((el) => el.addEventListener('click', async () => {
    const say = root.querySelector('[data-say]'), p = plan(b);
    if (el.dataset.do === 'borrow') {
      loans.push({ id: b.id, title: b.title, pages: b.pages, start: now(), due: p.due, read: 0 }); save('loans', loans); mine();
      say.textContent = `${nice(p.due)}까지. 내일 다시 오면 읽을 쪽을 알려 드립니다.`; el.remove();
    } else if (el.dataset.do === 'ics') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([calendar({ title: b.title, pages: b.pages, start: now(), due: p.due, slug: b.id }, new Date().toISOString().replace(/[-:]|\.\d+/g, ''))], { type: 'text/calendar' }));
      a.download = `${b.title.replace(/[\\/:*?"<>|]/g, '')} 읽기.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      say.textContent = '달력 파일을 내려받았습니다. 열면 날마다 읽을 쪽과 반납일이 들어갑니다.';
    } else {
      const t = `${b.title} ${b.pages}쪽, 나는 하루 ${set.min}분씩 ${p.d}일. ${new URL(`${data.up}book/${b.id}/`, location.href)}`;
      try { await navigator.clipboard.writeText(t); say.textContent = '복사했습니다.'; } catch { say.textContent = t; }
    }
  }));
}
function onePage() {
  const b = data.books[0], box = $('book'); if (!box) return;
  box.querySelectorAll('.ans,.cut,.acts,.say,.set').forEach((e) => e.remove());
  box.insertAdjacentHTML('beforeend', `<p class="set">한 쪽에 ${set.sec}초, 하루에 ${set.min}분, ${set.loan}일 동안 빌린다. <a href="${data.up || './'}">고치기</a></p>${plan(b).html}`);
  act(box, b);
}
const dlg = $('dlg');
$('row')?.addEventListener('click', (e) => {
  const li = e.target.closest('.b'); if (!li || e.metaKey || e.ctrlKey || e.shiftKey || !dlg.showModal) return;
  e.preventDefault();
  const b = data.books.find((x) => x.id === li.dataset.id);
  dlg.innerHTML = `<button class="x" type="button" aria-label="닫기">닫기</button><h2 id="dt">${esc(b.title)}</h2>
<p class="by">${esc(b.author)}, ${esc(b.publisher)} ${b.year}, <a href="${esc(b.nl)}" target="_blank" rel="noopener">${b.pages}쪽</a></p>${plan(b).html}
<div class="why">${b.line ? `<q>${esc(b.line)}</q><cite>${esc(b.by)}</cite>` : ''}<p>AI 답 ${data.answers}개 가운데 <a href="${esc(b.gr)}" target="_blank" rel="noopener">${b.n}개가 권했습니다</a>. GenRank ${+data.week.slice(5, 7)}월 ${+data.week.slice(8, 10)}일 주. <a href="${data.up}book/${b.id}/">이 책 주소</a></p></div>`;
  dlg.querySelector('.x').onclick = () => dlg.close();
  act(dlg, b); dlg.showModal();
});
dlg?.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

/* 빌린 책: 다시 온 날의 첫 줄 */
function mine() {
  const box = $('mine'); if (!box) return;
  box.hidden = !loans.length;
  if (box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  box.innerHTML = loans.map((l, i) => {
    const t = today(l, now());
    const line = t.rest === 0 ? '다 읽었습니다. 이제 돌려주면 됩니다.'
      : t.late ? `반납일이 ${-gap(now(), l.due)}일 지났습니다. ${t.rest}쪽 남았습니다.`
        : t.left === 0 ? `오늘이 반납일입니다. ${t.rest}쪽 남았습니다.`
          : `빌린 지 ${t.nth}일째. 오늘은 <b>${t.upto}쪽</b>까지, 약 ${hoursText(t.share * set.sec)}.`;
    return `<div class="loan"><p><strong>${esc(l.title)}</strong> ${line}</p><form data-i="${i}"><label>지금 <input type="number" inputmode="numeric" min="0" max="${l.pages}" value="${l.read || ''}" placeholder="0">쪽</label><button type="submit" class="lnk">적기</button><button type="button" class="lnk" data-back>반납했다</button></form></div>`;
  }).join('');
}
$('mine')?.addEventListener('submit', (e) => {
  e.preventDefault(); const l = loans[+e.target.dataset.i], v = e.target.querySelector('input');
  l.read = Math.min(l.pages, Math.max(0, Math.round(+v.value) || 0)); save('loans', loans); v.blur(); mine();
});
$('mine')?.addEventListener('click', (e) => { if (!('back' in e.target.dataset)) return; loans.splice(+e.target.closest('form').dataset.i, 1); save('loans', loans); paint(); });

/* 오래된 책장: 새 주가 두 번 지나도록 그대로면 알린다 */
if ($('old') && data.week && gap(data.week, now()) >= 16) {
  $('old').hidden = false;
  $('old').textContent = `이 책장은 ${+data.week.slice(5, 7)}월 ${+data.week.slice(8, 10)}일 주 측정입니다. 그 뒤의 새 주는 아직 받아 오지 못했습니다.`;
}

paint(true);
