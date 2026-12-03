import { httpError } from '../utils/httpError.js';

const dayMilliseconds = 24 * 60 * 60 * 1000;

export function parseDateOnly(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

export function dateOnlyString(value) {
  return value.toISOString().slice(0, 10);
}

export function utcToday(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function indiaToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)));
}

export function getFinancialYearRange(date, startMonth) {
  const year = date.getUTCMonth() + 1 < startMonth
    ? date.getUTCFullYear() - 1
    : date.getUTCFullYear();
  const start = new Date(Date.UTC(year, startMonth - 1, 1));
  const end = new Date(Date.UTC(year + 1, startMonth - 1, 0));
  return { start, end };
}

export function calculateLeaveUnits(startDate, endDate, holidayDates, halfDayDate = null) {
  const totalCalendarDays = Math.floor((endDate - startDate) / dayMilliseconds) + 1;
  let excludedWeekendDays = 0;
  let excludedHolidayDays = 0;

  for (let offset = 0; offset < totalCalendarDays; offset += 1) {
    const date = new Date(startDate.getTime() + offset * dayMilliseconds);
    const weekday = date.getUTCDay();
    if (weekday === 0 || weekday === 6) {
      excludedWeekendDays += 1;
    } else if (holidayDates.has(dateOnlyString(date))) {
      excludedHolidayDays += 1;
    }
  }

  const workingDays = totalCalendarDays - excludedWeekendDays - excludedHolidayDays;
  if (workingDays < 1) {
    throw httpError(400, 'The selected dates do not include a working day');
  }
  const selectedHalfDay = halfDayDate === true
    ? startDate
    : typeof halfDayDate === 'string'
      ? parseDateOnly(halfDayDate)
      : null;
  if (selectedHalfDay) {
    if (workingDays > 2) {
      throw httpError(400, 'A request with a half-day portion can include at most two working days');
    }
    const selectedDateString = dateOnlyString(selectedHalfDay);
    if (selectedHalfDay < startDate || selectedHalfDay > endDate
      || selectedHalfDay.getUTCDay() === 0 || selectedHalfDay.getUTCDay() === 6
      || holidayDates.has(selectedDateString)) {
      throw httpError(400, 'The half-day portion must be on a working day within the request dates');
    }
  }

  return {
    totalCalendarDays,
    excludedWeekendDays,
    excludedHolidayDays,
    workingDays,
    requestedHalfDayUnits: selectedHalfDay ? workingDays * 2 - 1 : workingDays * 2,
  };
}

export function selectApplicablePolicy(policies, employee) {
  const rank = {
    employee_group: 4,
    department: 3,
    branch: 2,
    organization: 1,
  };
  const applicable = policies.filter((policy) => {
    if (policy.scope === 'employee_group') {
      return employee.employeeGroupId
        && policy.employeeGroupId.toString() === employee.employeeGroupId.toString();
    }
    if (policy.scope === 'department') {
      return employee.departmentId
        && policy.departmentId.toString() === employee.departmentId.toString();
    }
    if (policy.scope === 'branch') {
      return employee.branchId
        && policy.branchId.toString() === employee.branchId.toString();
    }
    return policy.scope === 'organization';
  });

  applicable.sort((first, second) => (
    rank[second.scope] - rank[first.scope]
    || second.effectiveFrom.getTime() - first.effectiveFrom.getTime()
  ));
  return applicable[0] ?? null;
}

export function calculateAccruedHalfDayUnits(policy, financialYearStart, asOfDate) {
  if (policy.accrualFrequency === 'none' || policy.annualAllocationHalfDayUnits === 0) {
    return 0;
  }

  const effectiveStart = policy.effectiveFrom > financialYearStart
    ? policy.effectiveFrom
    : financialYearStart;
  if (asOfDate < effectiveStart) return 0;
  if (policy.accrualFrequency === 'annual') return policy.annualAllocationHalfDayUnits;

  let completedMonths = (asOfDate.getUTCFullYear() - effectiveStart.getUTCFullYear()) * 12
    + asOfDate.getUTCMonth() - effectiveStart.getUTCMonth();
  if (asOfDate.getUTCDate() < effectiveStart.getUTCDate()) {
    completedMonths -= 1;
  }
  const elapsedMonths = Math.min(12, Math.max(0, completedMonths));
  return Math.floor((policy.annualAllocationHalfDayUnits * elapsedMonths) / 12);
}

export function calendarDaysBetween(startDate, endDate) {
  return Math.floor((utcToday(endDate) - utcToday(startDate)) / dayMilliseconds);
}
