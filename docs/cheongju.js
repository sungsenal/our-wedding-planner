export const checkedOn = '2026-12-09';
export const priceBoard = 'https://www.price.go.kr/tprice/portal/board/boardInfoMgr.do?boardTypeCode=0090000149';
export const comparisonArticle = 'https://wedding-note.tistory.com/entry/cheongju-wedding-hall-cost-2026-11';
export const meridaReview = 'https://oh-wedding.com/review/wedding-청주-메리다-셀레스티아홀-웨딩홀-계약-후기-27년-8월-예식-379538-20261026';

// Each row preserves one named hall and its own source conditions.
export const cheongjuVenues = [
  {
    id: 'amourart', name: '아모르아트', hall: '아트홀', district: '흥덕구',
    basis: '제휴 플랫폼 표기', sourceName: '다이렉트결혼준비', url: 'https://www.directwedding.co.kr/weddinghall/hall0456',
    meal: [55000, 55000], rental: [4300000, 4300000], guarantee: 250, decor: 0,
    terms: '생화는 대관료에, 음주류는 식대에 포함.',
    extra: {
      text: '별도 업체 공개 자료(2026.05.21)는 식대 64,000원, 대관료 5,400,000원입니다. 해당 자료의 보증인원은 확인되지 않아 계산에는 제휴 플랫폼의 세 조건을 함께 썼습니다.',
      label: '참가격 자료 정리', url: 'https://wedfairday.com/wedding-hall/hall/38463/',
    },
  },
  {
    id: 'merida', name: '메리다웨딩컨벤션', hall: '이베리스홀', district: '청원구',
    basis: '업체 공개 자료', date: '2026-04-17', sourceName: '웨딩페어데이의 참가격 자료 정리', url: 'https://wedfairday.com/wedding-hall/hall/38439/',
    meal: [64000, 64000], rental: [4400000, 4400000], guarantee: 150, decor: 0,
    terms: '이베리스홀 표기 보증 150~200명 중 150명 적용. Basic에 대관·장식·헤어/메이크업 포함.',
    extra: {
      text: '2026년 10월 계약 후기에서는 다른 홀인 셀레스티아홀의 2027년 8월 토요일 15시 예식 식대를 4만원 초반대로 소개합니다. 정확한 대관료·보증인원과 함께 확인되지 않은 값은 계산에 섞지 않았습니다.',
      label: '계약 후기 요약 및 원문 링크', url: meridaReview,
    },
  },
  {
    id: 'deobin', name: '더빈컨벤션', hall: '파티오하우스', district: '흥덕구',
    basis: '업체 공개 자료', date: '2026-05-09', sourceName: '웨딩노트의 참가격 가격표', url: 'https://www.weddingnote.co.kr/halls/chungbuk/deobin-weddingconvention',
    meal: [50000, 59000], rental: [3500000, 3500000], guarantee: 150, decor: null,
    terms: '음주류와 원판촬영 포함. 장식비 미공개. 보증인원보다 20% 넘게 추가되면 초과분 정상가 조건이 있어, 실제 초과 식대는 별도 확인.',
  },
  {
    id: 'tree', name: '트리웨딩', hall: '단독홀', district: '청원구',
    basis: '가격 확인 필요', sourceName: '트리웨딩 공식 홈페이지', url: 'https://xn--o01bo9fo4ntpl.kr/',
    terms: '공개 자료에서 이 업체의 식대·대관료·보증인원을 함께 확인하지 못했습니다. 방문일과 예식 시간대를 기준으로 상담 견적을 받아 보세요.',
    extra: {
      text: '티스토리의 하객 방문기는 연회장과 주차 동선을 살펴볼 때 참고할 수 있습니다.',
      label: '티스토리 하객 후기', url: 'https://tudolls.tistory.com/entry/청주-트리웨딩-하객-후기-뷔페-퀄리티와-홀-분위기-솔직-요약',
    },
  },
  {
    id: 'arte', name: '아르떼웨딩', hall: 'A·B홀', district: '청원구',
    basis: '업체 공개 자료', date: '2026-09-23', sourceName: '웨딩페어데이의 참가격 자료 정리', url: 'https://wedfairday.com/wedding-hall/hall/38461/',
    meal: [60000, 64000], rental: [7000000, 7700000], guarantee: 200, decor: 0,
    terms: '기본 장식비 포함. 공개 자료 VAT 포함. 본식 사회자와 폐백 등 선택품목은 별도.',
  },
  {
    id: 'sgarden', name: '에스가든웨딩', hall: '르씨엘홀', district: '서원구',
    basis: '업체 공개 자료', date: '2026-05-29', sourceName: '웨딩페어데이의 참가격 자료 정리', url: 'https://wedfairday.com/wedding-hall/hall/38467/',
    meal: [60000, 65000], rental: [5500000, 5800000], guarantee: 250, decor: 2000000,
    terms: '대관료와 별도인 기본 장식비 200만원을 합계에 반영. 공개 자료 VAT 포함.',
  },
];

export function estimateVenue(venue, guests) {
  if (!venue.meal || !Number.isInteger(guests) || guests < 1 || guests > 999) return null;
  const billable = Math.max(guests, venue.guarantee);
  const base = venue.rental.map((rental, index) => rental + venue.meal[index] * billable);
  const extras = venue.decor ?? 0;
  return { billable, base, extras, total: base.map(amount => amount + extras) };
}
