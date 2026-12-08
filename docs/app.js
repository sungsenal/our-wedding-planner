import {
  STORAGE_KEY, CATEGORIES, VENDOR_TYPES, SIDES, RSVP, PAYMENT_NAMES, newPlan, readPlan,
  dateValue, localDate, weddingLabel, scheduleForDate, sortByDue, paymentSummary, guestSummary, demoPlan,
} from './model.js';

const routes = { home: '홈', schedule: '일정', budget: '예산', vendors: '업체 비교', guests: '하객' };
const main = document.querySelector('#main');
const dialog = document.querySelector('#editor');
const form = document.querySelector('#editor-form');
const notice = document.querySelector('#notice');
const won = new Intl.NumberFormat('ko-KR');
const filters = { schedule: 'all', vendor: VENDOR_TYPES[0], guestSide: '', guestStatus: '', guestQuery: '' };
const selectedVendors = new Set();
let storageProblem = '';
let realPlan = newPlan();
try {
  realPlan = readPlan(window.localStorage);
} catch {
  storageProblem = '이 브라우저의 이전 기록을 읽을 수 없습니다. 저장에 문제가 있으면 예시 데이터로 둘러볼 수 있습니다.';
}
let plan = realPlan;
let demo = false;
let submitEditor;
let dialogTrigger;
let noticeTimer;

function safe(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function currency(amount) {
  return won.format(amount || 0) + '원';
}

function showDate(date) {
  return date ? date.replaceAll('-', '.') : '미정';
}

function getRoute() {
  const route = location.hash.slice(1);
  return Object.hasOwn(routes, route) ? route : 'home';
}

function notify(message) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.classList.add('visible');
  noticeTimer = setTimeout(() => notice.classList.remove('visible'), 3500);
}

function save(next, message) {
  if (!demo) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      realPlan = next;
      storageProblem = '';
    } catch {
      throw new Error('기록을 저장하지 못했습니다. 브라우저 저장 공간과 설정을 확인한 뒤 다시 시도해 주세요.');
    }
  }
  plan = next;
  render();
  notify(message);
}

function actionButton(label, action, id = '', className = 'button secondary', extra = '') {
  return `<button type="button" class="${className}" data-action="${action}" data-id="${safe(id)}" ${extra}>${label}</button>`;
}

function heading(label, description, action = '') {
  return `<div class="page-heading"><div><h1>${label}</h1><p>${description}</p></div>${action}</div>`;
}

function panel(title, content, link = '') {
  return `<section class="panel"><div class="panel-title"><h2>${title}</h2>${link}</div>${content}</section>`;
}

function empty(text) {
  return `<div class="empty">${text}</div>`;
}

function stateTag(value, kind = '') {
  return `<span class="tag ${kind}">${safe(value)}</span>`;
}

function sectionLink(route, text) {
  return `<a class="text-link" href="#${route}">${text}</a>`;
}

function stats(items) {
  return `<dl class="stats">${items.map(([label, value, kind = '']) => `<div><dt>${label}</dt><dd class="${kind}">${value}</dd></div>`).join('')}</dl>`;
}

function runningTasks() {
  return plan.tasks.filter(task => !task.done).sort(sortByDue);
}

function taskDate(task) {
  const late = task.due && task.due < localDate() && !task.done;
  return `<span class="${late ? 'attention' : 'muted'}">${showDate(task.due)}${late ? ' · 기한 지남' : ''}</span>`;
}

function home() {
  const payment = paymentSummary(plan.budgets);
  const guests = guestSummary(plan.guests);
  const upcoming = runningTasks().slice(0, 3);
  const completed = plan.tasks.length - runningTasks().length;
  const progress = plan.tasks.length ? Math.round(100 * completed / plan.tasks.length) : 0;
  const tasks = upcoming.map(task => `<li><div><strong>${safe(task.title)}</strong>${taskDate(task)}</div>${stateTag(task.category)}</li>`).join('');
  const paymentBody = payment.next
    ? `<p class="metric">${currency(payment.next.amount)}</p><p>${safe(payment.next.item)} · ${safe(payment.next.name)}</p><p class="muted">${showDate(payment.next.due)} 납부 예정</p>`
    : empty('예산에 납부 금액과 날짜를 입력하면 여기에서 확인할 수 있어요.');
  return `
    ${heading('우리 결혼 준비', '예식일까지 챙길 일과 비용을 한곳에서 확인하세요.')}
    <section class="hero" aria-label="예식일과 준비 현황">
      <div>
        <p class="hero-label">우리의 예식일</p>
        <p class="hero-date">${plan.date ? weddingLabel(plan.date) : 'D-Day'}</p>
        <p class="hero-copy">${plan.date ? showDate(plan.date) : '날짜를 정하면 준비 일정이 자동으로 만들어져요.'}</p>
        ${actionButton(plan.date ? '예식일 변경' : '예식일 설정', 'date', '', 'button hero-button')}
      </div>
      <div class="hero-progress">
        <div><span>준비 진행률</span><strong>${progress}%</strong></div>
        <progress value="${progress}" max="100" aria-label="준비 진행률"></progress>
        <p>${completed}개 완료 / 전체 ${plan.tasks.length}개</p>
      </div>
    </section>
    <div class="home-grid">
      ${panel('다가오는 할 일', tasks ? `<ul class="list home-list">${tasks}</ul>` : empty(plan.date ? '밀린 할 일이 없어요. 새 일정을 추가할 수 있어요.' : '예식일을 설정하거나 일정을 직접 추가해 주세요.'), sectionLink('schedule', '전체 일정'))}
      ${panel('다음 납부', paymentBody, sectionLink('budget', '예산 보기'))}
      ${panel('비교 중인 업체', `<p class="metric">${plan.vendors.length}곳</p><p class="muted">저장한 웨딩홀·스드메 견적</p>`, sectionLink('vendors', '업체 비교'))}
      ${panel('하객 응답', stats([['참석', guests.attending + '명'], ['응답 대기', guests.waiting + '명']]), sectionLink('guests', '하객 관리'))}
    </div>`;
}

function schedule() {
  const tasks = plan.tasks.filter(task => filters.schedule === 'all' || task.done === (filters.schedule === 'done')).sort(sortByDue);
  const list = tasks.map(task => `<li class="record">
    <label class="check-row"><input type="checkbox" data-action="toggle-task" data-id="${safe(task.id)}" ${task.done ? 'checked' : ''}>
      <span><strong class="${task.done ? 'done' : ''}">${safe(task.title)}</strong>${taskDate(task)}</span>
    </label>
    <div class="record-actions">${stateTag(task.category)}${actionButton('수정', 'task', task.id, 'button secondary compact', `aria-label="일정 수정: ${safe(task.title)}"`)}</div>
  </li>`).join('');
  return heading('일정', '예식일부터 역산한 할 일과 직접 추가한 준비 일정을 관리하세요.', actionButton('일정 추가', 'task', '', 'button primary')) +
    `<div class="toolbar" aria-label="일정 필터">${[['all', '전체'], ['open', '할 일'], ['done', '완료']].map(([value, label]) =>
      actionButton(label, 'task-filter', value, 'button filter', `aria-pressed="${filters.schedule === value}"`)).join('')}</div>` +
    panel('준비 체크리스트', list ? `<ul class="list">${list}</ul>` : empty(plan.tasks.length ? '이 상태에 해당하는 일정이 없어요.' : '예식일을 정하면 기본 일정이 만들어져요.')) +
    (!plan.date ? `<div class="inline-action">${actionButton('예식일 설정', 'date')}</div>` : '');
}

function budget() {
  const summary = paymentSummary(plan.budgets);
  const allocated = plan.budgets.reduce((total, item) => total + item.limit, 0);
  const over = plan.totalBudget > 0 && Math.max(allocated, summary.planned) > plan.totalBudget;
  const list = plan.budgets.map(item => {
    const line = paymentSummary([item]);
    const payments = item.payments.map(payment => `<li><span>${payment.name}</span><strong>${currency(payment.amount)}</strong><span>${showDate(payment.due)}</span>${
      payment.amount <= 0 ? stateTag('미입력') : payment.paid ? stateTag('납부 완료', 'success') : payment.due && payment.due < localDate() ? stateTag('기한 지남', 'warning') : stateTag('미납')
    }</li>`).join('');
    return `<article class="panel"><div class="panel-title"><div><h2>${safe(item.name)}</h2><p class="muted">${safe(item.category)} · 항목 예산 ${currency(item.limit)}</p></div>${actionButton('수정', 'budget', item.id, 'button secondary compact', `aria-label="예산 수정: ${safe(item.name)}"`)}</div>
      ${item.limit > 0 && line.planned > item.limit ? '<p class="attention">예정 지출이 항목 예산을 초과했어요.</p>' : ''}
      <ul class="list payment-list">${payments}</ul></article>`;
  }).join('');
  return heading('예산', '계약금부터 잔금까지, 날짜와 실제 납부 내역을 함께 보세요.', actionButton('예산 항목 추가', 'budget', '', 'button primary')) +
    panel('예산 요약', stats([['총예산', plan.totalBudget ? currency(plan.totalBudget) : '미설정'], ['항목 예산 합계', currency(allocated)],
      ['예정 지출', currency(summary.planned), over ? 'attention' : ''], ['납부액', currency(summary.paid)], ['미납액', currency(summary.unpaid)]]) +
      (over ? '<p class="attention">항목 예산 합계 또는 예정 지출이 총예산을 초과했어요.</p>' : ''), actionButton('총예산 설정', 'total', '', 'button secondary compact')) +
    `<div class="stack">${list || panel('예산 항목', empty('웨딩홀, 스드메, 신혼여행 등 첫 예산 항목을 추가해 보세요.'))}</div>`;
}

function selectOptions(choices, selected, all) {
  const options = all ? [['', all], ...choices.map(label => [label, label])] : choices.map(label => [label, label]);
  return options.map(([value, label]) => `<option value="${safe(value)}" ${selected === value ? 'selected' : ''}>${safe(label)}</option>`).join('');
}

function vendors() {
  const candidates = plan.vendors.filter(vendor => vendor.type === filters.vendor);
  const compared = candidates.filter(vendor => selectedVendors.has(vendor.id));
  const catalog = candidates.map(vendor => `<li class="record">
    <label class="check-row"><input type="checkbox" data-action="compare" data-id="${safe(vendor.id)}" ${selectedVendors.has(vendor.id) ? 'checked' : ''}
      ${compared.length >= 3 && !selectedVendors.has(vendor.id) ? 'disabled' : ''}>
      <span><strong>${safe(vendor.name)}</strong><span class="muted">예상 합계 ${currency(vendor.quote + vendor.extras)}</span></span>
    </label>${actionButton('수정', 'vendor', vendor.id, 'button secondary compact', `aria-label="업체 수정: ${safe(vendor.name)}"`)}
  </li>`).join('');
  const rows = [
    ['견적', vendor => currency(vendor.quote)], ['추가 비용', vendor => currency(vendor.extras)],
    ['예상 합계', vendor => currency(vendor.quote + vendor.extras)], ['포함 항목', vendor => vendor.included || '미입력'],
    ['장점', vendor => vendor.pros || '미입력'], ['확인할 점', vendor => vendor.cons || '미입력'],
  ];
  const table = compared.length >= 2 ? `<div class="table-wrap"><table class="comparison"><thead><tr><th scope="col">비교 항목</th>${
    compared.map(vendor => `<th scope="col">${safe(vendor.name)}</th>`).join('')}</tr></thead><tbody>${
    rows.map(([label, value]) => `<tr><th scope="row">${label}</th>${compared.map(vendor => `<td>${safe(value(vendor))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    : empty('같은 유형의 업체를 2~3곳 선택하면 견적과 상담 내용을 비교할 수 있어요.');
  return heading('업체 비교', '상담에서 받은 견적과 추가 비용을 한눈에 비교하세요.', actionButton('업체 추가', 'vendor', '', 'button primary')) +
    `<div class="toolbar"><label>업체 유형 <select id="vendor-type">${selectOptions(VENDOR_TYPES, filters.vendor)}</select></label></div>` +
    panel('업체 후보', catalog ? `<ul class="list">${catalog}</ul>` : empty('이 유형에 등록한 업체가 없어요. 첫 상담 기록을 추가해 보세요.'), stateTag(compared.length + ' / 3곳 선택')) +
    `<div class="stack">${panel('견적 비교', table)}</div>`;
}

function guestList() {
  const query = filters.guestQuery.trim().toLocaleLowerCase('ko');
  const list = plan.guests.filter(guest => (!filters.guestSide || guest.side === filters.guestSide)
    && (!filters.guestStatus || guest.rsvp === filters.guestStatus)
    && (!query || guest.name.toLocaleLowerCase('ko').includes(query))).map(guest => `<li class="record guest-record">
    <div><strong>${safe(guest.name)}</strong><span class="muted">${safe(guest.side)} · ${safe(guest.group)}</span></div>
    <div class="record-actions">${stateTag(guest.rsvp, guest.rsvp === '참석' ? 'success' : '')}<span class="muted">${guest.invited ? '청첩장 전달' : '청첩장 미전달'}</span>${
      actionButton('수정', 'guest', guest.id, 'button secondary compact', `aria-label="하객 수정: ${safe(guest.name)}"`)
    }</div>
  </li>`).join('');
  return list ? `<ul class="list">${list}</ul>` : empty(plan.guests.length ? '검색 조건에 맞는 하객이 없어요.' : '첫 하객을 추가하면 청첩장 전달과 참석 여부를 관리할 수 있어요.');
}

function guests() {
  const summary = guestSummary(plan.guests);
  return heading('하객', '청첩장 전달, 참석 응답, 식사 인원과 답례 여부를 관리하세요.', actionButton('하객 추가', 'guest', '', 'button primary')) +
    panel('하객 현황', stats([['전체', summary.total + '명'], ['참석', summary.attending + '명'], ['응답 대기', summary.waiting + '명'],
      ['식사 인원', summary.meals + '명'], ['축의금 합계', currency(summary.gift)]])) +
    `<div class="toolbar guest-toolbar">
      <label>이름 검색 <input id="guest-query" type="search" value="${safe(filters.guestQuery)}" placeholder="하객 이름" autocomplete="off"></label>
      <label>구분 <select id="guest-side">${selectOptions(SIDES, filters.guestSide, '전체')}</select></label>
      <label>참석 여부 <select id="guest-status">${selectOptions(RSVP, filters.guestStatus, '전체')}</select></label>
    </div>` + panel('하객 명단', `<div id="guest-results" aria-live="polite">${guestList()}</div>`);
}

const screens = { home, schedule, budget, vendors, guests };

function render() {
  const route = getRoute();
  document.title = route === 'home' ? '우리 결혼 준비' : `${routes[route]} · 우리 결혼 준비`;
  document.querySelector('#nav').innerHTML = Object.entries(routes).map(([key, label]) =>
    `<a href="#${key}" ${key === route ? 'aria-current="page"' : ''}>${label}</a>`).join('');
  document.querySelector('#breadcrumb').textContent = routes[route];
  const banner = document.querySelector('#demo-banner');
  banner.hidden = !demo && !storageProblem;
  banner.innerHTML = demo ? '<span><strong>예시 모드</strong> 여기에서 바꾼 값은 내 플랜에 저장되지 않아요.</span>' +
    actionButton('내 플랜으로 돌아가기', 'exit-demo', '', 'button secondary compact') : safe(storageProblem);
  document.querySelector('.side-footer button').hidden = demo;
  main.innerHTML = screens[route]();
}

function field(label, name, value = '', attrs = 'required maxlength="80"', type = 'text') {
  return `<label>${label}<input name="${name}" type="${type}" value="${safe(value)}" ${attrs}></label>`;
}

function pick(label, name, items, selected) {
  return `<label>${label}<select name="${name}">${selectOptions(items, selected)}</select></label>`;
}

function memo(label, name, value) {
  return `<label>${label}<textarea name="${name}" rows="2" maxlength="500">${safe(value ?? '')}</textarea></label>`;
}

function check(label, name, checked) {
  return `<label class="check-row"><input name="${name}" type="checkbox" ${checked ? 'checked' : ''}>${label}</label>`;
}

function money(label, name, value) {
  return field(label, name, value ?? 0, 'required min="0" max="9999999999" step="1" inputmode="numeric"', 'number');
}

function dateField(label, name, value, required = false, wedding = false) {
  return field(label, name, value ?? '', `min="${wedding ? '1902' : '1901'}-01-01" max="${wedding ? '2099' : '2100'}-12-31" ${required ? 'required' : ''}`, 'date');
}

function editor(title, body, onSubmit, remove, description = '', removeLabel = '삭제') {
  dialogTrigger = document.activeElement;
  form.innerHTML = `<div class="editor-head"><h2 id="editor-title">${title}</h2><button type="button" class="button secondary compact" data-action="close">닫기</button></div>
  ${description ? `<p class="muted">${description}</p>` : ''}<div class="fields">${body}</div><p id="form-error" role="alert" hidden></p>
  <div class="editor-actions">${remove ? actionButton(removeLabel, 'delete-record', '', 'button danger') : '<span></span>'}<button class="button primary" type="submit">저장</button></div>`;
  submitEditor = onSubmit;
  form.querySelector('[data-action="delete-record"]')?.addEventListener('click', () => {
    if (!window.confirm('이 기록을 삭제할까요?')) return;
    try {
      remove();
      dialog.close();
    } catch (error) {
      editorError(error);
    }
  });
  dialog.showModal();
  form.querySelector('input, select, textarea')?.focus();
}

function editorError(error) {
  const target = document.querySelector('#form-error');
  target.hidden = false;
  target.textContent = error.message;
}

function recordEditor(type, id) {
  const collection = { task: 'tasks', budget: 'budgets', vendor: 'vendors', guest: 'guests' }[type];
  const record = plan[collection].find(item => item.id === id);
  const remove = record ? () => {
    const next = { ...plan, [collection]: plan[collection].filter(item => item.id !== id) };
    if (record.template) next.removedTemplates = [...plan.removedTemplates, record.template];
    save(next, '기록을 삭제했어요.');
    selectedVendors.delete(id);
  } : null;
  const put = (data, nextVendorType = '') => {
    const item = { ...record, ...data, id: record?.id ?? crypto.randomUUID() };
    const next = record ? plan[collection].map(previous => previous.id === id ? item : previous) : [...plan[collection], item];
    save({ ...plan, [collection]: next }, '기록을 저장했어요.');
    if (nextVendorType && filters.vendor !== nextVendorType) {
      filters.vendor = nextVendorType;
      selectedVendors.clear();
      render();
    }
  };
  if (type === 'task') {
    editor(record ? '일정 수정' : '일정 추가', field('할 일', 'title', record?.title) +
      dateField('마감일', 'due', record?.due, true) + pick('분류', 'category', CATEGORIES, record?.category || '기타'), data => {
      const due = value(data, 'due');
      put({ title: required(data, 'title', '할 일'), due, category: value(data, 'category'),
        done: record?.done ?? false, customDue: Boolean(record?.customDue || (record?.template && due !== record.due)) });
    }, remove);
  } else if (type === 'budget') {
    const payments = PAYMENT_NAMES.map((name, index) => {
      const payment = record?.payments[index];
      return `<fieldset><legend>${name}</legend><div class="two-fields">${money('금액 (원)', 'amount' + index, payment?.amount)}${dateField('납부일', 'due' + index, payment?.due)}</div>${check('납부 완료', 'paid' + index, payment?.paid)}</fieldset>`;
    });
    editor(record ? '예산 수정' : '예산 추가', field('항목 이름', 'name', record?.name) +
      pick('분류', 'category', CATEGORIES, record?.category || CATEGORIES[0]) +
      money('항목 예산 (원)', 'limit', record?.limit) + payments.join(''), data => put({
        name: required(data, 'name', '항목 이름'), category: value(data, 'category'), limit: Number(value(data, 'limit')),
        payments: PAYMENT_NAMES.map((name, index) => ({ name, amount: Number(value(data, 'amount' + index)),
          due: value(data, 'due' + index), paid: Number(value(data, 'amount' + index)) > 0 && data.has('paid' + index) })),
      }), remove);
  } else if (type === 'vendor') {
    editor(record ? '업체 수정' : '업체 추가', field('업체 이름', 'name', record?.name) +
      pick('유형', 'type', VENDOR_TYPES, record?.type || filters.vendor) +
      `<div class="two-fields">${money('견적 (원)', 'quote', record?.quote)}${money('추가 비용 (원)', 'extras', record?.extras)}</div>` +
      memo('포함 항목', 'included', record?.included) + memo('장점', 'pros', record?.pros) + memo('확인할 점', 'cons', record?.cons),
      data => put({
        name: required(data, 'name', '업체 이름'), type: value(data, 'type'), quote: Number(value(data, 'quote')),
        extras: Number(value(data, 'extras')), included: value(data, 'included'), pros: value(data, 'pros'), cons: value(data, 'cons'),
      }, value(data, 'type')), remove);
  } else {
    editor(record ? '하객 수정' : '하객 추가', field('이름', 'name', record?.name) +
      `<div class="two-fields">${pick('구분', 'side', SIDES, record?.side || '공통')}${field('관계', 'group', record?.group, 'maxlength="40" placeholder="친구, 직장, 가족 등"')}</div>` +
      pick('참석 여부', 'rsvp', RSVP, record?.rsvp || RSVP[0]) +
      `<div class="two-fields">${field('식사 인원', 'meals', record?.meals ?? 0, 'required min="0" max="999" step="1" inputmode="numeric"', 'number')}${money('축의금 (원)', 'gift', record?.gift)}</div>` +
      check('청첩장 전달 완료', 'invited', record?.invited) + check('답례 완료', 'thanks', record?.thanks),
      data => put({
        name: required(data, 'name', '이름'), side: value(data, 'side'), group: value(data, 'group') || '미분류',
        rsvp: value(data, 'rsvp'), meals: Number(value(data, 'meals')), gift: Number(value(data, 'gift')),
        invited: data.has('invited'), thanks: data.has('thanks'),
      }), remove, '식사 인원 합계에는 참석으로 표시한 하객만 포함됩니다.');
  }
}

function value(data, key) {
  return String(data.get(key) ?? '').trim();
}

function required(data, key, label) {
  const text = value(data, key);
  if (!text) {
    form.elements.namedItem(key)?.focus();
    throw new Error(label + '을(를) 입력해 주세요.');
  }
  return text;
}

function toggleDemo(enabled) {
  demo = enabled;
  plan = enabled ? demoPlan() : realPlan;
  filters.schedule = 'all';
  filters.vendor = VENDOR_TYPES[0];
  filters.guestSide = '';
  filters.guestStatus = '';
  filters.guestQuery = '';
  selectedVendors.clear();
  if (getRoute() !== 'home') location.hash = 'home';
  render();
  main.focus();
}

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === 'date') {
    editor('예식일 설정', dateField('예식일', 'date', plan.date, true, true), data => {
      const date = value(data, 'date');
      if (!Number.isFinite(dateValue(date))) throw new Error('올바른 예식일을 입력해 주세요.');
      save({ ...plan, date, tasks: scheduleForDate(plan, date) }, '예식일과 기본 일정을 저장했어요.');
    }, null, '날짜를 바꾸면 기본 일정만 예식일에 맞춰 다시 계산합니다.');
  } else if (action === 'total') {
    editor('총예산 설정', money('총예산 (원)', 'total', plan.totalBudget), data => {
      save({ ...plan, totalBudget: Number(value(data, 'total')) }, '총예산을 저장했어요.');
    });
  } else if (['task', 'budget', 'vendor', 'guest'].includes(action)) {
    recordEditor(action, id);
  } else if (action === 'demo' || action === 'exit-demo') {
    toggleDemo(action === 'demo');
  } else if (action === 'close') {
    dialog.close();
  } else if (action === 'task-filter') {
    filters.schedule = id;
    render();
    main.querySelector(`[data-id="${id}"]`)?.focus();
  }
});

document.addEventListener('change', event => {
  const input = event.target;
  const { action, id } = input.dataset;
  if (action === 'toggle-task') {
    try {
      save({ ...plan, tasks: plan.tasks.map(task => task.id === id ? { ...task, done: input.checked } : task) },
        input.checked ? '준비를 완료했어요.' : '할 일로 되돌렸어요.');
      (document.querySelector(`[data-action="toggle-task"][data-id="${CSS.escape(id)}"]`) ?? main).focus();
    } catch (error) {
      input.checked = !input.checked;
      notify(error.message);
    }
  } else if (action === 'compare') {
    if (input.checked && selectedVendors.size < 3) selectedVendors.add(id);
    if (!input.checked) selectedVendors.delete(id);
    render();
    document.querySelector(`[data-action="compare"][data-id="${CSS.escape(id)}"]`)?.focus();
  } else if (input.id === 'vendor-type') {
    filters.vendor = input.value;
    selectedVendors.clear();
    render();
    document.querySelector('#vendor-type').focus();
  } else if (input.id === 'guest-side' || input.id === 'guest-status') {
    filters[input.id === 'guest-side' ? 'guestSide' : 'guestStatus'] = input.value;
    document.querySelector('#guest-results').innerHTML = guestList();
  }
});

document.addEventListener('input', event => {
  if (event.target.id === 'guest-query') {
    filters.guestQuery = event.target.value;
    document.querySelector('#guest-results').innerHTML = guestList();
  }
});

form.addEventListener('submit', event => {
  event.preventDefault();
  try {
    submitEditor(new FormData(form));
    dialog.close();
  } catch (error) {
    editorError(error);
  }
});

dialog.addEventListener('close', () => {
  (dialogTrigger?.isConnected ? dialogTrigger : main).focus();
});

window.addEventListener('hashchange', () => {
  render();
  if (location.hash !== '#main') {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
});
render();
