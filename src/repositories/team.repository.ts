/** Team & Tasks (Figma 237 – 241): staff, task board, attendance, approvals, incentives. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/team.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/team';
const {db, save} = mockDb('team', () => ({
  kpis: clone(M.MOCK_TEAM_KPIS),
  dash: clone(M.MOCK_DASH_KPIS),
  pending: clone(M.MOCK_PENDING),
  pendingCount: M.MOCK_PENDING_COUNT,
  staff: clone(M.MOCK_STAFF),
  tasks: clone(M.MOCK_TASKS),
  attendance: clone(M.MOCK_ATTENDANCE),
  records: clone(M.MOCK_RECORDS),
  scheme: clone(M.MOCK_INCENTIVE_SCHEME),
  seq: 200,
}));

export type TeamData = {
  kpis: M.TeamKpis;
  dash: typeof M.MOCK_DASH_KPIS;
  pending: typeof M.MOCK_PENDING;
  pendingCount: number;
  staff: M.Staff[];
  tasks: M.TeamTask[];
  attendance: M.Attendance[];
  review: M.ReviewItem[];
  records: M.ApprovalRecord[];
  roles: typeof M.MOCK_ROLE_SPLIT;
  taskStatus: typeof M.MOCK_TASK_STATUS;
  shiftStatus: typeof M.MOCK_SHIFT_STATUS;
  trend: typeof M.MOCK_TREND;
  weekBars: number[][];
  productivityBars: typeof M.MOCK_PRODUCTIVITY_BARS;
  prodKpis: typeof M.MOCK_PROD_KPIS;
  scheme: typeof M.MOCK_INCENTIVE_SCHEME;
};
export type NewTask = {owner: string; title: string; priority: M.Priority; sla: string};
export type NewMember = {name: string; role: string; shift: M.Staff['shift']; dept: string; phone: string};

const staffOf = (name: string) => db.staff.find(s => s.name === name);

export const teamRepository = {
  data: (): Promise<TeamData> =>
    isMockMode()
      ? mock({
          kpis: db.kpis,
          dash: db.dash,
          pending: db.pending,
          pendingCount: db.pendingCount,
          staff: db.staff,
          tasks: db.tasks,
          attendance: db.attendance,
          review: M.MOCK_REVIEW_QUEUE,
          records: db.records,
          roles: M.MOCK_ROLE_SPLIT,
          taskStatus: M.MOCK_TASK_STATUS,
          shiftStatus: M.MOCK_SHIFT_STATUS,
          trend: M.MOCK_TREND,
          weekBars: M.MOCK_WEEK_BARS,
          productivityBars: M.MOCK_PRODUCTIVITY_BARS,
          prodKpis: M.MOCK_PROD_KPIS,
          scheme: db.scheme,
        })
      : get<TeamData>(BASE),

  /** Assign a task to a staff member (lands in "Assigned" on the board). */
  createTask: async (t: NewTask): Promise<M.TeamTask> => {
    if (!isMockMode()) return post<M.TeamTask>(`${BASE}/tasks`, t);
    await wait(450);
    const s = staffOf(t.owner);
    if (!s) throw new Error('Select a staff member.');
    if (!t.title.trim()) throw new Error('Enter the task.');
    const task: M.TeamTask = {id: `TK-${++db.seq}`, title: t.title.trim(), owner: s.name, stage: 'Assigned', priority: t.priority, sla: t.sla, type: s.dept};
    db.tasks.unshift(task);
    s.assigned += 1;
    db.kpis.assigned += 1;
    db.kpis.pending += 1;
    if (t.priority === 'High' && /min/.test(t.sla)) db.kpis.risk += 1;
    db.dash.open += 1;
    db.pendingCount += 1;
    db.pending.unshift({task: task.title, who: s.name, priority: t.priority, due: t.sla});
    save();
    return clone(task);
  },

  /** Kanban move (button "Next" or drag between columns). */
  moveTask: async (id: string, stage: M.Stage): Promise<M.TeamTask> => {
    if (!isMockMode()) return post<M.TeamTask>(`${BASE}/tasks/${encodeURIComponent(id)}`, {stage}, 'PUT');
    await wait(250);
    const t = db.tasks.find(x => x.id === id);
    if (!t) throw new Error('Task not found.');
    const wasDone = t.stage === 'Completed';
    t.stage = stage;
    const done = stage === 'Completed';
    if (done !== wasDone) {
      const d = done ? 1 : -1;
      const s = staffOf(t.owner);
      if (s) s.completed = Math.max(0, s.completed + d);
      db.kpis.pending = Math.max(0, db.kpis.pending - d);
      db.dash.completed += d;
      db.dash.open = Math.max(0, db.dash.open - d);
    }
    save();
    return clone(t);
  },

  reassignTask: async (id: string, owner: string): Promise<M.TeamTask> => {
    if (!isMockMode()) return post<M.TeamTask>(`${BASE}/tasks/${encodeURIComponent(id)}/reassign`, {owner});
    await wait(400);
    const t = db.tasks.find(x => x.id === id);
    const to = staffOf(owner);
    if (!t) throw new Error('Task not found.');
    if (!to) throw new Error('Select a staff member.');
    if (to.name === t.owner) throw new Error(`${to.name} already owns this task.`);
    const from = staffOf(t.owner);
    if (from) from.assigned = Math.max(0, from.assigned - 1);
    to.assigned += 1;
    t.owner = to.name;
    save();
    return clone(t);
  },

  markAttendance: async (a: M.Attendance): Promise<M.Attendance> => {
    if (!isMockMode()) return post<M.Attendance>(`${BASE}/attendance`, a);
    await wait(350);
    if (!staffOf(a.name)) throw new Error('Select a staff member.');
    if (a.status !== 'Absent' && a.status !== 'On leave' && !/^\d{2}:\d{2}$/.test(a.checkIn)) throw new Error('Check-in must be HH:MM.');
    const row = {...a, checkIn: a.status === 'Absent' || a.status === 'On leave' ? '—' : a.checkIn};
    const i = db.attendance.findIndex(x => x.name === a.name);
    if (i >= 0) db.attendance[i] = row;
    else db.attendance.push(row);
    save();
    return clone(row);
  },

  addMember: async (m: NewMember): Promise<M.Staff> => {
    if (!isMockMode()) return post<M.Staff>(`${BASE}/members`, m);
    await wait(450);
    if (m.name.trim().length < 2) throw new Error('Enter the member’s name.');
    if (staffOf(m.name.trim())) throw new Error('A team member with this name already exists.');
    if (m.phone && !/^\+?[\d\s]{10,15}$/.test(m.phone)) throw new Error('Enter a valid phone number.');
    const s: M.Staff = {id: `ST-${String(db.staff.length + 1).padStart(2, '0')}`, name: m.name.trim(), role: m.role, shift: m.shift, dept: m.dept, assigned: 0, completed: 0, accuracy: 100, productivity: 0, phone: m.phone || '—', status: 'Active'};
    db.staff.push(s);
    db.dash.total += 1;
    db.kpis.active += 1;
    save();
    return clone(s);
  },

  decideRecord: async (ref: string, status: 'Approved' | 'Rejected'): Promise<M.ApprovalRecord> => {
    if (!isMockMode()) return post<M.ApprovalRecord>(`${BASE}/approvals/${encodeURIComponent(ref)}`, {status});
    await wait(400);
    const r = db.records.find(x => x.ref === ref);
    if (!r) throw new Error('Record not found.');
    r.status = status;
    save();
    return clone(r);
  },

  setIncentives: async (enabled: boolean): Promise<typeof M.MOCK_INCENTIVE_SCHEME> => {
    if (!isMockMode()) return post<typeof M.MOCK_INCENTIVE_SCHEME>(`${BASE}/incentives`, {enabled}, 'PUT');
    await wait(300);
    db.scheme.enabled = enabled;
    save();
    return clone(db.scheme);
  },
};
