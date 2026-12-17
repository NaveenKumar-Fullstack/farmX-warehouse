/**
 * PROMPT 02A gate: dock scheduling (W5.11) and visitors & security (W5.13).
 * Shapes from warehouse-service gate.appointments.service.ts, gate.security.service.ts,
 * gate.asn.service.ts (ASN list rows), gate.shipments.service.ts (open POs) and gate.validation.ts.
 * Reads need gate.view. Appointment writes need gate.operate; visitor / outward create, visitor moves,
 * outward exit and check create need gate.security; outward authorize / reject and check resolve need
 * gate.approve (maker != checker is enforced by the backend). Every write sends an Idempotency-Key.
 */
import {op} from '@/api/op';
import type {Page} from '@/api/types';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;

/** Local YYYY-MM-DD of a date (the backend reads local warehouse days). */
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ── dock appointments ──
export const APPT_STATUSES = ['CONFIRMED', 'EXPECTED', 'DELAYED', 'IN_USE', 'DONE', 'CANCELLED'] as const;
export type ApptStatus = (typeof APPT_STATUSES)[number];
export const STORAGE_CLASSES = ['AMB', 'AMB_CTL', 'CC_REF', 'CC_FRZ', 'HAZ'] as const;
export type StorageClass = (typeof STORAGE_CLASSES)[number];
export const PRIORITIES = ['HIGH', 'NORMAL', 'LOW'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface ApptSummary {
  date: string;
  todaySlots: {value: number; confirmed: number};
  booked: {value: number; caption: string};
  available: {value: number; caption: string};
  delayed: {value: number; caption: string};
}
export type SlotDoorStatus = 'AVAILABLE' | 'OVERRUN' | 'CONFIRMED' | 'BOOKED';
export interface ApptSlots {
  date: string;
  slotMinutes: number;
  slots: {
    time: string;
    start: string;
    end: string;
    status: 'AVAILABLE' | 'BOOKED';
    label: string;
    freeDoors: number;
    doors: {dockDoorId: string; code: string; status: SlotDoorStatus; bookingId: string | null; refNo: string | null}[];
  }[];
}
export type BayStatus = 'IN_USE' | 'AVAILABLE' | 'CONFIRMED' | 'BOOKED';
export interface Bay {
  id: string;
  code: string;
  name: string | null;
  description: string | null;
  status: BayStatus;
  statusLabel: string;
  bookingsToday: number;
}
export interface ApptRow {
  id: string;
  vehicleRegNo: string | null;
  vehicleDisplay: string | null;
  asnRef: string | null;
  skuCount: number | null;
  units: number | null;
  unloadMinutes: number;
  storageClass: StorageClass | null;
  priority: Priority;
  time: string;
  plannedStart: string;
  plannedEnd: string;
  vendor: {id: string; code: string | null; name: string | null} | null;
  ref: string;
  inboundShipmentId: string | null;
  asnId: string | null;
  dock: {id: string; code: string};
  status: ApptStatus;
  statusLabel: string;
  action: 'RESCHEDULE' | 'VIEW';
}
/** Single appointment (book / get / reschedule / confirm / cancel answer). */
export interface Appointment {
  id: string;
  dock: {id: string; code: string};
  plannedStart: string;
  plannedEnd: string;
  ref: string;
  vendorId: string | null;
  inboundShipmentId: string | null;
  asnId: string | null;
  confirmedAt: string | null;
  unloadMinutes: number;
  storageClass: StorageClass | null;
  priority: Priority;
  status: ApptStatus;
  statusLabel: string;
}
export type ApptListFilter = {warehouseId: string; date?: string; from?: string; to?: string; page?: number; limit?: number};
export interface BookInput {
  warehouseId: string;
  vendorId: string;
  restockRequestId?: string | null;
  asnId?: string | null;
  slotStart: string;
  dockDoorId: string;
  loadQty?: number | null;
  unloadMinutes?: number | null;
  storageClass?: StorageClass | null;
  priority?: Priority | null;
}

// ── pickers for booking (read only) ──
export interface AsnOption {
  id: string;
  asnRef: string;
  vendor: {id: string; name: string | null};
  restockRequestId: string | null;
  poRef: string | null;
  vehicleDisplay: string | null;
  etaAt: string;
  arrivalWindow: string;
  expectedUnits: number;
  dockBookingId: string | null;
  status: string;
  statusLabel: string;
}
export interface PoOption {
  id: string;
  requestNo: string;
  poNo: string | null;
  status: string;
  remainingQty: number;
  vendor: {id: string; code: string | null; name: string | null} | null;
  requiredBy: string;
}

// ── visitors & security ──
export const VISITOR_STATUSES = ['PENDING', 'ON_SITE', 'CHECKED_OUT', 'DENIED'] as const;
export type VisitorStatus = (typeof VISITOR_STATUSES)[number];
export const OUTWARD_STATUSES = ['PENDING_AUTH', 'AUTHORIZED', 'EXITED', 'REJECTED'] as const;
export type OutwardStatus = (typeof OUTWARD_STATUSES)[number];
export type CheckValue = 'PASS' | 'FAIL' | 'NA';
export type CheckSubject = 'ENTRY' | 'VISITOR' | 'OUTWARD';

export interface SecuritySummary {
  date: string;
  visitorsToday: {value: number; caption: string};
  onSite: {value: number; caption: string};
  outwardMaterial: {value: number; caption: string};
  securityHolds: {value: number; caption: string};
}
export interface Visitor {
  id: string;
  visitorNo: string;
  name: string;
  /** Masked in lists, full on GET /visitors/{id} and write answers. */
  mobile: string | null;
  company: string | null;
  purpose: string;
  host: string | null;
  hostUserId: string | null;
  gateEntryId: string | null;
  status: VisitorStatus;
  statusLabel: string;
  action: 'CHECK' | 'VIEW';
  entryAt: string | null;
  exitAt: string | null;
  anonymized: boolean;
  createdAt: string;
  version: number;
}
export interface VisitorInput {
  warehouseId: string;
  name: string;
  mobile?: string | null;
  company?: string | null;
  purpose: string;
  hostLabel?: string | null;
  checkIn?: boolean;
}
export interface OutwardMaterial {
  id: string;
  omNo: string;
  material: string;
  qty: number;
  unit: string;
  quantityLabel: string;
  vehicleRegNo: string | null;
  vehicleDisplay: string | null;
  receiver: string | null;
  remarks: string | null;
  status: OutwardStatus;
  statusLabel: string;
  createdBy: string | null;
  authorizedBy: string | null;
  authorizedAt: string | null;
  exitedAt: string | null;
  createdAt: string;
  version: number;
}
export interface OutwardInput {
  warehouseId: string;
  material: string;
  qty: number;
  unit: string;
  vehicleRegNo?: string | null;
  receiver?: string | null;
  remarks?: string | null;
}
export interface SecurityCheck {
  id: string;
  subjectType: CheckSubject;
  subjectId: string;
  subjectRef: string;
  title: string;
  summary: string;
  identityCheck: CheckValue;
  plateCheck: CheckValue;
  outwardCheck: CheckValue;
  source: string;
  reason: string | null;
  remarks: string | null;
  result: 'CLEAR' | 'HOLD';
  status: 'PENDING' | 'RESOLVED' | 'VERIFIED';
  statusLabel: string;
  createdAt: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
}
export interface CheckInput {
  warehouseId: string;
  subjectType: CheckSubject;
  subjectId: string;
  identityCheck?: CheckValue;
  plateCheck?: CheckValue;
  outwardCheck?: CheckValue;
  remarks?: string | null;
}

export const gateYardRepository = {
  // ── dock appointments (W5.11) ──
  apptSummary: (warehouseId: string, date: string | undefined, o: Sig = {}) =>
    op('GET /v1/wms/gate/appointments/summary').call<ApptSummary>({query: q({warehouseId, date}), signal: o.signal}),
  apptSlots: (warehouseId: string, date: string | undefined, o: Sig = {}) =>
    op('GET /v1/wms/gate/appointments/slots').call<ApptSlots>({query: q({warehouseId, date}), signal: o.signal}),
  bays: (warehouseId: string, date: string | undefined, o: Sig = {}) =>
    op('GET /v1/wms/gate/appointments/bays').call<Bay[]>({query: q({warehouseId, date}), signal: o.signal}),
  /** One day (`date`) or a `from`–`to` range (at most 62 days); with `page`, meta.total. */
  appointments: (f: ApptListFilter, o: Sig = {}): Promise<Page<ApptRow>> =>
    op('GET /v1/wms/gate/appointments').page<ApptRow>({query: q(f), signal: o.signal}),
  /** Every appointment of a range (month calendar): numbered pages of 100, at most 10 pages. */
  appointmentsInRange: async (warehouseId: string, from: string, to: string, o: Sig = {}): Promise<ApptRow[]> => {
    const out: ApptRow[] = [];
    for (let page = 1; page <= 10; page++) {
      const p = await gateYardRepository.appointments({warehouseId, from, to, page, limit: 100}, o);
      out.push(...p.items);
      if (p.items.length < 100 || (typeof p.meta.total === 'number' && out.length >= p.meta.total)) break;
    }
    return out;
  },
  appointment: (id: string, warehouseId: string, o: Sig = {}) =>
    op('GET /v1/wms/gate/appointments/{id}').call<Appointment>({params: {id}, query: {warehouseId}, signal: o.signal}),
  book: (body: BookInput, idempotencyKey: string) => op('POST /v1/wms/gate/appointments').call<Appointment>({body: q(body), idempotencyKey}),
  reschedule: (id: string, body: {warehouseId: string; slotStart: string; dockDoorId?: string | null}, idempotencyKey: string) =>
    op('PATCH /v1/wms/gate/appointments/{id}').call<Appointment>({params: {id}, body, idempotencyKey}),
  confirm: (id: string, warehouseId: string, idempotencyKey: string) =>
    op('POST /v1/wms/gate/appointments/{id}/confirm').call<Appointment>({params: {id}, body: {warehouseId}, idempotencyKey}),
  cancel: (id: string, warehouseId: string, reason: string, idempotencyKey: string) =>
    op('POST /v1/wms/gate/appointments/{id}/cancel').call<Appointment>({params: {id}, body: {warehouseId, reason}, idempotencyKey}),

  // ── booking pickers (read only) ──
  asns: (f: {warehouseId: string; tab?: 'EXPECTED' | 'VERIFIED'; q?: string; limit?: number}, o: Sig = {}): Promise<Page<AsnOption>> =>
    op('GET /v1/wms/gate/asns').page<AsnOption>({query: q(f), signal: o.signal}),
  /** Open procurement POs of the warehouse (plain array, no paging). */
  purchaseOrders: (f: {warehouseId: string; vendorId?: string; q?: string; limit?: number}, o: Sig = {}) =>
    op('GET /v1/wms/gate/purchase-orders').call<PoOption[]>({query: q(f), signal: o.signal}),

  // ── visitors & security (W5.13) ──
  securitySummary: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/gate/security/summary').call<SecuritySummary>({query: {warehouseId}, signal: o.signal}),
  visitors: (f: {warehouseId: string; status?: VisitorStatus; date?: string; q?: string; cursor?: string; limit?: number}, o: Sig = {}): Promise<Page<Visitor>> =>
    op('GET /v1/wms/gate/visitors').page<Visitor>({query: q(f), signal: o.signal}),
  visitor: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/visitors/{id}').call<Visitor>({params: {id}, signal: o.signal}),
  createVisitor: (body: VisitorInput, idempotencyKey: string) => op('POST /v1/wms/gate/visitors').call<Visitor>({body: q(body), idempotencyKey}),
  checkInVisitor: (id: string, idempotencyKey: string) => op('POST /v1/wms/gate/visitors/{id}/check-in').call<Visitor>({params: {id}, body: {}, idempotencyKey}),
  checkOutVisitor: (id: string, idempotencyKey: string) => op('POST /v1/wms/gate/visitors/{id}/check-out').call<Visitor>({params: {id}, body: {}, idempotencyKey}),
  denyVisitor: (id: string, idempotencyKey: string) => op('POST /v1/wms/gate/visitors/{id}/deny').call<Visitor>({params: {id}, body: {}, idempotencyKey}),

  outward: (f: {warehouseId: string; status?: OutwardStatus; date?: string; cursor?: string; limit?: number}, o: Sig = {}): Promise<Page<OutwardMaterial>> =>
    op('GET /v1/wms/gate/outward-materials').page<OutwardMaterial>({query: q(f), signal: o.signal}),
  createOutward: (body: OutwardInput, idempotencyKey: string) => op('POST /v1/wms/gate/outward-materials').call<OutwardMaterial>({body: q(body), idempotencyKey}),
  /** Checker step (gate.approve); the backend refuses the person who recorded it. */
  authorizeOutward: (id: string, note: string | null, idempotencyKey: string) =>
    op('POST /v1/wms/gate/outward-materials/{id}/authorize').call<OutwardMaterial>({params: {id}, body: q({note}), idempotencyKey}),
  rejectOutward: (id: string, note: string | null, idempotencyKey: string) =>
    op('POST /v1/wms/gate/outward-materials/{id}/reject').call<OutwardMaterial>({params: {id}, body: q({note}), idempotencyKey}),
  exitOutward: (id: string, note: string | null, idempotencyKey: string) =>
    op('POST /v1/wms/gate/outward-materials/{id}/exit').call<OutwardMaterial>({params: {id}, body: q({note}), idempotencyKey}),

  checks: (f: {warehouseId: string; result?: 'CLEAR' | 'HOLD'; open?: boolean; cursor?: string; limit?: number}, o: Sig = {}): Promise<Page<SecurityCheck>> =>
    op('GET /v1/wms/gate/security-checks').page<SecurityCheck>({query: q(f), signal: o.signal}),
  createCheck: (body: CheckInput, idempotencyKey: string) => op('POST /v1/wms/gate/security-checks').call<SecurityCheck>({body: q(body), idempotencyKey}),
  resolveCheck: (id: string, body: {note: string; deny?: boolean}, idempotencyKey: string) =>
    op('POST /v1/wms/gate/security-checks/{id}/resolve').call<SecurityCheck>({params: {id}, body, idempotencyKey}),
};
