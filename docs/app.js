import {
  STORAGE_KEY, CATEGORIES, VENDOR_TYPES, SIDES, RSVP, PAYMENT_NAMES, newPlan, readPlan,
  dateValue, localDate, weddingLabel, scheduleForDate, sortByDue, paymentSummary, guestSummary, demoPlan,
  normalizeInvitationUrl, QUOTE_BASES, costProjection, fundingSummary, ACTUAL_RSVP, INVITATION_KINDS, weddingGuestReport,
} from './model.js?v=20261209-guests';
import { checkedOn, priceBoard, comparisonArticle, cheongjuVenues, estimateVenue } from './cheongju.js';
import { guestSheet, guestSheetKey, parseGuestSheet } from './guest-sheet.js?v=20261209-guests';
import { fetchCheongjuWeather, weatherSource } from './weather.js?v=20261209-data';

const routes = { home: '홈', schedule: '일정', budget: '예산', vendors: '업체 비교', guests: '하객', cheongju: '청주 견적' };
const guestFilters = { 'guest-side': 'guestSide', 'guest-status': 'guestStatus', 'guest-follow-up': 'guestFollowUp', 'guest-meeting': 'guestMeeting' };
const main = document.querySelector('#main');
const dialog = document.querySelector('#editor');
const form = document.querySelector('#editor-form');
const notice = document.querySelector('#notice');
const won = new Intl.NumberFormat('ko-KR');
const filters = { schedule: 'all', vendor: VENDOR_TYPES[0], vendorQuery: '', guestSide: '', guestStatus: '', guestQuery: '', guestFollowUp: '', guestMeeting: '' };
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
let budgetFocusId = '';
let estimateGuests = '200';
let venueCatalog = cheongjuVenues;
let venueStatus = 'idle';
let forecast = [];
let weatherStatus = 'idle';
const venueEndpoint = 'https://sungsenal-wedding-venue-data.nativeterrapin3.chatgpt.site/api/venues';

function safe(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function currency(amount) {
  return won.format(amount || 0) + '원';
}

function priceRange([low, high]) {
  return low === high ? currency(low) : `${won.format(low)}~${currency(high)}`;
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

function weatherBody() {
  if (weatherStatus === 'error') {
    return '<p>지금 예보를 불러오지 못했어요.</p>' +
      actionButton('예보 다시 불러오기', 'reload-weather', '', 'button secondary compact');
  }
  if (weatherStatus !== 'ready') return '<p class="muted">청주 주간 예보를 불러오는 중이에요.</p>';
  const inRange = forecast.some(day => day.date === plan.date);
  const note = inRange ? '예식일에 해당하는 예보를 표시했어요.'
    : plan.date ? '설정한 예식일은 표시된 예보 기간 밖에 있어요.'
    : '예식일이 이 기간에 있으면 해당 날짜를 표시해요.';
  const number = (value, unit) => Number.isFinite(value) ? Math.round(value) + unit : '—';
  return `<p class="muted">${note}</p><ul class="weather-days">${forecast.map(day => {
    const wedding = day.date === plan.date;
    const label = day.date.slice(5).replace(/^0/, '').replace(/-0?/, '/');
    return `<li data-forecast-date="${day.date}" class="${wedding ? 'weather-wedding' : ''}">
      <time datetime="${day.date}">${label}</time>${wedding ? '<span class="weather-event">예식일</span>' : ''}
      <strong>${day.condition}</strong>
      <span aria-label="최저 ${number(day.low, '도')}, 최고 ${number(day.high, '도')}">${number(day.low, '°')} / ${number(day.high, '°')}</span>
      <span class="muted">강수 확률 ${number(day.rain, '%')}</span>
    </li>`;
  }).join('')}</ul>`;
}

async function loadWeather() {
  weatherStatus = 'loading';
  refreshWeather();
  try {
    forecast = await fetchCheongjuWeather();
    weatherStatus = 'ready';
  } catch {
    weatherStatus = 'error';
  }
  refreshWeather();
}

function refreshWeather() {
  const container = document.querySelector('#weather-body');
  if (container) container.innerHTML = weatherBody();
}

function home() {
  const payment = paymentSummary(plan.budgets);
  const guests = guestSummary(plan.guests);
  const openTasks = runningTasks();
  const upcoming = openTasks.slice(0, 3);
  const completed = plan.tasks.length - openTasks.length;
  const progress = plan.tasks.length ? Math.round(100 * completed / plan.tasks.length) : 0;
  const tasks = upcoming.map(task => `<li><div><strong>${safe(task.title)}</strong>${taskDate(task)}</div>${stateTag(task.category)}</li>`).join('');
  const overduePayment = payment.next?.due < localDate();
  const paymentBody = payment.next
    ? `<p class="metric">${currency(payment.next.amount)}</p><p>${safe(payment.next.item)} · ${safe(payment.next.name)}</p><p class="${overduePayment ? 'attention' : 'muted'}">${showDate(payment.next.due)} ${overduePayment ? '· 기한 지남' : '납부 예정'}</p>`
    : empty('예산에 납부 금액과 날짜를 입력하면 여기에서 확인할 수 있어요.');
  return `
    ${heading('우리 결혼 준비', '예식일까지 챙길 일과 비용을 한곳에서 확인하세요.')}
    <section class="hero" aria-label="예식일과 준비 현황">
      <div class="hero-content">
        <div class="hero-summary">
          <div><p class="hero-label">우리의 예식일</p>
            <p class="hero-date">${plan.date ? weddingLabel(plan.date) : 'D-Day'}</p>
          </div>
          <div class="hero-details"><p class="hero-copy">${plan.date ? showDate(plan.date) : '날짜를 정하면 준비 일정이 자동으로 만들어져요.'}</p>
            ${actionButton(plan.date ? '예식일 변경' : '예식일 설정', 'date', '', 'button hero-button compact')}
          </div>
        </div>
        <div class="hero-progress">
          <div><span>준비 진행률</span><strong>${progress}%</strong></div>
          <progress value="${progress}" max="100" aria-label="준비 진행률"></progress>
          <p>${completed}개 완료 / 전체 ${plan.tasks.length}개</p>
        </div>
      </div>
      <div class="hero-art" aria-hidden="true"></div>
    </section>
    <div class="home-grid">
      ${panel('다가오는 할 일', tasks ? `<ul class="list home-list">${tasks}</ul>` : empty(plan.date ? '밀린 할 일이 없어요. 새 일정을 추가할 수 있어요.' : '예식일을 설정하거나 일정을 직접 추가해 주세요.'), sectionLink('schedule', '전체 일정'))}
      ${panel('다음 납부', paymentBody, sectionLink('budget', '예산 보기'))}
      ${panel('비교 중인 업체', `<p class="metric">${plan.vendors.length}곳</p><p class="muted">저장한 웨딩홀·스드메 견적</p>`, sectionLink('vendors', '업체 비교'))}
      ${panel('하객 응답', stats([['참석', guests.attending + '명'], ['응답 대기', guests.waiting + '명']]), sectionLink('guests', '하객 관리'))}
    </div>
    <div class="weather-panel">${panel('청주 7일 예보', `<div id="weather-body" aria-live="polite">${weatherBody()}</div>`, sourceLink(weatherSource, 'Open-Meteo'))}</div>`;
}

function schedule() {
  const tasks = plan.tasks.filter(task => filters.schedule === 'all' || task.done === (filters.schedule === 'done')).sort(sortByDue);
  const list = tasks.map(task => `<li class="record">
    <label class="check-row"><input type="checkbox" data-action="toggle-task" data-id="${safe(task.id)}" ${task.done ? 'checked' : ''}>
      <span><strong class="${task.done ? 'done' : ''}">${safe(task.title)}</strong>${taskDate(task)}</span>
    </label>
    <div class="record-actions">${stateTag(task.category)}${actionButton('수정', 'task', task.id, 'button secondary compact', `aria-label="일정 수정: ${safe(task.title)}"`)}</div>
  </li>`).join('');
  const firstRun = !plan.date && !plan.tasks.length;
  const setup = `<div class="schedule-setup">
    <h2>첫 준비 일정을 만들어 보세요</h2>
    <p>${firstRun ? '예식일을 정하면 웨딩홀 예약, 상견례, 스드메, 청첩장 준비 일정을 자동으로 채워 드려요.' : '예식일을 정하면 기본 일정을 추가할 수 있어요.'}</p>
    <div class="setup-actions">${actionButton('예식일 설정', 'date', '', 'button primary')}${firstRun ? actionButton('할 일 직접 추가', 'task') : ''}</div>
  </div>`;
  if (firstRun) return heading('일정', '웨딩 준비에 필요한 할 일을 한곳에서 챙기세요.') + setup;
  return heading('일정', '예식일부터 역산한 할 일과 직접 추가한 준비 일정을 관리하세요.', actionButton('일정 추가', 'task', '', 'button primary')) +
    `<div class="toolbar" aria-label="일정 필터">${[['all', '전체'], ['open', '할 일'], ['done', '완료']].map(([value, label]) =>
      actionButton(label, 'task-filter', value, 'button filter', `aria-pressed="${filters.schedule === value}"`)).join('')}</div>` +
    panel('준비 체크리스트', list ? `<ul class="list">${list}</ul>` : empty(plan.tasks.length ? '이 상태에 해당하는 일정이 없어요.' : '예식일까지 직접 챙길 할 일을 추가해 보세요.')) +
    (!plan.date ? setup : '');
}

function budget() {
  const summary = paymentSummary(plan.budgets);
  const allocated = plan.budgets.reduce((total, item) => total + item.limit, 0);
  const projection = costProjection(plan.budgets);
  const funding = fundingSummary(projection, plan.funding);
  const over = plan.totalBudget > 0 && Math.max(allocated, projection) > plan.totalBudget;
  const list = plan.budgets.map(item => {
    const line = paymentSummary([item]);
    const payments = item.payments.map(payment => `<li><span>${payment.name}</span><strong>${currency(payment.amount)}</strong><span>${showDate(payment.due)}</span>${
      payment.amount <= 0 ? stateTag('미입력') : payment.paid ? stateTag('납부 완료', 'success') : payment.due && payment.due < localDate() ? stateTag('기한 지남', 'warning') : stateTag('미납')
    }</li>`).join('');
    return `<article class="panel" data-budget-id="${safe(item.id)}"><div class="panel-title"><div><h2 tabindex="-1">${safe(item.name)}</h2><p class="muted">${safe(item.category)} · 항목 예산 ${currency(item.limit)}</p></div>${actionButton('수정', 'budget', item.id, 'button secondary compact', `aria-label="예산 수정: ${safe(item.name)}"`)}</div>
      ${item.quoteAmount ? `<p class="budget-reference">${stateTag(item.quoteBasis || '상담 견적')} <strong>${currency(item.quoteAmount)}</strong></p>` : ''}
      ${item.limit > 0 && Math.max(line.planned, item.quoteAmount ?? 0) > item.limit ? '<p class="attention">예정 지출이 항목 예산을 초과했어요.</p>' : ''}
      <ul class="list payment-list">${payments}</ul></article>`;
  }).join('');
  return heading('예산', '계약금부터 잔금까지, 날짜와 실제 납부 내역을 함께 보세요.', actionButton('예산 항목 추가', 'budget', '', 'button primary')) +
    panel('예산 요약', stats([['총예산', plan.totalBudget ? currency(plan.totalBudget) : '미설정'], ['항목 예산 합계', currency(allocated)],
      ['예상 총지출', currency(projection), over ? 'attention' : ''], ['납부 일정 합계', currency(summary.planned)], ['납부액', currency(summary.paid)], ['미납액', currency(summary.unpaid)]]) +
      (over ? '<p class="attention">항목 예산 합계 또는 예정 지출이 총예산을 초과했어요.</p>' : ''), actionButton('총예산 설정', 'total', '', 'button secondary compact')) +
    `<div class="stack">${panel('양가 지원금과 분담금', stats([
      ['양가 지원 합계', currency(funding.support)], ['두 사람 부담 합계', currency(funding.personal)],
      [`신부 ${plan.funding.bridePercent}%`, currency(funding.bride)], [`신랑 ${100 - plan.funding.bridePercent}%`, currency(funding.groom)],
    ]) + '<p class="muted">항목마다 견적과 납부 일정 합계 중 큰 쪽을 예상 지출로 잡고, 지원금을 뺀 나머지를 나눠요.</p>' +
      (funding.surplus ? `<p class="muted">예상 지출을 넘는 지원금 ${currency(funding.surplus)}</p>` : ''), actionButton('분담 설정', 'funding', '', 'button secondary compact'))}
      ${list || panel('예산 항목', empty('웨딩홀, 스드메, 신혼여행 등 첫 예산 항목을 추가해 보세요.'))}</div>`;
}

function selectOptions(choices, selected, all) {
  const options = all ? [['', all], ...choices.map(label => [label, label])] : choices.map(label => [label, label]);
  return options.map(([value, label]) => `<option value="${safe(value)}" ${selected === value ? 'selected' : ''}>${safe(label)}</option>`).join('');
}

function vendorCandidates() {
  return plan.vendors.filter(vendor => vendor.type === filters.vendor);
}

function vendorList(candidates, compared) {
  const query = filters.vendorQuery.trim().toLocaleLowerCase('ko');
  const matches = query ? candidates.filter(vendor => [vendor.name, vendor.included, vendor.pros, vendor.cons]
    .some(value => value?.toLocaleLowerCase('ko').includes(query))) : candidates;
  const selected = new Set(compared.map(vendor => vendor.id));
  const inBudget = new Set(plan.budgets.map(item => item.vendorId));
  const catalog = matches.map(vendor => `<li class="record">
    <label class="check-row"><input type="checkbox" data-action="compare" data-id="${safe(vendor.id)}" ${selected.has(vendor.id) ? 'checked' : ''}
      ${compared.length >= 3 && !selected.has(vendor.id) ? 'disabled' : ''}>
      <span><strong>${safe(vendor.name)}</strong><span class="muted">${safe(vendor.quoteBasis || (vendor.referenceId ? QUOTE_BASES[0] : QUOTE_BASES[1]))} · ${currency(vendor.quote + vendor.extras)}</span></span>
    </label><div class="record-actions">
      ${vendorPhoto(vendor.photo) ? actionButton('사진', 'vendor-photo', vendor.id, 'button secondary compact', `aria-label="투어 사진 보기: ${safe(vendor.name)}"`) : ''}
      ${actionButton(inBudget.has(vendor.id) ? '예산 보기' : '예산에 가져오기', 'vendor-budget', vendor.id, 'button secondary compact', `aria-label="예산 연결: ${safe(vendor.name)}"`)}
      ${actionButton('수정', 'vendor', vendor.id, 'button secondary compact', `aria-label="업체 수정: ${safe(vendor.name)}"`)}
    </div>
  </li>`).join('');
  if (catalog) return `<ul class="list">${catalog}</ul>`;
  return empty(candidates.length ? '검색 조건에 맞는 업체가 없어요.' : '이 유형에 등록한 업체가 없어요. 첫 상담 기록을 추가해 보세요.');
}

function vendors() {
  const candidates = vendorCandidates();
  const compared = candidates.filter(vendor => plan.vendorSelections.includes(vendor.id));
  const rows = [
    ['견적', vendor => currency(vendor.quote)], ['추가 비용', vendor => currency(vendor.extras)],
    ['예상 합계', vendor => currency(vendor.quote + vendor.extras)], ['포함 항목', vendor => vendor.included || '미입력'],
    ['장점', vendor => vendor.pros || '미입력'], ['확인할 점', vendor => vendor.cons || '미입력'],
  ];
  const table = compared.length >= 2 ? `<div class="comparison">
    <table class="comparison-table"><thead><tr><th scope="col">비교 항목</th>${
    compared.map(vendor => `<th scope="col">${safe(vendor.name)}</th>`).join('')}</tr></thead><tbody>${
    rows.map(([label, getValue]) => `<tr><th scope="row">${label}</th>${compared.map(vendor => `<td>${safe(getValue(vendor))}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <div class="comparison-mobile">${rows.map(([label, getValue]) => `<section class="comparison-item">
      <h3>${label}</h3><dl>${compared.map(vendor => `<div><dt>${safe(vendor.name)}</dt><dd>${safe(getValue(vendor))}</dd></div>`).join('')}</dl>
    </section>`).join('')}</div>
  </div>`
    : empty('같은 유형의 업체를 2~3곳 선택하면 견적과 상담 내용을 비교할 수 있어요.');
  return heading('업체 비교', '상담에서 받은 견적과 추가 비용을 한눈에 비교하세요.', actionButton('업체 추가', 'vendor', '', 'button primary')) +
    '<p class="quote-guide-link"><a class="text-link" href="#cheongju">청주 웨딩홀 공개 견적 계산하기</a></p>' +
    `<div class="toolbar vendor-toolbar">
      <label>업체 유형 <select id="vendor-type">${selectOptions(VENDOR_TYPES, filters.vendor)}</select></label>
      <label>업체 검색 <input id="vendor-query" type="search" value="${safe(filters.vendorQuery)}" placeholder="업체 이름 또는 상담 내용" autocomplete="off"></label>
    </div>` +
    panel('업체 후보', `<div id="vendor-results" aria-live="polite">${vendorList(candidates, compared)}</div>`,
      `<div class="record-actions">${stateTag(compared.length + ' / 3곳 선택')}${
        compared.length >= 2 ? actionButton('비교표로 이동', 'jump-to-quotes', '', 'button secondary compact') : ''
      }</div>`) +
    `<section class="panel stack" aria-labelledby="quote-heading">
      <div class="panel-title"><h2 id="quote-heading" tabindex="-1">견적 비교</h2></div>${table}
    </section>`;
}

function sourceLink(url, label) {
  return `<a class="text-link" href="${safe(url)}" target="_blank" rel="noopener noreferrer">${safe(label)}</a>`;
}

function venueCards() {
  return venueCatalog.map(venue => {
    const result = estimateVenue(venue, Number(estimateGuests));
    const selected = plan.vendors.some(vendor => vendor.referenceId === venue.id);
    const decor = venue.decor === null ? '미공개' : venue.decor ? currency(venue.decor) : '포함';
    const booking = venue.meal
      ? stats([['1인 식대', priceRange(venue.meal)], ['대관료', priceRange(venue.rental)],
        ['보증인원 기준', venue.guarantee + '명'], ['기본 장식', decor]])
      : '';
    const calculation = result ? `<div class="quote-total">
      <span>${venue.decor === null ? '공개 항목 소계' : '예상 예식장 비용'} · ${result.billable}명분</span>
      <strong data-venue-total="${venue.id}">${priceRange(result.total)}</strong>
      ${result.billable > Number(estimateGuests) ? '<small>예상 식사 인원보다 보증인원이 많아 보증인원으로 계산했어요.</small>' : ''}
    </div>` : '';
    return `<article class="panel venue-card" data-venue="${venue.id}">
      <div class="panel-title"><div><h2>${safe(venue.name)}</h2><p class="muted">${safe(venue.district)} · ${safe(venue.hall)}</p></div>${stateTag(venue.basis)}</div>
      ${booking}
      ${calculation}
      <p class="venue-terms">${safe(venue.terms)}</p>
      ${venue.extra ? `<details><summary>다른 출처의 조건 보기</summary><p>${safe(venue.extra.text)}</p>${sourceLink(venue.extra.url, venue.extra.label)}</details>` : ''}
      <div class="venue-footer">
        <div><span class="muted">${venue.date ? safe(showDate(venue.date)) + ' 공개' : showDate(checkedOn) + ' 확인'}</span>${sourceLink(venue.url, venue.sourceName)}</div>
        ${result || selected ? actionButton(selected ? '저장한 후보 보기' : '내 후보에 담기', 'save-venue-reference', venue.id, 'button secondary compact') : ''}
      </div>
    </article>`;
  }).join('');
}

function venueSourceStatus() {
  if (venueStatus === 'ready') return `Cloudflare D1에서 불러온 공개 견적 ${venueCatalog.length}곳`;
  if (venueStatus === 'error') return 'DB 연결이 지연되어 저장된 공개 견적을 표시하고 있어요. ' +
    actionButton('DB 다시 연결', 'reload-venues', '', 'button secondary compact');
  return '견적 DB를 불러오는 중이에요.';
}

async function loadVenues() {
  venueStatus = 'loading';
  refreshVenueSource();
  try {
    const response = await fetch(venueEndpoint, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Venue database unavailable');
    const { source, venues } = await response.json();
    if (source !== 'cloudflare-d1' || !Array.isArray(venues) || !venues.length ||
        !venues.every(venue => typeof venue?.id === 'string' && /^[a-z0-9-]+$/.test(venue.id))) {
      throw new Error('Invalid venue database response');
    }
    venueCatalog = venues;
    venueStatus = 'ready';
  } catch {
    venueCatalog = cheongjuVenues;
    venueStatus = 'error';
  }
  refreshVenueSource();
  const results = document.querySelector('#venue-results');
  if (results && venueStatus === 'ready') results.innerHTML = venueCards();
}

function refreshVenueSource() {
  const source = document.querySelector('#venue-source-status');
  if (source) source.innerHTML = venueSourceStatus();
}

function cheongju() {
  return heading('청주 웨딩홀 견적', '예상 식사 인원을 바꿔 식대, 보증인원, 대관료를 같은 기준으로 살펴보세요.') +
    `<section class="panel quote-controls" aria-label="웨딩홀 견적 계산 조건">
      <label for="estimate-guests">예상 식사 인원</label>
      <div class="guest-stepper">
        <input id="estimate-guests" type="number" inputmode="numeric" min="1" max="999" step="1" value="${safe(estimateGuests)}" required aria-describedby="quote-formula quote-error">
        <span>명</span>
        ${[150, 200, 250, 300].map(guests => actionButton(guests + '명', 'estimate-preset', guests, 'button secondary compact')).join('')}
      </div>
      <p id="quote-error" class="attention" role="status" hidden>1~999 사이의 정수로 입력해 주세요.</p>
      <p id="quote-formula">1인 식대 × (예상 식사 인원과 보증인원 중 큰 수) + 대관료 + 별도 기본 장식비</p>
      <p class="muted">공개 가격의 양 끝값으로 계산한 참고 범위예요. 홀, 시간대, 할인, 초과 식대, 선택품목에 따라 실제 계약액이 달라질 수 있어요.</p>
      <p id="venue-source-status" class="venue-source muted" aria-live="polite">${venueSourceStatus()}</p>
    </section>
    <div id="venue-results" class="venue-grid">${venueCards()}</div>
    <section class="panel quote-method"><h2>자료 출처</h2>
      <p>업체마다 공개 조건이 달라 카드별 출처를 표시했어요. 계약 후기는 해당 예식의 조건을 보여주는 별도 사례예요.</p>
      <div class="venue-footer">${sourceLink(priceBoard, '한국소비자원 참가격 · 충청·세종')}${sourceLink(comparisonArticle, '티스토리 · 청주 웨딩홀 비교 글')}</div>
    </section>`;
}

function guestList() {
  const query = filters.guestQuery.trim().toLocaleLowerCase('ko');
  const needsThanks = guest => !guest.thanks && (guest.gift > 0 || guest.rsvp === '참석');
  const list = plan.guests.filter(guest => (!filters.guestSide || guest.side === filters.guestSide)
    && (!filters.guestStatus || guest.rsvp === filters.guestStatus)
    && (!filters.guestMeeting || guest.meeting === filters.guestMeeting)
    && (filters.guestFollowUp !== '미전달' || !guest.invited)
    && (filters.guestFollowUp !== '답례 필요' || needsThanks(guest))
    && (!query || guest.name.toLocaleLowerCase('ko').includes(query))).map(guest => `<li class="record guest-record">
    <div><strong>${safe(guest.name)}</strong><span class="muted">${safe(guest.side)} · ${safe(guest.group)}</span>
      ${guest.meeting ? `<span class="muted">${safe(guest.meeting)}${guest.meetingDate ? ' · ' + showDate(guest.meetingDate) : ''}${guest.meetingPlace ? ' · ' + safe(guest.meetingPlace) : ''}</span>` : ''}
      ${guest.meals || guest.children || guest.gift ? `<span class="muted guest-meta"><span>대인 ${guest.meals}명 · 소인 ${guest.children ?? 0}명</span><span>축의금 ${currency(guest.gift)}</span></span>` : ''}
      ${guest.invitationKind && guest.invitationKind !== '미정' ? `<span class="muted">청첩장 · ${safe(guest.invitationKind)}</span>` : ''}
      ${guest.actualStatus && guest.actualStatus !== '미기록' ? `<span class="muted">예식 후 · ${safe(guest.actualStatus)}</span>` : ''}
    </div>
    <div class="record-actions">${stateTag(guest.rsvp, guest.rsvp === '참석' ? 'success' : '')}<span class="muted">${guest.invited ? '청첩장 전달' : '청첩장 미전달'}</span>${
      actionButton('수정', 'guest', guest.id, 'button secondary compact', `aria-label="하객 수정: ${safe(guest.name)}"`)
    }</div>
  </li>`).join('');
  return list ? `<ul class="list">${list}</ul>` : empty(plan.guests.length ? '검색 조건에 맞는 하객이 없어요.' : '첫 하객을 추가하면 청첩장 전달과 참석 여부를 관리할 수 있어요.');
}

function invitationPanel() {
  const url = plan.invitationUrl;
  const edit = actionButton(url ? '링크 변경' : '링크 등록', 'invitation', '', 'button secondary compact');
  if (!url) {
    return panel('모바일 청첩장', '<p class="muted">발급받은 모바일 청첩장 링크를 등록하면 하객에게 전달할 때 바로 복사할 수 있어요.</p>', edit);
  }
  const host = new URL(url).hostname;
  return panel('모바일 청첩장', `<div class="invitation-actions">
    <p><strong>${safe(host)}</strong><span class="muted">이 브라우저에 저장된 청첩장</span></p>
    <div class="record-actions">
      <a class="button secondary compact" href="${safe(url)}" target="_blank" rel="noopener noreferrer">청첩장 열기</a>
      ${actionButton('링크 복사', 'copy-invitation', '', 'button primary compact')}
    </div>
  </div>
  <label class="invitation-copy" hidden>복사할 청첩장 링크<input type="url" id="invitation-copy" value="${safe(url)}" readonly></label>`, edit);
}

function guestReports() {
  const { reports, total } = weddingGuestReport(plan.guests, plan.mealSettings);
  const projectedGuests = total.adults + total.children;
  const guarantee = plan.mealSettings.guarantee;
  const table = rows => `<div class="guest-report-scroll" tabindex="0" role="region" aria-label="신랑측·신부측·공통·합계">
    <table class="guest-report"><thead><tr><th scope="col">항목</th><th scope="col">신랑측</th><th scope="col">신부측</th><th scope="col">공통</th><th scope="col">합계</th></tr></thead>
    <tbody>${rows.map(([key, label, format]) => `<tr><th scope="row">${label}</th>${
      [...reports, total].map(report => `<td>${format(report[key])}</td>`).join('')
    }</tr>`).join('')}</tbody></table>
  </div>`;
  const people = amount => won.format(amount) + '명';
  const copies = amount => won.format(amount) + '장';
  const pre = table([['invited', '초대 명단', people], ['adults', '예상 대인', people], ['children', '예상 소인', people], ['estimated', '예상 식대', currency], ['paper', '종이 청첩장', copies]]) +
    `<p class="guest-report-note">보증인원 ${guarantee ? people(guarantee) + ' · ' + (projectedGuests >= guarantee ? '충족' : people(guarantee - projectedGuests) + ' 부족') : '미설정'}. 예상 참석 대인과 소인을 더한 값으로 비교합니다.</p>` +
    (projectedGuests >= 1 && projectedGuests <= 999 ? actionButton('이 인원으로 웨딩홀 견적 보기', 'guest-venue-estimate', projectedGuests, 'button secondary compact') : '');
  const post = table([['actual', '실제 참석', people], ['absent', '실제 불참', people], ['paid', '지불한 식대', currency], ['gift', '축의금', currency]]);
  return `<div class="guest-report-grid">${panel('예식 전 확인', pre, actionButton('식대·보증 설정', 'meal-settings', '', 'button secondary compact'))}
    ${panel('예식 후 확인', post, actionButton('지불 식대 기록', 'meal-paid', '', 'button secondary compact'))}</div>`;
}

function guests() {
  const summary = guestSummary(plan.guests);
  const meetings = [...new Set(plan.guests.map(guest => guest.meeting).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  if (!meetings.includes(filters.guestMeeting)) filters.guestMeeting = '';
  return heading('하객', '청첩장 전달, 참석 응답, 식사 인원과 답례 여부를 관리하세요.', actionButton('하객 추가', 'guest', '', 'button primary')) +
    `<div class="guest-overview"><div class="invitation-feature">${invitationPanel()}</div>${
      panel('하객 현황', stats([['전체', summary.total + '명'], ['참석', summary.attending + '명'], ['응답 대기', summary.waiting + '명'],
        ['식사 인원', summary.meals + '명'], ['축의금 합계', currency(summary.gift)]]))
    }${guestReports()}</div>
    <details class="panel guest-sheet-tools">
      <summary>하객 명단 양식과 가져오기</summary>
      <p class="muted">구분, 청첩장 모임, 식사 인원과 축의금을 엑셀에서 정리하고 CSV로 가져올 수 있어요. 가져온 내용은 이 브라우저에 저장됩니다.</p>
      <p class="muted">구분은 신부측·신랑측·공통, 참석은 참석·불참·응답 대기, 전달과 답례는 예·아니오로 적어 주세요.</p>
      <div class="toolbar">
        ${actionButton('빈 양식 받기', 'guest-template')}
        ${actionButton('현재 명단 내보내기', 'guest-export')}
        <label class="guest-sheet-upload">CSV 파일 선택 <input type="file" id="guest-sheet-file" accept=".csv,.tsv,text/csv,text/tab-separated-values"></label>
      </div>
    </details>` +
    `<div class="toolbar guest-toolbar">
      <label>이름 검색 <input id="guest-query" type="search" value="${safe(filters.guestQuery)}" placeholder="하객 이름" autocomplete="off"></label>
      <label>구분 <select id="guest-side">${selectOptions(SIDES, filters.guestSide, '전체')}</select></label>
      <label>참석 여부 <select id="guest-status">${selectOptions(RSVP, filters.guestStatus, '전체')}</select></label>
      ${meetings.length ? `<label>청첩장 모임 <select id="guest-meeting">${selectOptions(meetings, filters.guestMeeting, '전체')}</select></label>` : ''}
      <label>챙길 일 <select id="guest-follow-up">${selectOptions(['미전달', '답례 필요'], filters.guestFollowUp, '전체')}</select></label>
    </div>` + panel('하객 명단', `<div id="guest-results" aria-live="polite">${guestList()}</div>`);
}

const screens = { home, schedule, budget, vendors, guests, cheongju };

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
  if (route === 'home' && weatherStatus === 'idle') void loadWeather();
  if (route === 'cheongju' && venueStatus === 'idle') void loadVenues();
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

function vendorPhoto(value) {
  return typeof value === 'string' && /^data:image\/jpeg;base64,[\w+/=]+$/i.test(value) ? value : '';
}

async function readVendorPhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8_000_000) {
    throw new Error('8MB 이하의 JPG, PNG, WebP 사진을 선택해 주세요.');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error('사진을 열 수 없어요. 다른 파일을 선택해 주세요.');
    }
    if (image.naturalWidth * image.naturalHeight > 32_000_000) {
      throw new Error('해상도가 너무 큰 사진이에요. 크기를 줄인 뒤 다시 선택해 주세요.');
    }
    const scale = Math.min(1, 760 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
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

function invitationEditor() {
  const remove = plan.invitationUrl ? () => save({ ...plan, invitationUrl: '' }, '청첩장 링크를 삭제했어요.') : null;
  editor('모바일 청첩장 링크', field('청첩장 주소', 'invitation-url', plan.invitationUrl,
    'required maxlength="2048" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://…"', 'url'),
  data => {
    const invitationUrl = normalizeInvitationUrl(value(data, 'invitation-url'));
    if (!invitationUrl) throw new Error('https://로 시작하는 청첩장 주소를 입력해 주세요.');
    save({ ...plan, invitationUrl }, '청첩장 링크를 저장했어요.');
  }, remove, '업체에서 받은 주소를 붙여 넣으세요. 링크는 이 브라우저의 내 플랜에 저장돼요.', '링크 삭제');
}

async function copyInvitation() {
  const url = plan.invitationUrl;
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
    notify('청첩장 링크를 복사했어요.');
  } catch {
    const input = document.querySelector('#invitation-copy');
    if (!input || input.value !== url) return;
    input.closest('label').hidden = false;
    input.focus();
    input.select();
    notify('선택된 주소를 복사해 주세요.');
  }
}

function recordEditor(type, id, draft) {
  const collection = { task: 'tasks', budget: 'budgets', vendor: 'vendors', guest: 'guests' }[type];
  const record = plan[collection].find(item => item.id === id);
  const remove = record ? () => {
    const next = { ...plan, [collection]: plan[collection].filter(item => item.id !== id) };
    if (record.template) next.removedTemplates = [...plan.removedTemplates, record.template];
    if (type === 'vendor') next.vendorSelections = next.vendorSelections.filter(selected => selected !== id);
    save(next, '기록을 삭제했어요.');
  } : null;
  const put = (data, nextVendorType = '') => {
    const item = { ...draft, ...record, ...data, id: record?.id ?? crypto.randomUUID() };
    const next = record ? plan[collection].map(previous => previous.id === id ? item : previous) : [...plan[collection], item];
    const updated = { ...plan, [collection]: next };
    if (record && nextVendorType && record.type !== nextVendorType) {
      updated.vendorSelections = updated.vendorSelections.filter(selected => selected !== id);
    }
    save(updated, '기록을 저장했어요.');
    if (nextVendorType && (filters.vendor !== nextVendorType || filters.vendorQuery)) {
      filters.vendor = nextVendorType;
      filters.vendorQuery = '';
      render();
    }
    if (draft) {
      if (type === 'budget') budgetFocusId = item.id;
      location.hash = type === 'budget' ? 'budget' : 'vendors';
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
    const initial = record ?? draft;
    const payments = PAYMENT_NAMES.map((name, index) => {
      const payment = record?.payments[index];
      return `<fieldset><legend>${name}</legend><div class="two-fields">${money('금액 (원)', 'amount' + index, payment?.amount)}${dateField('납부일', 'due' + index, payment?.due)}</div>${check('납부 완료', 'paid' + index, payment?.paid)}</fieldset>`;
    });
    editor(record ? '예산 수정' : '예산 추가', field('항목 이름', 'name', initial?.name) +
      pick('분류', 'category', CATEGORIES, initial?.category || CATEGORIES[0]) +
      money('항목 예산 (원)', 'limit', initial?.limit) +
      `<div class="two-fields">${pick('견적 상태', 'quote-basis', QUOTE_BASES, initial?.quoteBasis || QUOTE_BASES[1])}
        ${field('견적 금액 (원)', 'quote-amount', initial?.quoteAmount ?? 0, 'required min="0" max="19999999998" step="1" inputmode="numeric"', 'number')}
      </div>` +
      (record?.vendorId && plan.vendors.some(vendor => vendor.id === record.vendorId)
        ? actionButton('업체의 최신 견적 채우기', 'fill-vendor-budget', record.vendorId, 'button secondary compact') : '') +
      payments.join(''), data => put({
        name: required(data, 'name', '항목 이름'), category: value(data, 'category'), limit: Number(value(data, 'limit')),
        quoteBasis: value(data, 'quote-basis'), quoteAmount: Number(value(data, 'quote-amount')),
        payments: PAYMENT_NAMES.map((name, index) => ({ name, amount: Number(value(data, 'amount' + index)),
          due: value(data, 'due' + index), paid: Number(value(data, 'amount' + index)) > 0 && data.has('paid' + index) })),
      }), remove, initial?.vendorId ? '업체에서 가져온 견적은 납부 일정과 별도로 표시됩니다. 계약 금액을 받았다면 견적 상태와 금액을 바꾸세요.' : '');
  } else if (type === 'vendor') {
    const initial = record ?? draft;
    const photoFields = '<label>투어 사진 (선택)<input type="file" name="vendor-photo" accept="image/jpeg,image/png,image/webp"></label>' +
      (vendorPhoto(initial?.photo) ? check('기존 사진 삭제', 'remove-photo', false) : '');
    editor(record ? '업체 수정' : '업체 추가', field('업체 이름', 'name', initial?.name) +
      pick('유형', 'type', VENDOR_TYPES, initial?.type || filters.vendor) +
      pick('견적 상태', 'quote-basis', QUOTE_BASES, initial?.quoteBasis || QUOTE_BASES[1]) +
      `<div class="two-fields">${money('견적 (원)', 'quote', initial?.quote)}${money('추가 비용 (원)', 'extras', initial?.extras)}</div>` +
      memo('포함 항목', 'included', initial?.included) + memo('장점', 'pros', initial?.pros) + memo('확인할 점', 'cons', initial?.cons) + photoFields,
      async data => {
        const name = required(data, 'name', '업체 이름');
        const file = data.get('vendor-photo');
        const kind = value(data, 'type');
        const photo = file?.size ? await readVendorPhoto(file) : data.has('remove-photo') ? '' : vendorPhoto(initial?.photo);
        put({
          name, type: kind, photo, quote: Number(value(data, 'quote')),
          extras: Number(value(data, 'extras')), quoteBasis: value(data, 'quote-basis'), included: value(data, 'included'), pros: value(data, 'pros'), cons: value(data, 'cons'),
        }, kind);
      }, remove, draft ? '계산한 공개 가격 범위의 하한을 채웠어요. 실제 상담 견적을 받았다면 저장 전에 금액을 수정하세요.' : '');
  } else {
    editor(record ? '하객 수정' : '하객 추가', field('이름', 'name', record?.name) +
      `<div class="two-fields">${pick('구분', 'side', SIDES, record?.side || '공통')}${field('관계', 'group', record?.group, 'maxlength="40" placeholder="친구, 직장, 가족 등"')}</div>` +
      `<fieldset class="guest-meeting-fields"><legend>청첩장 모임</legend>
        ${field('모임 이름', 'meeting', record?.meeting, 'maxlength="60" placeholder="직장 동료 모임 등"')}
        <div class="two-fields">${dateField('모임 날짜', 'meeting-date', record?.meetingDate)}${field('모임 장소', 'meeting-place', record?.meetingPlace, 'maxlength="80"')}</div>
      </fieldset>` +
      `<div class="two-fields">${pick('청첩장 종류', 'invitation-kind', INVITATION_KINDS, record?.invitationKind || '미정')}
        ${field('종이 청첩장 수', 'paper-invites', record?.paperInvites ?? '', 'min="0" max="999" step="1" inputmode="numeric" placeholder="종이 선택 시 1장"', 'number')}</div>` +
      pick('예상 참석 여부', 'rsvp', RSVP, record?.rsvp || RSVP[0]) +
      `<div class="two-fields">${field('참석 인원 (대인)', 'meals', record?.meals ?? 0, 'required min="0" max="999" step="1" inputmode="numeric"', 'number')}
        ${field('참석 인원 (소인)', 'children', record?.children ?? 0, 'required min="0" max="999" step="1" inputmode="numeric"', 'number')}</div>` +
      `<div class="two-fields">${pick('실제 참석 여부', 'actual-status', ACTUAL_RSVP, record?.actualStatus || '미기록')}
        ${field('실제 참석 인원', 'actual-guests', record?.actualGuests ?? '', 'min="0" max="999" step="1" inputmode="numeric" placeholder="미입력 시 예상 인원"', 'number')}</div>` +
      money('축의금 (원)', 'gift', record?.gift) +
      check('청첩장 전달 완료', 'invited', record?.invited) + check('답례 완료', 'thanks', record?.thanks) + memo('비고', 'memo', record?.memo),
      data => put({
        name: required(data, 'name', '이름'), side: value(data, 'side'), group: value(data, 'group') || '미분류',
        rsvp: value(data, 'rsvp'), meals: Number(value(data, 'meals')), gift: Number(value(data, 'gift')),
        invited: data.has('invited'), thanks: data.has('thanks'),
        meeting: value(data, 'meeting'), meetingDate: value(data, 'meeting-date'), meetingPlace: value(data, 'meeting-place'), memo: value(data, 'memo'),
        invitationKind: value(data, 'invitation-kind'), children: Number(value(data, 'children')), actualStatus: value(data, 'actual-status'),
        paperInvites: value(data, 'paper-invites') === '' ? null : Number(value(data, 'paper-invites')),
        actualGuests: value(data, 'actual-guests') === '' ? null : Number(value(data, 'actual-guests')),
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
  filters.vendorQuery = '';
  filters.guestSide = '';
  filters.guestStatus = '';
  filters.guestQuery = '';
  filters.guestFollowUp = '';
  filters.guestMeeting = '';
  if (getRoute() !== 'home') location.hash = 'home';
  render();
  main.focus();
}

function updateVenueEstimates(input) {
  estimateGuests = input.value;
  const error = document.querySelector('#quote-error');
  error.hidden = input.validity.valid;
  input.setAttribute('aria-invalid', String(!error.hidden));
  document.querySelector('#venue-results').innerHTML = venueCards();
}

function useVenueReference(id) {
  const savedVendor = plan.vendors.find(vendor => vendor.referenceId === id);
  if (savedVendor) {
    filters.vendor = savedVendor.type;
    filters.vendorQuery = '';
    location.hash = 'vendors';
    return;
  }
  const venue = venueCatalog.find(entry => entry.id === id);
  const result = venue && estimateVenue(venue, Number(estimateGuests));
  if (!result) return;
  recordEditor('vendor', '', {
    referenceId: id, type: '웨딩홀', name: `${venue.name} ${venue.hall}`,
    quoteBasis: QUOTE_BASES[0],
    quote: result.base[0], extras: result.extras, included: venue.terms,
    cons: `공개 자료 참고액 ${priceRange(result.total)} (${result.billable}명분). ${venue.sourceName} · ${showDate(venue.date || checkedOn)}. 실제 상담 견적과 포함 항목 재확인.`,
  });
}

function useVendorBudget(id) {
  const vendor = plan.vendors.find(item => item.id === id);
  if (!vendor) return;
  const existing = plan.budgets.find(item => item.vendorId === id);
  if (existing) {
    budgetFocusId = existing.id;
    location.hash = 'budget';
    return;
  }
  const category = CATEGORIES.includes(vendor.type) ? vendor.type :
    vendor.type === '기타' ? '기타' : '스드메';
  recordEditor('budget', '', {
    vendorId: id, name: vendor.name, category, quoteAmount: vendor.quote + vendor.extras,
    quoteBasis: vendor.quoteBasis || (vendor.referenceId ? QUOTE_BASES[0] : QUOTE_BASES[1]),
  });
}

function downloadGuestSheet(template) {
  const blob = new Blob([guestSheet(template ? [] : plan.guests)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = template ? '하객-빈-양식.csv' : '하객-명단.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function importGuestSheet(input) {
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  try {
    if (file.size > 2_000_000) throw new Error('CSV 파일은 2MB 이하로 나눠서 가져와 주세요.');
    const rows = parseGuestSheet(await file.text());
    if (getRoute() !== 'guests' || dialog.open) return;
    const unique = new Set(plan.guests.map(guestSheetKey));
    const added = rows.filter(row => {
      const key = guestSheetKey(row);
      if (unique.has(key)) return false;
      unique.add(key);
      return true;
    });
    if (!added.length) {
      notify('이미 모두 같은 내용으로 저장되어 있어요.');
      return;
    }
    editor('하객 명단 가져오기', `<p>${added.length}명을 추가할 수 있어요. 동일한 기록 ${rows.length - added.length}개는 건너뜁니다.</p>`,
      () => save({ ...plan, guests: [...plan.guests, ...added.map(guest => ({ ...guest, id: crypto.randomUUID() }))] },
        `${added.length}명의 하객을 추가했어요.`), null, '기존 명단을 두고 새 행만 추가합니다.');
  } catch (error) {
    notify(error.message);
  }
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
  } else if (action === 'funding') {
    editor('양가 지원금과 분담 설정',
      money('신부측 지원금 (원)', 'bride-support', plan.funding.brideSupport) +
      money('신랑측 지원금 (원)', 'groom-support', plan.funding.groomSupport) +
      field('신부 분담 비율 (%)', 'bride-percent', plan.funding.bridePercent, 'required min="0" max="100" step="1" inputmode="numeric"', 'number'),
    data => save({ ...plan, funding: {
      brideSupport: Number(value(data, 'bride-support')), groomSupport: Number(value(data, 'groom-support')),
      bridePercent: Number(value(data, 'bride-percent')),
    } }, '분담 설정을 저장했어요.'), null, '신랑 분담 비율은 100%에서 신부 비율을 뺀 값으로 계산합니다.');
  } else if (action === 'vendor-budget') {
    useVendorBudget(id);
  } else if (action === 'fill-vendor-budget') {
    const vendor = plan.vendors.find(item => item.id === id);
    if (vendor) {
      form.elements.namedItem('quote-amount').value = vendor.quote + vendor.extras;
      form.elements.namedItem('quote-basis').value = vendor.quoteBasis || (vendor.referenceId ? QUOTE_BASES[0] : QUOTE_BASES[1]);
    }
  } else if (action === 'vendor-photo') {
    const vendor = plan.vendors.find(item => item.id === id);
    const photo = vendorPhoto(vendor?.photo);
    if (photo) {
      editor('투어 사진', `<img class="vendor-photo-preview" src="${photo}" alt="${safe(vendor.name)} 투어 사진">`, () => {});
      form.querySelector('.editor-actions').hidden = true;
    }
  } else if (action === 'guest-template' || action === 'guest-export') {
    downloadGuestSheet(action === 'guest-template');
  } else if (action === 'guest-venue-estimate') {
    estimateGuests = id;
    location.hash = 'cheongju';
  } else if (action === 'meal-settings' || action === 'meal-paid') {
    const isPaid = action === 'meal-paid';
    const fields = isPaid ? [['groomPaid', '신랑측 지불 식대 (원)'], ['bridePaid', '신부측 지불 식대 (원)'], ['commonPaid', '공통 지불 식대 (원)']] :
      [['adult', '대인 1인 식대 (원)'], ['child', '소인 1인 식대 (원)'], ['guarantee', '보증인원 (명)']];
    editor(isPaid ? '지불 식대 기록' : '식대와 보증인원',
      fields.map(([key, label]) => key === 'guarantee'
        ? field(label, key, plan.mealSettings[key], 'required min="0" max="9999" step="1" inputmode="numeric"', 'number')
        : money(label, key, plan.mealSettings[key])).join(''),
      data => save({ ...plan, mealSettings: { ...plan.mealSettings, ...Object.fromEntries(fields.map(([key]) => [key, Number(value(data, key))])) } }, '식대 기록을 저장했어요.'));
  } else if (['task', 'budget', 'vendor', 'guest'].includes(action)) {
    recordEditor(action, id);
  } else if (action === 'invitation') {
    invitationEditor();
  } else if (action === 'copy-invitation') {
    void copyInvitation();
  } else if (action === 'demo' || action === 'exit-demo') {
    toggleDemo(action === 'demo');
  } else if (action === 'close') {
    dialog.close();
  } else if (action === 'reload-weather') {
    void loadWeather();
  } else if (action === 'reload-venues') {
    void loadVenues();
  } else if (action === 'estimate-preset') {
    const input = document.querySelector('#estimate-guests');
    input.value = id;
    updateVenueEstimates(input);
  } else if (action === 'save-venue-reference') {
    useVenueReference(id);
  } else if (action === 'jump-to-quotes') {
    const heading = document.querySelector('#quote-heading');
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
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
    const current = plan.vendorSelections;
    const compared = vendorCandidates().filter(vendor => current.includes(vendor.id));
    if (input.checked && compared.length >= 3) {
      input.checked = false;
      return;
    }
    const vendorSelections = input.checked ? [...current, id] : current.filter(selected => selected !== id);
    try {
      save({ ...plan, vendorSelections }, input.checked ? '비교 후보에 추가했어요.' : '비교 후보에서 뺐어요.');
      document.querySelector(`[data-action="compare"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    } catch (error) {
      input.checked = !input.checked;
      notify(error.message);
    }
  } else if (input.id === 'vendor-type') {
    filters.vendor = input.value;
    filters.vendorQuery = '';
    render();
    document.querySelector('#vendor-type').focus();
  } else if (input.id === 'guest-sheet-file') {
    void importGuestSheet(input);
  } else if (Object.hasOwn(guestFilters, input.id)) {
    filters[guestFilters[input.id]] = input.value;
    document.querySelector('#guest-results').innerHTML = guestList();
  }
});

document.addEventListener('input', event => {
  if (event.target.id === 'estimate-guests') {
    updateVenueEstimates(event.target);
  } else if (event.target.id === 'vendor-query') {
    filters.vendorQuery = event.target.value;
    const candidates = vendorCandidates();
    const compared = candidates.filter(vendor => plan.vendorSelections.includes(vendor.id));
    document.querySelector('#vendor-results').innerHTML = vendorList(candidates, compared);
  } else if (event.target.id === 'guest-query') {
    filters.guestQuery = event.target.value;
    document.querySelector('#guest-results').innerHTML = guestList();
  }
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (form.hasAttribute('aria-busy')) return;
  const data = new FormData(form);
  const buttons = [...form.querySelectorAll('button')];
  form.setAttribute('aria-busy', 'true');
  buttons.forEach(button => { button.disabled = true; });
  try {
    await submitEditor(data);
    dialog.close();
  } catch (error) {
    editorError(error);
  } finally {
    form.removeAttribute('aria-busy');
    buttons.forEach(button => { button.disabled = false; });
  }
});

dialog.addEventListener('cancel', event => {
  if (form.hasAttribute('aria-busy')) event.preventDefault();
});

dialog.addEventListener('close', () => {
  (dialogTrigger?.isConnected ? dialogTrigger : main).focus();
});

window.addEventListener('hashchange', () => {
  render();
  if (getRoute() === 'budget' && budgetFocusId) {
    const heading = main.querySelector(`[data-budget-id="${CSS.escape(budgetFocusId)}"] h2`);
    budgetFocusId = '';
    if (heading) {
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start' });
      return;
    }
  }
  if (location.hash !== '#main') {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
});
render();
