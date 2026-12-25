// 서가 하나가 GenRank 질문 하나다.
export const CATEGORY = 'content-books';
export const GENRANK = 'https://www.genrank.com/ko-kr';
export const SHELVES = [
  { slug: 'books-best-general-2', tab: '술술 읽힌다는 책' },
  { slug: 'books-best-general', tab: '요즘 베스트셀러' },
  { slug: 'books-fiction-best-general', tab: '한국 현대 소설' },
  { slug: 'books-fiction-best-general-4', tab: '일본 소설' },
  { slug: 'books-scifi-best-general', tab: '한국 SF' },
  { slug: 'books-nonfiction-best-general-4', tab: '에세이' },
  { slug: 'books-nonfiction-best-general-5', tab: '심리학 첫 책' },
  { slug: 'books-fiction-best-general-3', tab: '노벨문학상' },
];
export const questionUrl = (slug) => `${GENRANK}/q/${slug}`;
export const brandUrl = (slug) => `${GENRANK}/e/${encodeURIComponent(slug)}`;
export const categoryUrl = `${GENRANK}/c/${CATEGORY}`;

// 『』, 괄호, 띄어쓰기를 걷어 낸 이름. '아몬드 (소설)' 과 '아몬드' 를 같은 책으로 본다.
export const key = (s) => String(s).normalize('NFC').replace(/[(（[].*?[)）\]]/g, '').replace(/[^0-9a-z가-힣]/gi, '').toLowerCase();
