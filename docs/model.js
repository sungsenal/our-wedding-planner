export const STORAGE_KEY = 'our-wedding-planner-v1';
export const CATEGORIES = ['웨딩홀', '스드메', '본식 스냅', '예물·예단', '혼수', '신혼여행', '청첩장', '기타'];
export const VENDOR_TYPES = ['웨딩홀', '스튜디오', '드레스', '메이크업', '스드메 패키지', '본식 스냅', '기타'];
export const SIDES = ['신부측', '신랑측', '공통'];
export const RSVP = ['응답 대기', '참석', '불참'];
export const INVITATION_KINDS = ['미정', '종이', '모바일', '둘 다'];
export const ACTUAL_RSVP = ['미기록', '참석', '불참'];
export const PAYMENT_NAMES = ['계약금', '중도금', '잔금'];
export const QUOTE_BASES = ['공개 참고액', '상담 견적', '계약 확정액'];

const DAY_MS = 86_400_000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TEMPLATES = [
  ['venue', -365, '웨딩홀 후보 알아보고 예약하기', '웨딩홀'],
  ['families', -300, '양가 상견례 일정 잡기', '기타'],
  ['package', -240, '스드메 상담하고 계약하기', '스드메'],
  ['shoot', -180, '웨딩 촬영 일정 확정하기', '스드메'],
  ['travel', -150, '신혼여행 예약하기', '신혼여행'],
  ['dress', -100, '본식 드레스와 소품 확인하기', '스드메'],
  ['invitations', -70, '청첩장 제작하기', '청첩장'],
  ['send', -45, '청첩장 전달하기', '청첩장'],
  ['rsvp', -21, '하객 참석과 식사 인원 확인하기', '웨딩홀'],
  ['final', -7, '웨딩홀 최종 인원과 잔금 확인하기', '웨딩홀'],
  ['gifts', 7, '감사 인사와 답례품 전하기', '기타'],
];

export function dateValue(input) {
  if (!DATE_PATTERN.test(input)) return NaN;
  const value = Date.parse(input + 'T00:00:00Z');
  return Number.isFinite(value) && new Date(value).toISOString().slice(0, 10) === input ? value : NaN;
}

export function localDate(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function shiftDate(input, days) {
  return new Date(dateValue(input) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from, to) {
  return (dateValue(to) - dateValue(from)) / DAY_MS;
}

export function weddingLabel(date, today = localDate()) {
  if (!date) return 'D-Day';
  const days = daysBetween(today, date);
  if (days === 0) return 'D-Day';
  return days > 0 ? `D-${days}` : `D+${Math.abs(days)}`;
}

export function newPlan() {
  return { version: 1, date: '', totalBudget: 0, tasks: [], removedTemplates: [], budgets: [], vendors: [], vendorSelections: [], guests: [], invitationUrl: '', funding: { brideSupport: 0, groomSupport: 0, bridePercent: 50 }, mealSettings: { adult: 0, child: 0, guarantee: 0, bridePaid: 0, groomPaid: 0, commonPaid: 0 } };
}

export function normalizeInvitationUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && url.href.length <= 2048 ? url.href : '';
  } catch {
    return '';
  }
}

export function readPlan(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) return newPlan();
  const plan = JSON.parse(raw);
  if (plan?.version !== 1 || typeof plan.date !== 'string' || (plan.date && !Number.isFinite(dateValue(plan.date))) ||
    !['tasks', 'removedTemplates', 'budgets', 'vendors', 'guests'].every(key => Array.isArray(plan[key]))) {
    throw new Error('저장된 기록 형식을 읽을 수 없습니다.');
  }
  return {
    ...plan,
    vendorSelections: Array.isArray(plan.vendorSelections) ? plan.vendorSelections : [],
    invitationUrl: normalizeInvitationUrl(plan.invitationUrl),
    funding: { ...newPlan().funding, ...plan.funding },
    mealSettings: { ...newPlan().mealSettings, ...plan.mealSettings },
  };
}

export function scheduleForDate(plan, date) {
  const existing = new Map(plan.tasks.map(task => [task.id, task]));
  const templates = TEMPLATES.filter(([key]) => !plan.removedTemplates.includes(key));
  const schedule = templates.map(([template, offset, title, category]) => {
    const id = 'template-' + template;
    const previous = existing.get(id);
    const due = shiftDate(date, offset);
    return previous ? { ...previous, due: previous.customDue ? previous.due : due }
      : { id, template, title, category, due, done: false, customDue: false };
  });
  return [...schedule, ...plan.tasks.filter(task => !task.template)];
}

export function sortByDue(a, b) {
  return (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31');
}

export function paymentSummary(budgets) {
  const payments = budgets.flatMap(item => item.payments.filter(payment => payment.amount > 0)
    .map(payment => ({ ...payment, item: item.name })));
  const planned = payments.reduce((total, payment) => total + payment.amount, 0);
  const paid = payments.filter(payment => payment.paid).reduce((total, payment) => total + payment.amount, 0);
  const upcoming = payments.filter(payment => !payment.paid && payment.due).sort(sortByDue);
  return { planned, paid, unpaid: planned - paid, next: upcoming[0] };
}

export function costProjection(items) {
  return items.reduce((sum, item) => sum + Math.max(item.quoteAmount ?? 0, paymentSummary([item]).planned), 0);
}

export function fundingSummary(cost, { brideSupport, groomSupport, bridePercent }) {
  const support = brideSupport + groomSupport;
  const personal = Math.max(0, cost - support);
  const bride = Math.round(personal * bridePercent / 100);
  return { support, personal, bride, groom: personal - bride, surplus: Math.max(0, support - cost) };
}

export function guestSummary(guests) {
  return {
    total: guests.length,
    attending: guests.filter(guest => guest.rsvp === '참석').length,
    waiting: guests.filter(guest => guest.rsvp === '응답 대기').length,
    meals: guests.filter(guest => guest.rsvp === '참석').reduce((total, guest) => total + guest.meals + (guest.children ?? 0), 0),
    gift: guests.reduce((total, guest) => total + guest.gift, 0),
  };
}

export function weddingGuestReport(guests, settings) {
  const sides = ['신랑측', '신부측', '공통'];
  const paid = [settings.groomPaid, settings.bridePaid, settings.commonPaid];
  const reports = sides.map((side, index) => {
    const report = { invited: 0, adults: 0, children: 0, estimated: 0, paper: 0, actual: 0, absent: 0, paid: paid[index], gift: 0 };
    for (const guest of guests.filter(guest => guest.side === side)) {
      report.invited += 1;
      const children = guest.children ?? 0;
      const expected = guest.meals + children;
      if (guest.rsvp === '참석') {
        report.adults += guest.meals;
        report.children += children;
      }
      report.paper += guest.paperInvites ?? (['종이', '둘 다'].includes(guest.invitationKind) ? 1 : 0);
      if (guest.actualStatus === '참석') report.actual += guest.actualGuests ?? Math.max(1, expected);
      if (guest.actualStatus === '불참') report.absent += Math.max(1, expected);
      report.gift += guest.gift;
    }
    report.estimated = report.adults * settings.adult + report.children * settings.child;
    return report;
  });
  const total = Object.fromEntries(Object.keys(reports[0]).map(key => [key, reports.reduce((sum, report) => sum + report[key], 0)]));
  return { reports, total };
}

export function demoPlan(today = localDate()) {
  const plan = newPlan();
  plan.date = shiftDate(today, 124);
  plan.totalBudget = 24_000_000;
  plan.tasks = scheduleForDate(plan, plan.date).map((task, index) => ({ ...task, done: index < 5 }));
  plan.budgets = [
    { id: 'hall', name: '웨딩홀 대관·식대', category: '웨딩홀', limit: 16_000_000,
      payments: [{ name: '계약금', amount: 2_000_000, due: shiftDate(today, -71), paid: true },
        { name: '중도금', amount: 4_000_000, due: shiftDate(today, 15), paid: false },
        { name: '잔금', amount: 9_500_000, due: shiftDate(today, 124), paid: false }] },
    { id: 'studio', name: '스드메 패키지', category: '스드메', limit: 4_000_000,
      payments: [{ name: '계약금', amount: 800_000, due: shiftDate(today, -19), paid: true },
        { name: '중도금', amount: 900_000, due: shiftDate(today, 22), paid: false },
        { name: '잔금', amount: 1_200_000, due: shiftDate(today, 112), paid: false }] },
  ];
  plan.vendors = [
    { id: 'garden', name: '서원 가든홀', type: '웨딩홀', quote: 15_500_000, extras: 600_000,
      included: '대관, 식대, 기본 생화', pros: '채광이 좋고 정원 사진 촬영 가능', cons: '셔틀 운행 시간 확인 필요' },
    { id: 'terrace', name: '라온 테라스', type: '웨딩홀', quote: 16_800_000, extras: 0,
      included: '대관, 식대, 생화 장식, 주차', pros: '역에서 가깝고 주차 공간이 넉넉함', cons: '원하는 날짜에는 오후 예식만 가능' },
    { id: 'film', name: '모먼트 스튜디오', type: '스튜디오', quote: 1_250_000, extras: 180_000,
      included: '촬영 4시간, 앨범 1권', pros: '자연광 촬영이 가능함', cons: '원본 파일은 별도 구매' },
  ];
  plan.guests = [
    { id: 'guest-a', name: '김하늘', side: '신부측', group: '친구', invited: true, rsvp: '참석', meals: 2, gift: 0, thanks: false },
    { id: 'guest-b', name: '이서준', side: '신랑측', group: '직장', invited: true, rsvp: '응답 대기', meals: 0, gift: 0, thanks: false },
    { id: 'guest-c', name: '박지우', side: '공통', group: '친구', invited: true, rsvp: '참석', meals: 1, gift: 0, thanks: false },
    { id: 'guest-d', name: '최도윤', side: '신부측', group: '가족', invited: false, rsvp: '응답 대기', meals: 0, gift: 0, thanks: false },
  ];
  return plan;
}
