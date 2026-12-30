/**
 * Canonical date helpers using YYYY-MM-DD and YYYY-MM strings
 * to eliminate UTC vs local timezone off-by-one bugs.
 */
export function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthStr() {
  return getTodayStr().slice(0, 7);
}

export function isValidDateStr(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isValidMonthStr(value) {
  if (!/^\d{4}-\d{2}$/.test(value || '')) return false;
  const m = Number(value.slice(5, 7));
  return m >= 1 && m <= 12;
}

export function getMonthDateRange(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    startDate: `${monthStr}-01`,
    endDate: `${monthStr}-${String(lastDay).padStart(2, '0')}`,
    daysInMonth: lastDay,
  };
}

export function listMonthsBetween(startMonth, endMonth) {
  if (!isValidMonthStr(startMonth) || !isValidMonthStr(endMonth) || startMonth > endMonth) {
    return [];
  }
  const result = [];
  let [y, m] = startMonth.split('-').map(Number);
  const [ey, em] = endMonth.split('-').map(Number);
  while (y < ey || (y === ey && m <= em)) {
    result.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    if (result.length > 60) break;
  }
  return result;
}
