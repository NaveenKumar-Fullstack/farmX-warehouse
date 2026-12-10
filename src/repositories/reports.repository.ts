/** Planning & Reports: forecasts, report analytics and custom / scheduled report distribution. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/reports.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/reports';
const {db, save} = mockDb('reports', () => ({schedules: clone(M.MOCK_SCHEDULES), seq: 104}));

export type ReportsData = {
  planItems: typeof M.MOCK_PLAN_ITEMS;
  rows: typeof M.MOCK_REPORT_ROWS;
  forecast: Record<string, number[]>;
  days: string[];
  throughput: [number, number][];
  fillRate: number;
  eta: number[];
  inventoryTrend: number[];
  scores: typeof M.MOCK_SCORES;
  options: typeof M.MOCK_REPORT_OPTIONS;
  schedules: M.ReportSchedule[];
};
export type NewSchedule = {type: string; frequency: string; warehouse: string; recipient: string};

const nextRun = (f: string) => (f === 'Daily' ? 'Tomorrow, 07:00' : f === 'Weekly' ? 'Mon, 07:00' : '1st of month, 07:00');

export const reportsRepository = {
  data: (): Promise<ReportsData> =>
    isMockMode()
      ? mock({planItems: M.MOCK_PLAN_ITEMS, rows: M.MOCK_REPORT_ROWS, forecast: M.MOCK_FORECAST, days: M.MOCK_DAYS, throughput: M.MOCK_THROUGHPUT, fillRate: M.MOCK_FILL_RATE, eta: M.MOCK_ETA, inventoryTrend: M.MOCK_INVENTORY_TREND, scores: M.MOCK_SCORES, options: M.MOCK_REPORT_OPTIONS, schedules: db.schedules})
      : get<ReportsData>(BASE),
  saveSchedule: async (s: NewSchedule): Promise<M.ReportSchedule> => {
    if (!isMockMode()) return post<M.ReportSchedule>(`${BASE}/schedules`, s);
    await wait(450);
    if (!s.recipient.trim()) throw new Error('Enter a recipient role.');
    const dup = db.schedules.find(x => x.type === s.type && x.frequency === s.frequency && x.warehouse === s.warehouse && x.recipient === s.recipient.trim());
    if (dup) throw new Error(`Already scheduled as ${dup.id}.`);
    const row: M.ReportSchedule = {id: `RS-${++db.seq}`, ...s, recipient: s.recipient.trim(), next: nextRun(s.frequency)};
    db.schedules.unshift(row);
    save();
    return clone(row);
  },
  removeSchedule: async (id: string): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/schedules/${encodeURIComponent(id)}`, {}, 'DELETE');
    await wait(300);
    db.schedules = db.schedules.filter(x => x.id !== id);
    save();
  },
};
