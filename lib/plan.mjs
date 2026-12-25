// 읽는 속도에서 날짜까지. 브라우저와 시험이 같은 파일을 쓴다.
export const DEFAULT = { sec: 60, min: 20, loan: 14 };
export const FAST = 12;      // 한 쪽을 12초 안에 넘겼으면 읽은 것으로 보지 않는다
export const SLOW = 600;

export const hoursText = (sec) => {
  const m = Math.max(1, Math.round(sec / 60)), h = Math.floor(m / 60);
  return h ? (m % 60 ? `${h}시간 ${m % 60}분` : `${h}시간`) : `${m}분`;
};
export const total = (pages, sec) => pages * sec;
export const days = (pages, { sec, min }) => Math.max(1, Math.ceil(total(pages, sec) / 60 / min - 1e-9));
export const fits = (pages, s) => days(pages, s) <= s.loan;
export const perDay = (pages, loan) => Math.ceil(pages / loan);
export const minutesNeeded = (pages, s) => Math.ceil(total(pages, s.sec) / 60 / s.loan);
export function check(sec) {
  if (!(sec > 0)) return '시간을 재지 못했습니다. 다시 눌러 주세요.';
  if (sec < FAST) return `${Math.round(sec)}초 만에 넘겼습니다. 끝까지 읽고 다시 재 주세요.`;
  if (sec > SLOW) return '10분이 넘었습니다. 자리를 비웠다면 다시 재 주세요.';
  return '';
}

// 날짜는 'YYYY-MM-DD' 글자로만 다룬다. 시간대가 끼어들 자리를 없앤다.
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const add = (day, n) => { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
export const nice = (day) => { const d = new Date(day + 'T00:00Z'); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${'일월화수목금토'[d.getUTCDay()]})`; };

// 빌린 책의 오늘 자리. 어제까지 읽은 쪽에서 남은 날로 다시 나눈다.
export function today(loan, now) {
  const left = Math.max(0, gap(now, loan.due)), rest = Math.max(0, loan.pages - loan.read);
  const share = left ? Math.ceil(rest / left) : rest;
  return { nth: gap(loan.start, now) + 1, left, rest, share, upto: Math.min(loan.pages, loan.read + share), late: gap(now, loan.due) < 0 };
}

const esc = (s) => String(s).replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
const fold = (line) => {                       // 달력 규격: 한 줄 75바이트
  const out = []; let cur = '', n = 0;
  for (const ch of line) { const b = new TextEncoder().encode(ch).length; if (n + b > 73) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += b; }
  return [...out, cur].join('\r\n');
};
export function calendar({ title, pages, start, due, slug }, stamp) {
  const n = Math.max(1, gap(start, due)), each = Math.ceil(pages / n), ev = [];
  const push = (uid, day, sum, desc) => ev.push('BEGIN:VEVENT', `UID:${uid}@return-by`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${day.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${add(day, 1).replace(/-/g, '')}`, `SUMMARY:${esc(sum)}`, `DESCRIPTION:${esc(desc)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
  for (let i = 0; i < n; i++) {
    const a = i * each + 1, b = Math.min(pages, (i + 1) * each);
    if (a > pages) break;
    push(`${slug}-${start}-${i}`, add(start, i), `${title} ${b}쪽까지`, `${a}쪽부터 ${b}쪽까지`);
  }
  push(`${slug}-${start}-due`, due, `반납: ${title}`, '도서관 반납일');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//return-by//KO', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
