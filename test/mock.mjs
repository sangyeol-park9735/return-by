// 시험용으로만 쓰는 흉내 응답. API v2 문서의 모양을 따르고, 답 글은 시험을 위해 지은 것이라 배포 자료로 쓰지 않는다.
import { createServer } from 'node:http';
import { SHELVES } from '../lib/shelves.mjs';
const NAMES = {
  'books-best-general-2': ['불편한 편의점', '달러구트 꿈 백화점', '아몬드', '나미야 잡화점의 기적', '프로젝트 헤일메리', '어린 왕자', '일의 기쁨과 슬픔', '지구에서 한아뿐', '완득이', '백 명 버튼', '보통의 존재', '자몽살구클럽', '죽이고 싶은 아이', '나는 나로 살기로 했다'],
  'books-best-general': ['혼모노', '소년이 온다', '세이노의 가르침', '급류', '모순', '트렌드 코리아 2027', '안녕이라 그랬어', '작별하지 않는다'],
  'books-fiction-best-general': ['채식주의자', '82년생 김지영', '바깥은 여름', '쇼코의 미소', '난장이가 쏘아올린 작은 공', '광장', '무진기행', '아버지의 해방일지'],
  'books-fiction-best-general-4': ['용의자 X의 헌신', '상실의 시대', '편의점 인간', '설국', '키친', '고백'],
  'books-scifi-best-general': ['우리가 빛의 속도로 갈 수 없다면', '천 개의 파랑', '지구 끝의 온실', '저주토끼', '타워', '7인의 집행관'],
  'books-nonfiction-best-general-4': ['언어의 온도', '여행의 이유', '아무튼, 술', '죽고 싶지만 떡볶이는 먹고 싶어', '무소유'],
  'books-nonfiction-best-general-5': ['미움받을 용기', '설득의 심리학', '생각에 관한 생각', '당신이 옳다', '죽음의 수용소에서'],
  'books-fiction-best-general-3': ['노인과 바다', '이방인', '눈먼 자들의 도시', '나를 보내지 마', '단순한 열정', '작별하지 않는다'],
};
export const models = [1, 2, 3, 4].map((n) => ({ model_id: `m${n}`, name: `시험 모델 ${n}`, provider: 'test', weight: 1, web_search: n % 2 === 0, collection: 'api' }));
export function results(slugs, week = '2026-12-20') {
  return slugs.map((slug) => {
    const names = NAMES[slug] || [];
    return {
      question: { id: slug, slug, text: slug === 'books-best-general-2' ? '책 잘 안 읽는 사람도 술술 읽히는 재밌는 책 추천해줘' : `시험 질문 ${SHELVES.find((s) => s.slug === slug)?.tab}`, status: 'active', categories: ['content-books'] },
      week_start: week, models, entities: [],
      responses: Array.from({ length: 12 }, (_, i) => {
        const mine = names.filter((_, k) => (i * 5 + k * 3) % 11 < 9 - k * 0.55);
        return i === 11 ? { model_id: 'm4', measured_at: week, week_start: week, route: 'x', response_text: '', entities: [], citations: [], status: 'failed' }
          : { model_id: `m${i % 4 + 1}`, measured_at: week, week_start: week, route: 'x', status: 'ok', citations: [], response_text: mine.map((n, k) => `${k + 1}. **${n}**: 시험용 문장입니다. ${i === 3 && k === 0 ? '260쪽이라 가볍습니다.' : '문장이 짧습니다.'}`).join('\n'), entities: mine.map((n, k) => ({ id: `e-${n}`, slug: `e-${encodeURIComponent(n)}`, name: n, rank: k + 1 })) };
      }),
    };
  });
}
export function serve(plan = []) {             // plan: 앞에서부터 돌려줄 상태 코드. 다 쓰면 200
  const log = [];
  const s = createServer((q, r) => {
    const u = new URL(q.url, 'http://x'); log.push({ path: u.pathname, slugs: u.searchParams.get('slugs'), lang: u.searchParams.get('language'), auth: q.headers.authorization });
    const st = plan.shift() || 200, body = st === 200 ? { meta: {}, results: results((u.searchParams.get('slugs') || '').split(',')), missing: [], unchanged: [] } : { code: st === 429 && plan.quota ? 'QUOTA_EXCEEDED' : 'X' };
    r.writeHead(st, { 'content-type': 'application/json', ...(st === 429 ? { 'retry-after': '1' } : {}) }).end(JSON.stringify(body));
  });
  return new Promise((ok) => s.listen(0, () => ok({ base: `http://localhost:${s.address().port}`, log, close: () => s.close() })));
}
