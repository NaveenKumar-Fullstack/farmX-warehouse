/**
 * Module 13 Team & Tasks (Prompt 13). Warehouse-scoped staff routes under /v1/admin/warehouses/:id
 * (team W2.06, roles, calendar & shifts W2.09) plus the D-78 team-work routes, which live in
 * `command.repository` (shared with Prompt 01's Action Center and Assign Team Task wizard) and are
 * re-exported here. Writes send an Idempotency-Key; version-checked writes send expectedVersion.
 */
import {op, opPath} from '@/api/op';
import {uploadFile} from '@/api/upload';
import {commandRepository} from './command.repository';

export type {ApprovalRow, InboxStatus, InboxSubject, MyStats, MyTask, MyTasks, TeamSummary, TeamTask, TeamTaskFilter, TeamTaskInput, TeamTaskPriority, TeamTaskRow, TeamTaskStatus, TeamTaskType} from './command.repository';
export {REASSIGN_KEY} from './command.repository';
export type {Operator} from './dashboard.repository';
import {dashboardRepository} from './dashboard.repository';

type Sig = {signal?: AbortSignal};
type W = {idempotencyKey: string};

export const WORK_AREAS = ['RECEIVING', 'STORAGE', 'PICKING', 'DISPATCH'] as const;
export type WorkArea = (typeof WORK_AREAS)[number];
export const DOC_TYPES = ['ID_PROOF', 'ADDRESS_PROOF', 'PHOTO'] as const;
export type StaffDocType = (typeof DOC_TYPES)[number];

export interface TeamMember {
  userId: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  roles: {roleId: string; roleKey: string; roleName: string}[];
  /** Empty = all areas. */
  workAreas: string[];
  jobTitle: string | null;
  shiftId: string | null;
  documentStatus: 'COMPLETE' | 'PENDING';
  documents: {docType: string; uploadedAt: string}[];
  status: 'ACTIVE' | 'INACTIVE';
  accountStatus: 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'UNKNOWN';
}
export interface MemberDocument {
  docType: string;
  url: string | null;
  uploadedAt?: string;
  mime?: string;
  fileName?: string | null;
}
export interface RoleTemplate {
  id: string;
  key: string;
  name: string;
  description: string | null;
  permissions: string[];
  usage: {staffCount: number; warehouseCount: number};
  modules: Record<string, boolean>;
}
export interface RoleCatalog {
  editable: false;
  editInCentralConsole: boolean;
  moduleCatalog: {module: string; label: string; permissions: string[]}[];
  roles: RoleTemplate[];
}
export interface MemberInput {
  fullName: string;
  email: string;
  phone?: string | null;
  roleId: string;
  workAreas?: string[];
  shiftId?: string | null;
  jobTitle?: string | null;
}
export type MemberPatch = Partial<Pick<MemberInput, 'phone' | 'workAreas' | 'shiftId' | 'jobTitle' | 'roleId'>> & {reason?: string};

export interface Shift {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  overnight: boolean;
  breakStartsAt: string | null;
  breakEndsAt: string | null;
  isoDays: number[];
  teamName: string | null;
  dockDoorIds: string[];
  status: 'ACTIVE' | 'INACTIVE' | string;
  version: number;
}
export interface Holiday {
  id: string;
  date: string;
  name: string;
  reason: string | null;
  mode: 'CLOSED' | 'LIMITED';
  limitedFrom: string | null;
  limitedTo: string | null;
}
export interface DayHours {
  isoDay: number;
  isOpen: boolean;
  opensAt: string | null;
  closesAt: string | null;
}
export type CutoffType = 'SAME_DAY_STANDARD' | 'SAME_DAY_COLD' | 'NEXT_DAY';
export interface WarehouseCalendar {
  warehouseId: string;
  timezone: string;
  today: {date: string; isoDay: number; isOpen: boolean; opensAt: string | null; closesAt: string | null; holiday: Holiday | null; activeShifts: number; shiftNames: string[]};
  operatingHours: DayHours[];
  cutoffs: {type: CutoffType; cutoffTime: string | null}[];
  shifts: Shift[];
  holidays: Holiday[];
  upcomingHolidays: {count: number; next: Holiday | null};
}
export type ShiftInput = Omit<Shift, 'id' | 'version' | 'status' | 'teamName' | 'dockDoorIds'> & {teamName?: string | null; status?: 'ACTIVE' | 'INACTIVE'};
export type HolidayInput = Omit<Holiday, 'id'>;

export const teamRepository = {
  // ── D-78 team work (shared with Prompt 01) ──
  ...commandRepository,
  operators: (f: {warehouseId: string; onShift?: boolean; q?: string}, o: Sig = {}) => dashboardRepository.operators(f, o),

  // ── members (W2.06) ──
  members: (id: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/team').call<TeamMember[]>({params: {id}, signal: o.signal}),
  roles: (o: Sig = {}) => op('GET /v1/admin/warehouses/team/roles').call<RoleCatalog>({signal: o.signal}),
  addMember: (id: string, body: MemberInput, w: W) => op('POST /v1/admin/warehouses/{id}/team').call<TeamMember>({params: {id}, body, ...w}),
  updateMember: (id: string, userId: string, body: MemberPatch, w: W) => op('PATCH /v1/admin/warehouses/{id}/team/{userId}').call<TeamMember>({params: {id, userId}, body, ...w}),
  removeMember: (id: string, userId: string, reason: string, w: W) => op('DELETE /v1/admin/warehouses/{id}/team/{userId}').call<TeamMember>({params: {id, userId}, body: {reason}, ...w}),
  resendInvite: (id: string, userId: string, w: W) => op('POST /v1/admin/warehouses/{id}/team/{userId}/resend-invite').call<{invitationSent: boolean}>({params: {id, userId}, ...w}),
  memberDocuments: (id: string, userId: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/team/{userId}/documents').call<MemberDocument[]>({params: {id, userId}, signal: o.signal}),
  /** Upload a private staff document (purpose staff_document) and attach its receipt. */
  attachDocument: async (id: string, userId: string, docType: StaffDocType, file: File, w: W) => {
    const {receipt} = await uploadFile<{receipt: string}>(`${opPath('POST /v1/upload')}?purpose=staff_document`, file);
    return op('PUT /v1/admin/warehouses/{id}/team/{userId}/documents').call<TeamMember>({params: {id, userId}, body: {docType, receipt}, ...w});
  },

  // ── calendar & shifts (W2.09) ──
  calendar: (id: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/calendar').call<WarehouseCalendar>({params: {id}, signal: o.signal}),
  createShift: (id: string, body: ShiftInput, w: W) => op('POST /v1/admin/warehouses/{id}/shifts').call<Shift>({params: {id}, body, ...w}),
  updateShift: (id: string, shiftId: string, body: Partial<ShiftInput> & {expectedVersion: number}, w: W) => op('PATCH /v1/admin/warehouses/{id}/shifts/{shiftId}').call<Shift>({params: {id, shiftId}, body, ...w}),
  deleteShift: (id: string, shiftId: string, w: W) => op('DELETE /v1/admin/warehouses/{id}/shifts/{shiftId}').call<void>({params: {id, shiftId}, ...w}),
  setHours: (id: string, days: DayHours[], w: W) => op('PUT /v1/admin/warehouses/{id}/operating-hours').call<WarehouseCalendar>({params: {id}, body: {days}, ...w}),
  setCutoffs: (id: string, cutoffs: {type: CutoffType; cutoffTime: string | null}[], w: W) => op('PUT /v1/admin/warehouses/{id}/cutoffs').call<WarehouseCalendar>({params: {id}, body: {cutoffs}, ...w}),
  createHoliday: (id: string, body: HolidayInput, w: W) => op('POST /v1/admin/warehouses/{id}/holidays').call<Holiday>({params: {id}, body, ...w}),
  updateHoliday: (id: string, holidayId: string, body: Partial<HolidayInput>, w: W) => op('PATCH /v1/admin/warehouses/{id}/holidays/{holidayId}').call<Holiday>({params: {id, holidayId}, body, ...w}),
  deleteHoliday: (id: string, holidayId: string, w: W) => op('DELETE /v1/admin/warehouses/{id}/holidays/{holidayId}').call<void>({params: {id, holidayId}, ...w}),
};
