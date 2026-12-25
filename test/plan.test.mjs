import test from 'node:test';
import assert from 'node:assert/strict';
import { days, fits, perDay, minutesNeeded, check, add, gap, nice, today, calendar, hoursText } from '../lib/plan.mjs';
const S = { sec: 60, min: 20, loan: 14 };
test('날수: 하루에 끝낼 수 있는 쪽을 넘기면 하루가 더 든다', () => {
  assert.equal(days(267, S), 14); assert.equal(days(280, S), 14); assert.equal(days(281, S), 15); assert.equal(days(1, S), 1);
  assert.equal(fits(280, S), true); assert.equal(fits(281, S), false);
});
test('빨리 읽으면 날수가 줄고 늦게 읽으면 는다', () => { assert.ok(days(300, { ...S, sec: 30 }) < days(300, S)); assert.ok(days(300, { ...S, sec: 90 }) > days(300, S)); });
test('늘려야 하는 분으로 다시 셈하면 기한 안에 든다', () => { for (const p of [67, 298, 455, 691, 735]) for (const sec of [31, 60, 97]) { const m = minutesNeeded(p, { ...S, sec }); assert.ok(days(p, { ...S, sec, min: m }) <= 14, `${p} ${sec} ${m}`); } });
test('너무 빠르거나 너무 느린 재기는 받지 않는다', () => { assert.match(check(3), /3초/); assert.match(check(700), /10분/); assert.equal(check(45), ''); assert.ok(check(NaN)); });
test('날짜: 해와 달을 넘긴다', () => { assert.equal(add('2026-12-25', 14), '2027-01-08'); assert.equal(add('2028-02-28', 1), '2028-02-29'); assert.equal(gap('2026-12-25', '2027-01-08'), 14); assert.equal(nice('2027-01-08'), '1월 8일(금)'); });
test('다시 온 날: 밀린 쪽을 남은 날로 나눈다', () => {
  const l = { start: '2026-12-25', due: '2027-01-08', pages: 263, read: 0 };
  assert.deepEqual([today(l, '2026-12-25').upto, perDay(263, 14)], [19, 19]);
  const t = today({ ...l, read: 40 }, '2026-12-29'); assert.equal(t.nth, 5); assert.equal(t.left, 10); assert.equal(t.upto, 63);
  assert.equal(today({ ...l, read: 200 }, '2027-01-08').share, 63); assert.equal(today(l, '2027-01-10').late, true); assert.equal(today({ ...l, read: 263 }, '2027-01-02').rest, 0);
});
test('달력: 마지막 줄이 책 끝 쪽이고 반납일이 들어가며 한 줄이 75바이트를 넘지 않는다', () => {
  const c = calendar({ title: '오늘 밤, 세계에서 이 사랑이 사라진다 해도', pages: 375, start: '2026-12-25', due: '2027-01-08', slug: 'x' }, '20261225T000000Z');
  assert.ok(c.split('\r\n').every((l) => Buffer.byteLength(l) <= 75)); const flat = c.replace(/\r\n /g, '');
  assert.match(flat, /375쪽까지/); assert.match(flat, /DTSTART;VALUE=DATE:20270108/); assert.match(flat, /밤\\, 세계/); assert.equal(flat.match(/BEGIN:VEVENT/g).length, 15);
});
test('시간 글', () => { assert.equal(hoursText(267 * 60), '4시간 27분'); assert.equal(hoursText(3600), '1시간'); assert.equal(hoursText(50), '1분'); });
