/**
 * Dispatch execution (07.12 – 07.15): trips, scan-out, custody confirmation, depart, live tracking,
 * outward gate link and proof of delivery. Warehouse routes are contract op keys. `/v1/logistics/*`
 * (driver app side: custody, visits, cold chain) is not in the generated WMS contract, so those
 * calls use the shared client on the same proxy.
 */
import {api} from '@/api/client';
import {op} from '@/api/op';
import type {Page, Query} from '@/api/types';
import type {ShipmentStatus} from './fulfilment-flow.types';

type Sig = AbortSignal | undefined;
const clean = (q: Record<string, unknown>): Query => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Query;

// ── trips ──
export type TripStatus = 'PLANNED' | 'LOADING' | 'DEPARTED' | 'COMPLETED' | 'CANCELLED';
export interface TripRow {
  id: string;
  tripNo: string;
  warehouseId: string;
  type: string;
  status: TripStatus;
  vehicle: {id: string; regNo: string; vehicleClass: string; capacityKg: number} | null;
  driver: {id: string; name: string} | null;
  carrier: {id: string; name: string; type: string} | null;
  route: {id: string; code: string; name: string} | null;
  dockDoorId: string | null;
  shipments: number;
  plannedKg: number | null;
  loadedPct: number | null;
  plannedDepartAt: string | null;
  departedAt: string | null;
  etaAt: string | null;
  completedAt: string | null;
  netKg: number | null;
  weightVerified: boolean;
  lastPingAt: string | null;
  position: {lat: number; lng: number} | null;
  stopsTotal: number | null;
  stopsDone: number | null;
  packages: number | null;
  driverResponse: 'ACCEPTED' | 'DECLINED' | null;
  driverResponseAt: string | null;
  driverResponseReason: string | null;
  flowVersion: number;
  windowStart: string | null;
  windowEnd: string | null;
  from: string | null;
  to: string | null;
  lastBatteryPct: number | null;
  version: number;
}
export interface TripShipment {
  shipmentId: string;
  leg: number;
  plannedKg: number | null;
  loadedKg: number | null;
  shipment: {
    id: string;
    shipmentNo: string;
    orderId: string;
    orderNo: string | null;
    status: ShipmentStatus;
    holdActive: boolean;
    coldRequired: boolean;
    weightKg: number;
    value: string;
    units: number;
    slaDueAt: string | null;
    deliveredAt: string | null;
    customer: {name: string | null; farmName: string | null; phone: string | null};
    destination: {district: string | null; pinCode: string | null; formatted: string | null; lat: number | null; lng: number | null};
  } | null;
}
export const DEPART_BLOCKERS: Record<string, string> = {
  VEHICLE_OR_DRIVER_MISSING: 'Assign a vehicle and a driver to this trip.',
  CHECKLIST_FAILED: 'A blocking dispatch checklist item is not met.',
  CHECKLIST_NOT_CONFIRMED: 'Confirm the dispatch checklist.',
  CUSTODY_NOT_ACCEPTED: 'The driver pickup is not confirmed yet.',
  DRIVER_ACK_MISSING: 'The driver has not signed for the load.',
  SCAN_OUT_INCOMPLETE: 'Scan every package onto the truck.',
};
export interface TripDetail extends Omit<TripRow, 'shipments'> {
  steps: {key: string; label: string; done: boolean}[] | null;
  blockers: string[];
  assignmentVersion: string | null;
  routeStops: {name: string; lat: number | null; lng: number | null; shipmentId?: string | null}[] | null;
  note: string | null;
  shipments: TripShipment[];
}
export interface Checklist {
  tripId: string;
  tripNo: string;
  status: TripStatus;
  flowVersion: number;
  items: {key: string; label: string; ok: boolean; blocking: boolean; state: string; failing: string[]}[];
  canConfirm: boolean;
  assignmentVersion: string;
  confirmation: {at: string; by: string | null; current: boolean} | null;
}
export interface ScanOut {
  tripId: string;
  tripNo: string;
  status: TripStatus;
  mode: 'APP_CUSTODY' | 'STAFF_SCAN';
  complete: boolean;
  loaded: number;
  total: number;
  shipments: {shipmentId: string; shipmentNo: string; total: number; loadedHere: number; loadedElsewhere: number; done: boolean}[];
  packages: {id: string; shipmentId: string; boxNo: number; code: string; status: string; sealNo: string | null; loaded: boolean; loadedElsewhere: boolean; loadedAt: string | null}[];
  custodyStatus: string | null;
  driverAck: {at: string; by: string | null; name: string | null} | null;
  ready: boolean;
}
export interface ScanResult {
  result: 'LOADED';
  packageId: string;
  shipmentId: string;
  shipmentNo: string;
  boxNo: number;
  loaded: number;
  total: number;
  complete: boolean;
}
export type DepartResult = TripRow & {invoices?: {shipmentId: string; shipmentNo: string; invoiceNo: string | null; docType: string; grandTotal: string | number | null; replacedInvoiceNo: string | null; ewayBillRequired: boolean}[]};
interface ClosureTotals {
  loaded: number;
  delivered: number;
  failed: number;
  returned: number;
  pending: number;
  difference: number;
}
export interface Closure {
  tripId: string;
  tripNo: string;
  status: TripStatus;
  departedAt: string | null;
  completedAt: string | null;
  closureNote: string | null;
  packages: ClosureTotals;
  shipments: ClosureTotals;
  balanced: boolean;
  needsNote: boolean;
  canClose: boolean;
  lines: {shipmentId: string; shipmentNo: string | null; leg: number; status: ShipmentStatus | null; packages: number; decision: string | null; outcome: 'DELIVERED' | 'FAILED' | 'PENDING'; returned: boolean}[];
}
export interface TripWeighbridge {
  tripId: string;
  tripNo: string;
  grossKg: number | null;
  tareKg: number | null;
  netKg: number | null;
  plannedKg: number | null;
  weightVerified: boolean;
  label: string | null;
  slipNo: string | null;
  slipUrl: string | null;
  weighedAt: string | null;
  gateEntry: {id: string; entryNo: string; warehouseId: string; status: string; purpose: string; vehicleRegNo: string; arrivedAt: string; passOutAt: string | null; exitedAt: string | null} | null;
}
export interface TripRoute {
  tripId: string;
  route: {id: string; code: string; name: string; corridorName: string | null} | null;
  stops: {name: string; lat: number | null; lng: number | null; shipmentId: string | null; distanceKm: number | null; state: 'PASSED' | 'NEXT' | 'UPCOMING'; outcome: 'DELIVERED' | 'FAILED' | 'PENDING' | null}[];
  breadcrumb: {at: string; lat: number; lng: number; speedKmh: number | null}[];
}
export interface TripTracking {
  tripId: string;
  tripNo: string;
  status: TripStatus;
  speedKmh: number | null;
  remainingKm: number | null;
  position: {lat: number; lng: number} | null;
  lastPingAt: string | null;
  pingAgeSec: number | null;
  network: string | null;
  batteryPct: number | null;
  nextMilestone: {name: string; distanceKm: number | null; etaAt: string | null} | null;
  etaAt: string | null;
}

// ── custody (driver pickup) ──
export type CustodyStatus = 'DRAFT' | 'SUBMITTED' | 'ACCEPTED' | 'CANCELLED';
export interface CustodyRow {
  custodyId: string;
  kind: 'PICKUP' | 'DROP';
  status: CustodyStatus;
  tripId: string;
  warehouseId: string;
  driverId: string;
  driverName: string | null;
  expectedCount: number;
  submittedAt: string | null;
  rejectCount: number;
  version: number;
}
export type IssueAction = 'ACCEPT_AS_IS' | 'REMOVE_PACKAGES' | 'REPACKED';
export interface CustodyDetail {
  custodyId: string;
  kind: 'PICKUP' | 'DROP';
  status: CustodyStatus | 'NOT_STARTED';
  tripId: string;
  tripNo: string | null;
  tripStatus: TripStatus | null;
  expectedCount: number;
  scannedCount: number;
  boxes: {packageId: string; boxNo: number; label: string; sealNo: string | null; shipmentId: string; shipmentNo: string; cold: boolean; holdActive: boolean; scanned: boolean; needsReading: boolean}[];
  conditionItems: {key: string; label: string}[];
  checks: {key: string; ok: boolean}[];
  issues: {issueId: string; type: string; packageIds: string[]; note: string | null; photos: number; status: string; resolution: string | null; resolutionNote: string | null; resolvedAt: string | null; createdAt: string}[];
  readings: {readingId: string; packageId: string; loggerSerial: string; stage: string; currentC: number | null; minC: number | null; maxC: number | null; status: 'COMPLIANT' | 'EXCURSION'; readAt: string}[];
  rejectReason: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  version: number;
  driver: {driverId: string; name: string | null} | null;
  rejectCount: number;
}

// ── exceptions / evidence of the driver app ──
export interface TripException {
  exceptionId: string;
  type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  title: string;
  shipmentId: string | null;
  raisedAt: string;
  resolvedAt: string | null;
  resolution: string | null;
  version: number;
}
export interface ColdChain {
  summary: {readings: number; excursions: number; openExceptions: number; minC: number | null; maxC: number | null; lastReadAt: string | null};
}

// ── delivery ──
export interface DeliverInput {
  receiverName: string;
  receivedLines?: {lineNo: number; qty: number}[];
  podReceipts?: string[];
  signatureReceipt?: string | null;
  sealsIntact?: boolean | null;
  receivedPackages?: number | null;
}
export type SettleResolution = 'REFUND_SHORTAGE' | 'CONFIRM_FULL' | 'ATTACH_POD' | 'APPROVE_OVERRIDE';
export interface DriverLink {
  tripId: string;
  url: string;
  token: string;
  expiresAt: string;
}
/** Extra fields the live POD route returns on top of `ShipmentPod` (D-78 C46). */
export interface PodExtras {
  returnedAssets?: unknown;
  rejectedLines?: {lineNo: number; variantId: string; sentQty: number; receivedQty: number; rejectedQty: number}[];
}

const LOGI = '/v1/logistics';

export const dispatchExecRepository = {
  trips: (f: {warehouseId?: string; status?: TripStatus; q?: string}, p: {page?: number; cursor?: string | null; limit?: number}, signal?: Sig): Promise<Page<TripRow>> =>
    op('GET /v1/wms/dispatch/trips').page<TripRow>({query: clean({...f, ...p}), signal}),
  trip: (id: string, signal?: Sig) => op('GET /v1/wms/dispatch/trips/{id}').call<TripDetail>({params: {id}, signal}),

  // checklist
  checklist: (id: string, signal?: Sig) => op('GET /v1/wms/dispatch/trips/{id}/checklist').call<Checklist>({params: {id}, signal}),
  confirmChecklist: (id: string, assignmentVersion: string, idempotencyKey: string) => op('POST /v1/wms/dispatch/trips/{id}/checklist/confirm').call<Checklist>({params: {id}, body: {assignmentVersion}, idempotencyKey}),

  // scan-out and handover
  scanOut: (id: string, signal?: Sig) => op('GET /v1/wms/dispatch/trips/{id}/scan-out').call<ScanOut>({params: {id}, signal}),
  scan: (id: string, code: string, idempotencyKey: string) => op('POST /v1/wms/dispatch/trips/{id}/scan-out').call<ScanResult>({params: {id}, body: {code}, idempotencyKey}),
  acknowledge: (id: string, name: string, idempotencyKey: string) => op('POST /v1/wms/dispatch/trips/{id}/acknowledge').call<ScanOut>({params: {id}, body: name ? {name} : {}, idempotencyKey}),
  depart: (id: string, body: {etaAt?: string; note?: string}, idempotencyKey: string) => op('POST /v1/wms/dispatch/trips/{id}/depart').call<DepartResult>({params: {id}, body: clean(body), idempotencyKey}),

  // closing the trip
  closure: (id: string, signal?: Sig) => op('GET /v1/wms/dispatch/trips/{id}/closure').call<Closure>({params: {id}, signal}),
  complete: (id: string, closureNote: string | undefined, idempotencyKey: string) => op('POST /v1/wms/dispatch/trips/{id}/complete').call<TripRow>({params: {id}, body: closureNote ? {closureNote} : {}, idempotencyKey}),

  // gate link
  weighbridge: (id: string, signal?: Sig) => op('GET /v1/wms/dispatch/trips/{id}/weighbridge').call<TripWeighbridge>({params: {id}, signal}),
  linkGateEntry: (id: string, gateEntryId: string, idempotencyKey: string) => op('POST /v1/wms/dispatch/trips/{id}/gate-entry').call<TripWeighbridge>({params: {id}, body: {gateEntryId}, idempotencyKey}),

  // tracking
  route: (id: string, signal?: Sig) => op('GET /v1/wms/dispatch/trips/{id}/route').call<TripRoute>({params: {id}, signal}),
  tracking: (id: string, signal?: Sig) => op('GET /v1/wms/dispatch/trips/{id}/tracking').call<TripTracking>({params: {id}, signal}),
  createDriverLink: (id: string, phone: string, idempotencyKey: string) => op('POST /v1/wms/dispatch/trips/{id}/driver-link').call<DriverLink>({params: {id}, body: {phone}, idempotencyKey}),
  revokeDriverLink: (id: string, idempotencyKey: string) => op('DELETE /v1/wms/dispatch/trips/{id}/driver-link').call<unknown>({params: {id}, idempotencyKey}),

  // customer message, code and delivery writes
  /** Order update to the customer with the live tracking link in it (the link itself is never shown to staff). */
  notifyCustomer: (id: string, body: {template: 'shipment.dispatched' | 'shipment.slot_confirmed'; channel: 'SMS' | 'PUSH'}, idempotencyKey: string) => op('POST /v1/wms/fulfilment/shipments/{id}/notify').call<{remainingThisHour?: number}>({params: {id}, body, idempotencyKey}),
  outForDelivery: (id: string, idempotencyKey: string) => op('POST /v1/wms/fulfilment/shipments/{id}/out-for-delivery').call<unknown>({params: {id}, idempotencyKey}),
  resendOtp: (id: string, idempotencyKey: string) => op('POST /v1/wms/fulfilment/shipments/{id}/otp/resend').call<{resent: boolean; deliveredVia: string}>({params: {id}, idempotencyKey}),
  deliver: (id: string, body: DeliverInput & {otp: string}, idempotencyKey: string) => op('POST /v1/wms/fulfilment/shipments/{id}/deliver').call<unknown>({params: {id}, body, idempotencyKey}),
  deliverOverride: (id: string, body: DeliverInput & {reason: string}, idempotencyKey: string) => op('POST /v1/wms/fulfilment/shipments/{id}/deliver-override').call<unknown>({params: {id}, body, idempotencyKey}),
  deliveryFailed: (id: string, body: {reason: string; note?: string}, idempotencyKey: string) => op('POST /v1/wms/fulfilment/shipments/{id}/delivery-failed').call<unknown>({params: {id}, body, idempotencyKey}),
  /** POD review done: DELIVERED -> FULFILLED (settlement stays pending when something differs). */
  fulfil: (id: string, idempotencyKey: string) => op('POST /v1/wms/fulfilment/shipments/{id}/fulfil').call<unknown>({params: {id}, idempotencyKey}),
  settle: (id: string, body: {resolution: SettleResolution; receipts?: string[]; note?: string; expectedVersion: number}, idempotencyKey: string) => op('POST /v1/wms/fulfilment/shipments/{id}/settle').call<unknown>({params: {id}, body, idempotencyKey}),

  // ── logistics-service (driver app side) ──
  /**
   * The driver pickup of one trip. The list route has no tripId filter, so it is searched by status
   * (the trip's own custody status when known) over at most 3 pages of 100.
   */
  custodyOfTrip: async (o: {tripId: string; warehouseId: string; status: CustodyStatus}, signal?: Sig): Promise<CustodyRow | null> => {
    let cursor: string | undefined;
    for (let i = 0; i < 3; i++) {
      const p: Page<CustodyRow> = await api.page<CustodyRow>(`${LOGI}/custody`, {query: clean({warehouseId: o.warehouseId, status: o.status, limit: 100, cursor}), signal});
      const hit = p.items.find(c => c.tripId === o.tripId && c.kind === 'PICKUP');
      if (hit) return hit;
      if (!p.meta.nextCursor) return null;
      cursor = p.meta.nextCursor;
    }
    return null;
  },
  custody: (id: string, signal?: Sig) => api.get<CustodyDetail>(`${LOGI}/custody/${encodeURIComponent(id)}`, {signal}),
  confirmCustody: (id: string, expectedVersion: number, idempotencyKey: string) => api.post<{custodyId: string; status: string; decidedAt: string; version: number}>(`${LOGI}/custody/${encodeURIComponent(id)}/confirm`, {expectedVersion}, {idempotencyKey}),
  rejectCustody: (id: string, body: {reason: string; expectedVersion: number}, idempotencyKey: string) => api.post<unknown>(`${LOGI}/custody/${encodeURIComponent(id)}/reject`, body, {idempotencyKey}),
  resolveIssue: (id: string, issueId: string, body: {action: IssueAction; note: string}, idempotencyKey: string) => api.post<unknown>(`${LOGI}/custody/${encodeURIComponent(id)}/issues/${encodeURIComponent(issueId)}/resolve`, body, {idempotencyKey}),
  exceptions: (f: {tripId: string; warehouseId?: string}, signal?: Sig) => api.page<TripException>(`${LOGI}/exceptions`, {query: clean({...f, limit: 20}), signal}),
  resolveException: (id: string, body: {resolution: string; expectedVersion: number}, idempotencyKey: string) => api.post<unknown>(`${LOGI}/exceptions/${encodeURIComponent(id)}/resolve`, body, {idempotencyKey}),
  coldChain: (tripId: string, signal?: Sig) => api.get<ColdChain>(`${LOGI}/trips/${encodeURIComponent(tripId)}/cold-chain`, {signal}),
};
