import { ACTUAL_RSVP, dateValue, INVITATION_KINDS, RSVP, SIDES } from './model.js?v=20261209-guests';

// Columns only. Sample and source spreadsheet records are never bundled.
const columns = [
  ['side', '구분', '소속', '신랑/신부측', '신랑신부', '양가'],
  ['name', '이름', '성명', '하객 이름', '하객명', '하객'],
  ['group', '관계', '분류'],
  ['meeting', '청첩장 모임', '모임', '모임명', '청첩장 모임명'],
  ['meetingDate', '모임 날짜', '모임일', '모임일자', '날짜'],
  ['meetingPlace', '모임 장소', '장소'],
  ['invited', '청첩장 전달여부', '청첩장 전달', '전달 여부'],
  ['rsvp', '참석 여부', '참석', '참석 상태', '예상 참석 여부'],
  ['meals', '참석인원(대인)', '식사 인원', '인원', '하객 인원', '식권', '식권 수', '대인'],
  ['gift', '축의금', '축의금 (원)', '금액', '축의금액'],
  ['thanks', '답례 완료', '답례', '답례 여부', '답례품'],
  ['memo', '비고', '메모'],
  ['invitationKind', '청첩장', '청첩장 종류'],
  ['paperInvites', '종이청첩장 개수', '종이 청첩장 수'],
  ['children', '참석인원(소인)', '소인', '소인 식사 인원'],
  ['actualStatus', '실제참석여부', '실제 참석', '실제 참석 상태'],
  ['actualGuests', '실제참석인원', '실제 참석자 수'],
];

function labelKey(label) {
  return label.trim().replace(/[\s()·_]+/g, '').toLowerCase();
}

function parseRows(text, delimiter) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  let afterQuote = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        value += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
        afterQuote = true;
      } else {
        value += char;
      }
    } else if (char === delimiter || char === '\n' || char === '\r') {
      row.push(value.trim());
      value = '';
      afterQuote = false;
      if (char !== delimiter) {
        rows.push(row);
        row = [];
        if (char === '\r' && text[i + 1] === '\n') i += 1;
      }
    } else if (char === '"' && !value && !afterQuote) {
      quoted = true;
    } else if (char === '"' || (afterQuote && char.trim())) {
      throw new Error('따옴표 형식을 확인해 주세요.');
    } else {
      value += char;
    }
  }
  if (quoted) throw new Error('닫는 따옴표가 빠진 칸이 있어요.');
  if (value || row.length || afterQuote) rows.push([...row, value.trim()]);
  return rows;
}

function intValue(value, max, label) {
  if (!value) return 0;
  const normalized = value.replace(/[,\s원명]/g, '');
  const integer = Number(normalized);
  if (!/^\d+$/.test(normalized) || !Number.isSafeInteger(integer) || integer > max) {
    throw new Error(label + '에는 범위 안의 숫자를 입력해 주세요.');
  }
  return integer;
}

function yes(value, label) {
  const normalized = value.toLowerCase();
  if (['', 'false', '미완료', '미전달', '아니오', '아니요', 'n', 'x', '0', '×'].includes(normalized)) return false;
  if (['true', '완료', '전달', '예', 'y', 'o', '1', '✓', '○'].includes(normalized)) return true;
  throw new Error(label + '은 예 또는 아니오로 입력해 주세요.');
}

function sheetDate(value) {
  if (!value) return '';
  const match = /^(\d{4})[-./년]\s*(\d{1,2})[-./월]\s*(\d{1,2})[.일]?$/.exec(value);
  const date = match && [match[1], match[2].padStart(2, '0'), match[3].padStart(2, '0')].join('-');
  if (!date || !Number.isFinite(dateValue(date))) throw new Error('모임 날짜는 YYYY-MM-DD 형식으로 입력해 주세요.');
  return date;
}

export function parseGuestSheet(input) {
  const text = input.replace(/^\uFEFF/, '').trimEnd();
  const firstLine = text.split(/\r?\n/).find(line => line.trim()) || '';
  const delimiter = firstLine.includes('\t') ? '\t' : ',';
  const rows = parseRows(text, delimiter);
  const header = rows.findIndex(row => row.some(cell => columns[1].slice(1).map(labelKey).includes(labelKey(cell))));
  if (header < 0) throw new Error('이름 열이 있는 하객 양식을 사용해 주세요.');
  const keys = rows[header].map(cell => columns.find(column => column.slice(1).map(labelKey).includes(labelKey(cell)))?.[0]);
  const guests = [];
  for (let index = header + 1; index < rows.length; index += 1) {
    const row = rows[index];
    if (!row.some(Boolean)) continue;
    if (guests.length >= 2000) throw new Error('한 번에 최대 2,000명의 하객을 가져올 수 있어요.');
    const guest = Object.fromEntries(columns.map(([key]) => {
      const cell = row[keys.indexOf(key)] || '';
      return [key, /^'\s*[=+@-]/.test(cell) ? cell.slice(1) : cell];
    }));
    try {
      const { name, group, meeting, meetingPlace, memo } = guest;
      if (!name) throw new Error('이름을 입력해 주세요.');
      if (name.length > 80 || group.length > 40 || meeting.length > 60 || meetingPlace.length > 80 || memo.length > 500) {
        throw new Error('이름, 관계, 모임명, 장소 또는 비고가 너무 길어요.');
      }
      const side = { 신부: '신부측', 신랑: '신랑측', 양가: '공통' }[guest.side] || guest.side || '공통';
      const meals = intValue(guest.meals, 999, '대인 참석 인원');
      const children = intValue(guest.children, 999, '소인 참석 인원');
      const rsvp = guest.rsvp || (meals || children ? '참석' : '응답 대기');
      const invitationKind = new Map([['종이청첩장', '종이'], ['모바일청첩장', '모바일']]).get(labelKey(guest.invitationKind)) || guest.invitationKind || '미정';
      const actualStatus = new Map([['o', '참석'], ['x', '불참'], ['예', '참석'], ['아니오', '불참']]).get(guest.actualStatus.toLowerCase()) || guest.actualStatus || '미기록';
      if (!SIDES.includes(side)) throw new Error('구분은 신부측, 신랑측, 공통 중 하나로 입력해 주세요.');
      if (!RSVP.includes(rsvp)) throw new Error('참석 여부는 참석, 불참, 응답 대기 중 하나로 입력해 주세요.');
      if (!INVITATION_KINDS.includes(invitationKind)) throw new Error('청첩장 종류는 종이, 모바일, 둘 다, 미정 중 하나로 입력해 주세요.');
      if (!ACTUAL_RSVP.includes(actualStatus)) throw new Error('실제 참석 여부는 참석, 불참, 미기록 중 하나로 입력해 주세요.');
      guests.push({
        name, side, group: group || '미분류', meeting, meetingPlace, memo,
        meetingDate: sheetDate(guest.meetingDate), rsvp,
        invited: yes(guest.invited, '청첩장 전달'), thanks: yes(guest.thanks, '답례 완료'),
        meals, children, gift: intValue(guest.gift, 9999999999, '축의금'), invitationKind, actualStatus,
        paperInvites: guest.paperInvites ? intValue(guest.paperInvites, 999, '종이 청첩장 수') : null,
        actualGuests: guest.actualGuests ? intValue(guest.actualGuests, 999, '실제 참석 인원') : null,
      });
    } catch (error) {
      throw new Error(`${index + 1}행 · ${error.message}`);
    }
  }
  if (!guests.length) throw new Error('가져올 하객 행이 없어요.');
  return guests;
}

function cell(value) {
  const text = String(value ?? '');
  const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function guestSheet(guests = []) {
  const rows = [columns.map(([, heading]) => heading)];
  for (const guest of guests) {
    rows.push(columns.map(([key]) => {
      const value = guest[key];
      return typeof value === 'boolean' ? (value ? '예' : '아니오') : value;
    }));
  }
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

export function guestSheetKey(guest) {
  const normalized = { children: 0, invitationKind: '미정', actualStatus: '미기록', ...guest };
  return JSON.stringify(columns.map(([name]) => normalized[name] ?? ''));
}
