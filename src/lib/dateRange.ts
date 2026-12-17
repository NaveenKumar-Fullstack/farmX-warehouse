/**
 * Dashboard date ranges → the `from` / `to` (YYYY-MM-DD, IST) and `date` query params the backend
 * takes. Replaces the fixed Figma dates.
 */
export const RANGE_IDS = ['today', 'week', 'month', 'last-month'] as const;
export type RangeId = (typeof RANGE_IDS)[number];
export const DAY_IDS = ['today', 'yesterday', 'week'] as const;
export type DayId = (typeof DAY_IDS)[number];

const IST = 'Asia/Kolkata';
/** Today in IST as YYYY-MM-DD. */
export const istToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', {timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit'}).format(now);
const parse = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => ymd(new Date(parse(day).getTime() + n * 86_400_000));

export interface Period {
  from: string;
  to: string;
}

/** The IST days a range covers (both ends included). */
export function rangeDates(range: RangeId, now = new Date()): Period {
  const t = istToday(now);
  if (range === 'today') return {from: t, to: t};
  if (range === 'week') return {from: addDays(t, -6), to: t};
  const first = `${t.slice(0, 8)}01`;
  if (range === 'month') return {from: first, to: t};
  const lastOfPrev = addDays(first, -1);
  return {from: `${lastOfPrev.slice(0, 8)}01`, to: lastOfPrev};
}

/** Day switch (Today / Yesterday / Last 7 days) → a period. */
export function dayDates(day: DayId, now = new Date()): Period {
  const t = istToday(now);
  if (day === 'today') return {from: t, to: t};
  if (day === 'yesterday') return {from: addDays(t, -1), to: addDays(t, -1)};
  return {from: addDays(t, -6), to: t};
}

const fmt = (day: string) => parse(day).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC'});
export const periodLabel = (p: Period) => (p.from === p.to ? fmt(p.from) : `${fmt(p.from)} – ${fmt(p.to)}`);

export const RANGE_LABEL: Record<RangeId, string> = {today: 'Today', week: 'This Week', month: 'This Month', 'last-month': 'Last Month'};
export const DAY_LABEL: Record<DayId, string> = {today: 'Today', yesterday: 'Yesterday', week: 'Last 7 days'};

/** Options for the range dropdowns, with the real dates as the hint. */
export const rangeOptions = () => RANGE_IDS.map(id => ({id, label: RANGE_LABEL[id], hint: periodLabel(rangeDates(id))}));
export const dayOptions = () => DAY_IDS.map(id => ({id, label: DAY_LABEL[id]}));
