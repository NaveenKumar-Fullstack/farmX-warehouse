/**
 * PROMPT 02A gate entries (D-62 W5.05 - W5.10): vehicle check-in, documents, weighbridge, weight
 * variance holds, the gate decision and gate passes. Every write sends an Idempotency-Key and is
 * state-guarded in the backend (409 STALE_STATE etc. -> reload + toast via useWrite). Shapes follow
 * warehouse-service gate.views.ts / gate.*.service.ts.
 */
import {op, opPath} from '@/api/op';
import type {Page} from '@/api/types';
import {uploadFile} from '@/api/upload';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;

// ── enums (gate.rules.ts / gate.validation.ts) ──
export type EntryStatus = 'ARRIVED' | 'WEIGHED_IN' | 'APPROVED' | 'UNLOADING' | 'UNLOADED' | 'WEIGHED_OUT' | 'PASS_OUT' | 'BLOCKED' | 'HELD' | 'REJECTED' | 'EXITED' | 'CANCELLED';
export const VEHICLE_TYPES = ['MINI_TRUCK', 'LCV', 'TRUCK', 'HEAVY_TRUCK', 'MULTI_AXLE', 'REEFER', 'TRACTOR_TRAILER', 'OTHER'] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];
export type DocType = 'PURCHASE_ORDER' | 'DELIVERY_CHALLAN' | 'INVOICE' | 'EWAY_BILL' | 'RC_BOOK' | 'PERMIT' | 'INSURANCE' | 'DRIVER_LICENCE' | 'OTHER' | 'BATCH_COA' | 'LR_RECEIPT';
export type DocStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'EXEMPTED';
export const VENDOR_DOC_TYPES = ['PROFORMA', 'CHALLAN', 'EWAY_BILL', 'GOODS_ON_APPROVAL'] as const;
export type VendorDocType = (typeof VENDOR_DOC_TYPES)[number];
/** Gate document type -> vendor paper type (gate.rules.ts GATE_DOC_OF reversed). */
export const VENDOR_DOC_OF: Partial<Record<DocType, VendorDocType>> = {INVOICE: 'PROFORMA', DELIVERY_CHALLAN: 'CHALLAN', EWAY_BILL: 'EWAY_BILL', OTHER: 'GOODS_ON_APPROVAL'};
export const SEAL_CONDITIONS = ['INTACT', 'BROKEN', 'MISSING'] as const;
export type SealCondition = (typeof SEAL_CONDITIONS)[number];
export const VARIANCE_TYPES = ['OVERWEIGHT', 'UNDERWEIGHT', 'EXCESS_LOAD'] as const;
export type VarianceType = (typeof VARIANCE_TYPES)[number];
export const VARIANCE_REASONS = ['MOISTURE', 'PACKAGING_WEIGHT', 'SHORT_LOADED', 'EXTRA_MATERIAL', 'SCALE_DIFFERENCE', 'OTHER'] as const;
export type VarianceReason = (typeof VARIANCE_REASONS)[number];
export const BLOCK_REASONS = ['MISSING_DOCUMENT', 'INVALID_DOCUMENT', 'EWAY_BILL_EXPIRED', 'VEHICLE_MISMATCH', 'DRIVER_UNVERIFIED', 'SECURITY_CONCERN', 'OTHER'] as const;
export type BlockReason = (typeof BLOCK_REASONS)[number];
export const OVERRIDE_REASONS = ['SENSOR_UNAVAILABLE', 'SCALE_ERROR', 'CORRECTION', 'OTHER'] as const;
export type OverrideReason = (typeof OVERRIDE_REASONS)[number];
export const HOLD_RESOLUTIONS = ['ACCEPT_VARIANCE', 'REWEIGH', 'ACCEPT_WITH_DEBIT_NOTE'] as const;
export type HoldResolution = (typeof HOLD_RESOLUTIONS)[number];
export type WeighKind = 'GROSS' | 'TARE' | 'EXIT_CHECK';
export const LIVE_TABS = ['AT_GATE', 'WEIGHBRIDGE', 'BLOCKED', 'ON_HOLD', 'CLEARED'] as const;
export type LiveTab = (typeof LIVE_TABS)[number];
export type StepState = 'DONE' | 'CURRENT' | 'PENDING' | 'SKIPPED';
export type StepKey = 'SHIPMENT' | 'ARRIVAL' | 'GROSS_WEIGHT' | 'DOCUMENTS' | 'GATE_PASS' | 'RECEIVING' | 'EXIT_TARE' | 'OUTWARD_PASS';

// ── entry (gate.views.ts entryView) ──
export interface StepBar {
  current: number;
  pause: {kind: 'BLOCKED' | 'HELD'; reason: string | null; since: string | null} | null;
  steps: {no: number; key: StepKey; label: string; state: StepState}[];
}
export interface EntryView {
  id: string;
  entryNo: string;
  shipmentId: string;
  shipmentNo: string;
  warehouseId: string;
  vehicleRegNo: string;
  vehicleDisplay: string;
  vehicleType: VehicleType;
  vehicleTypeLabel: string;
  driver: {name: string; mobile: string | null; licenceNo: string | null; licenceValidUntil: string | null; licenceValid: boolean | null; verified: boolean};
  reefer: {tempC: number; valid: boolean | null; rangeC: {min: number; max: number} | null} | null;
  estimatedNetKg: number | null;
  origin: {vendorId: string | null; vendorName: string | null; location: string | null} | null;
  load: {units: number; packages: number | null; declaredKg: number | null; invoiceNetKg: number | null} | null;
  plateMatched: boolean;
  plateNote: string | null;
  arrivedAt: string;
  bay: {dockDoorId: string | null; code: string | null; typeLabel: null};
  status: EntryStatus;
  statusLabel: string;
  pausedFromStatus: EntryStatus | null;
  outcome: 'COMPLETED' | 'REJECTED' | null;
  weights: {
    grossKg: number | null;
    grossAt: string | null;
    tareKg: number | null;
    tareAt: string | null;
    netKg: number | null;
    expectedLoadKg: number | null;
    packagingAllowanceKg: number | null;
    varianceKg: number | null;
    toleranceKg: number | null;
    basis: string | null;
    result: string | null;
    exitCheckKg: number | null;
    exitCheckResult: string | null;
    tareOnRecord: {tareKg: number | null; entryNo: string} | null;
  };
  block: {reason: string; holdLocation: string | null; remarks: string | null; at: string | null; statusDetail: string; nextAction: string} | null;
  transporterName: string | null;
  appointmentId: string | null;
  seal: {no: string | null; condition: SealCondition | null; hasPhoto: boolean; photoUrl: string | null; verifiedBy: {id: string; name: string | null} | null; verifiedAt: string | null};
  hold: {reason: string; varianceType: VarianceType | null; varianceReason: VarianceReason | null; note: string | null; at: string | null; resolution: HoldResolution | null; resolvedAt: string | null} | null;
  rejection: {reason: string | null; shipmentAction: 'REEXPECT' | 'CANCEL' | null; at: string | null; appliedAt: string | null} | null;
  approval: {at: string | null; remarks: string | null} | null;
  receiving: {rcvNo: string | null; handoverAt: string | null; unloadedAt: string | null; dockInAt: string | null; dockOutAt: string | null; noReceipt: boolean; noReceiptReason: string | null};
  debitNoteRequired: boolean;
  passOutAt: string | null;
  exitedAt: string | null;
  cancelledAt: string | null;
  stepBar: StepBar;
  liveRoute: {status: 'NOT_AVAILABLE'};
  version: number;
}

// ── check-in ──
export interface Arrival {
  id: string;
  shipmentNo: string;
  poRef: string | null;
  vendor: {id: string | null; code: string | null; name: string | null};
  etaAt: string;
  plannedVehicleRegNo: string | null;
  vehicleDisplay: string | null;
  transportType: VehicleType;
  plannedDriverName: string | null;
  plannedDriverMobile: string | null;
  bay: {dockDoorId: string | null; code: string | null};
  payloadLabel: string | null;
  rebookingRequired: boolean;
}
export interface Bay {
  id: string;
  code: string;
  name: string | null;
  type: string | null;
  vehicleClass: string | null;
  equipment: unknown;
  status: 'AVAILABLE' | 'BUSY';
  currentRef: string | null;
}
export interface GrossInput {
  weightKg: number;
  scaleId?: string | null;
  slipNo?: string | null;
  slipReceipt?: string | null;
}
export interface EntryInput {
  shipmentId: string;
  vehicleRegNo: string;
  vehicleType: VehicleType;
  driverName: string;
  driverMobile: string;
  driverLicenceNo?: string | null;
  driverLicenceValidUntil?: string | null;
  reeferTempC?: number | null;
  driverVerified?: boolean;
  arrivedAt?: string;
  dockDoorId: string;
  plateNote?: string | null;
  transporterName?: string | null;
  sealNo?: string | null;
  appointmentId?: string | null;
  gross?: GrossInput;
}
export interface GateInResult {
  entry: EntryView;
  confirmation: {title: string; vehicleNo: string; driver: string; at: string; destinationBay: string | null; warehouse: {id: string; code: string; name: string}; next: 'GROSS_WEIGHT' | 'DOCUMENTS'};
}
export type EntryPatch = {
  expectedVersion: number;
  vehicleRegNo?: string;
  vehicleType?: VehicleType;
  driverName?: string;
  driverMobile?: string;
  driverLicenceNo?: string | null;
  driverLicenceValidUntil?: string | null;
  reeferTempC?: number | null;
  driverVerified?: boolean;
  dockDoorId?: string;
  plateNote?: string | null;
  transporterName?: string | null;
  sealNo?: string | null;
  /** D-78 seal check (caller recorded as verifier). */
  seal?: {condition: SealCondition; photoReceipt?: string | null};
};
export interface TimelineEvent {
  id: string;
  type: string;
  label: string;
  at: string;
  byUserId: string | null;
  data: unknown;
}
export interface Timeline {
  shipmentId: string;
  entryId: string;
  completed: number;
  items: TimelineEvent[];
}
export interface Receipt {
  receiptId: string;
  cnNo: string;
  finalForGate: boolean;
  attachedAt: string;
  attachedBy: string;
}
export interface LiveRow {
  asnRef: string | null;
  approvedAt: string | null;
  entryId: string;
  entryNo: string;
  vehicleDisplay: string;
  vehicleTypeLabel: string;
  driverName: string;
  shipmentNo: string | null;
  vendorName: string | null;
  poRef: string | null;
  bay: string | null;
  status: EntryStatus;
  statusLabel: string;
  nextReading: 'GROSS' | 'TARE' | null;
  grossKg: number | null;
  reason: string | null;
  arrivedAt: string;
  waitMins: number;
}
export interface LiveList {
  tab: LiveTab;
  counts: Record<LiveTab, number>;
  page: number;
  limit: number;
  total: number;
  items: LiveRow[];
}
export interface Lookups {
  vehicleTypes: {value: VehicleType; label: string}[];
  blockReasons: {value: BlockReason; label: string}[];
  holdLocations: string[];
  overrideReasons: {value: OverrideReason; label: string}[];
  varianceTypes: {value: VarianceType; label: string}[];
  varianceReasons: {value: VarianceReason; label: string}[];
  sealConditions: {value: SealCondition; label: string}[];
  holdResolutions: {value: HoldResolution; label: string}[];
}

// ── documents ──
export interface DocView {
  id: string;
  docType: DocType;
  group: 'VEHICLE' | 'SHIPMENT';
  label: string;
  refNo: string | null;
  validUntil: string | null;
  fileName: string | null;
  sizeBytes: number | null;
  sizeLabel: string | null;
  contentType: string | null;
  hasFile: boolean;
  mediaPurged: boolean;
  status: DocStatus;
  required: boolean;
  expired: boolean;
  carriedForward: boolean;
  note: string | null;
  uploadedAt: string;
  verifiedAt: string | null;
  verifiedBy: string | null;
  action: 'VERIFY' | 'PREVIEW';
  version: number;
}
export interface DocPreview extends DocView {
  shipmentNo: string;
  vendor: {id: string | null; code: string | null; name: string | null};
  url: string | null;
  urlExpiresInSeconds: number | null;
  statusText: string;
}
type Kpi = {value: number; caption: string};
export interface EntryDocuments {
  header: {shipmentId: string; shipmentNo: string; entryNo: string; vehicleDisplay: string; driverName: string; warehouse: {id: string; name: string; code: string}; bay: string | null; grossKg: number | null; poRef: string | null; status: EntryStatus};
  kpis: {requiredFiles: Kpi; verified: Kpi; pending: Kpi; blocked: Kpi};
  clearance: {complete: boolean; ewayExpired: boolean; missing: DocType[]; hint: {tone: 'danger' | 'warning' | 'success'; title: string; text: string}};
  items: DocView[];
}
export type VerifyDocInput = {decision: 'VERIFIED' | 'REJECTED' | 'EXEMPTED'; refNo?: string | null; validUntil?: string | null; note?: string | null};

// ── weighbridge ──
export interface Scale {
  id: string;
  code: string;
  name: string;
  maxCapacityKg: number;
  divisionKg: number;
  captureMethod: string;
  captureMethodLabel: string;
  calibratedAt: string | null;
  calibrationValidUntil: string | null;
  calibration: 'VALID' | 'EXPIRED';
  status: string;
  /** Live device feed is Future: NOT_AVAILABLE for manual scales. */
  connection: 'NOT_AVAILABLE' | 'UNKNOWN';
  lastWeighedAt: string | null;
  version: number;
}
export interface Weighment {
  id: string;
  kind: WeighKind;
  kindLabel: string;
  badge: 'LOADED' | 'EMPTY';
  weightKg: number | null;
  method: string;
  scale: {id: string | null; code: string | null};
  slipNo: string | null;
  hasSlip: boolean;
  status: 'ACTIVE' | 'PENDING_APPROVAL' | string;
  reason: string | null;
  capturedAt: string;
  capturedBy: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewNote: string | null;
  supersedesId: string | null;
}
export interface EntryWeighments {
  entryId: string;
  entryNo: string;
  vehicleDisplay: string;
  driver: {name: string; verified: boolean; licenceValidUntil: string | null; licenceValid: boolean | null};
  phaseChip: 'COMPLETED' | 'ACTIVE_GATE';
  nextReading: 'GROSS' | 'TARE' | null;
  kpis: {liveScale: Scale | null; grossKg: number | null; tareKg: number | null; netCargoKg: number | null};
  gross: Weighment | null;
  tare: Weighment | null;
  exitCheck: Weighment | null;
  pending: Weighment[];
  history: Weighment[];
  details: {status: 'PENDING' | 'COMPLETED'; netCargoKg: number | null; netCargoMt: string | null; at: string | null; plateCamera: {status: 'NOT_AVAILABLE'}};
}
export type WeighInput = {kind: WeighKind; weightKg: number; scaleId?: string | null; slipNo?: string | null; slipReceipt?: string | null};
export type VehicleLookup =
  | {found: false; vehicleRegNo: string; vehicleDisplay: string; entry: null; nextPhase: null}
  | {found: true; vehicleRegNo: string; vehicleDisplay: string; entry: EntryView; nextPhase: WeighKind | null; reason: string | null};
export interface WeighHistoryRow {
  id: string;
  entryId: string;
  entryNo: string;
  slipNo: string | null;
  vehicleDisplay: string;
  grossKg: number | null;
  tareKg: number | null;
  netKg: number | null;
  expectedKg: number | null;
  varianceKg: number | null;
  variancePct: number | null;
  status: string;
  method: string | null;
  capturedAt: string;
  capturedBy: {id: string; name: string | null} | null;
}
export type WeighHistoryFilter = {warehouseId: string; from?: string; to?: string; vehicleRegNo?: string; page?: number; limit?: number};
export type OverrideInput = {weightKg: number; reasonCode: OverrideReason; reason: string; scaleId?: string | null};
export type OverrideResult = Weighment & {reasonCode: OverrideReason; approval: {permission: string; label: string}};

// ── variance ──
export interface Reconciliation {
  entryId: string;
  grossKg: number | null;
  tareKg: number | null;
  measuredNetKg: number | null;
  declaredNetKg: number | null;
  invoiceNetKg: number | null;
  invoiceGrossKg: number | null;
  varianceVsInvoiceKg: number | null;
  packagingAllowanceKg: number | null;
  expectedLoadKg: number | null;
  basis: 'INVOICE_GROSS' | 'NET_PLUS_PACKAGING' | null;
  varianceKg: number | null;
  toleranceKg: number | null;
  tolerance: {pct: number; minKg: number};
  result: 'WITHIN' | 'BREACH' | 'NO_DECLARED_WEIGHT' | null;
  resultLabel: string;
  status: EntryStatus;
  exitCheck: {kg: number | null; result: string | null};
}
export type HoldInput = {reasonCode?: 'MANUAL' | 'WEIGHT_VARIANCE'; note?: string | null; varianceType?: VarianceType | null; varianceReason?: VarianceReason | null};
export type ResolveInput = {resolution: HoldResolution; note: string; reweigh?: {kind: 'GROSS' | 'TARE'; weightKg: number; scaleId?: string | null; slipNo?: string | null} | null};

// ── decision ──
export interface Approvals {
  overrides: (Weighment & {entryNo: string | null; vehicleDisplay: string; mine: boolean})[];
  holds: {entryId: string; entryNo: string; vehicleDisplay: string; reason: string | null; varianceKg: number | null; toleranceKg: number | null; heldAt: string | null}[];
  securityHolds: {id: string; subjectType: string; subjectRef: string | null; reason: string | null; remarks: string | null; createdAt: string}[];
}
export type ApproveInput = {remarks?: string | null; driverVerified?: boolean; ewayBill?: {refNo: string; validUntil: string} | null};
export type BlockInput = {reason: BlockReason; holdLocation?: string | null; remarks: string};

// ── passes ──
export interface GatePass {
  id: string;
  passNo: string;
  type: 'INWARD' | 'OUTWARD';
  title: string;
  status: 'ISSUED' | 'USED' | 'VOID' | string;
  outcome: string | null;
  issuedAt: string;
  issuedBy: string;
  expiresAt: string;
  usedAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  replacedById: string | null;
  reissueOfId: string | null;
  snapshot: Record<string, unknown> | null;
  qrToken: string | null;
  display: {chip: string};
}
export interface EntryPasses {
  entryId: string;
  approved: boolean;
  banner: {title: string; text: string} | null;
  items: GatePass[];
  chips: {key: string; label: string; state: 'DONE' | 'PENDING'}[];
}
export interface Handover {
  entry: EntryView;
  handover: {receivingReference: string | null; shipmentNo: string; status: string; nextStep: string; receipts: {cnNo: string; finalForGate: boolean; attachedAt: string}[]};
}
export interface ScanResult {
  passNo: string;
  type: 'INWARD' | 'OUTWARD';
  action: 'HANDOVER' | 'EXIT';
  entry: EntryView;
}
export interface ExitResult {
  entry: EntryView;
  exit: {outwardPass: string | null; vehicle: string; finalStatus: string; auditRecord: string};
}

export const gateEntriesRepository = {
  // ── lookups ──
  lookups: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/gate/lookups').call<Lookups>({query: {warehouseId}, signal: o.signal}),
  bays: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/gate/bays').call<Bay[]>({query: {warehouseId}, signal: o.signal}),
  scales: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/gate/scales').call<Scale[]>({query: {warehouseId}, signal: o.signal}),
  /** Signed receipt of a gate photo / slip / document (media-service, purpose gate_document). */
  upload: async (file: File): Promise<string> => (await uploadFile<{receipt: string}>(opPath('POST /v1/upload'), file, {query: {purpose: 'gate_document'}})).receipt,

  // ── check-in ──
  arrivals: (f: {warehouseId: string; q?: string; limit?: number}, o: Sig = {}) => op('GET /v1/wms/gate/arrivals').call<Arrival[]>({query: q(f), signal: o.signal}),
  create: (body: EntryInput, idempotencyKey: string) => op('POST /v1/wms/gate/entries').call<GateInResult>({body: q(body), idempotencyKey}),
  live: (f: {warehouseId: string; tab: LiveTab; q?: string; page?: number; limit?: number}, o: Sig = {}) => op('GET /v1/wms/gate/entries/live').call<LiveList>({query: q(f), signal: o.signal}),
  entry: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/entries/{id}').call<EntryView>({params: {id}, signal: o.signal}),
  patch: (id: string, body: EntryPatch, idempotencyKey: string) => op('PATCH /v1/wms/gate/entries/{id}').call<EntryView>({params: {id}, body, idempotencyKey}),
  cancel: (id: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/cancel').call<EntryView>({params: {id}, body: {reason}, idempotencyKey}),
  turnAway: (id: string, body: {reason: string; shipmentAction: 'REEXPECT' | 'CANCEL'}, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/turn-away').call<EntryView>({params: {id}, body, idempotencyKey}),
  timeline: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/entries/{id}/timeline').call<Timeline>({params: {id}, signal: o.signal}),
  receipts: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/entries/{id}/receipts').call<Receipt[]>({params: {id}, signal: o.signal}),

  // ── documents ──
  documents: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/entries/{id}/documents').call<EntryDocuments>({params: {id}, signal: o.signal}),
  verifyDocument: (docId: string, body: VerifyDocInput, idempotencyKey: string) => op('POST /v1/wms/gate/documents/{docId}/verify').call<DocView>({params: {docId}, body, idempotencyKey}),
  verifyDocuments: (id: string, body: {rejected?: {docId: string; note: string}[]; note?: string | null}, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/verify-documents').call<EntryDocuments>({params: {id}, body: q(body), idempotencyKey}),
  /** Recorded only: vendor delivery of the request is NOT_AVAILABLE yet. */
  notifyVendor: (id: string, body: {docTypes: VendorDocType[]; note: string}, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/notify-vendor').call<{notified: boolean; docTypes: VendorDocType[]; at: string}>({params: {id}, body, idempotencyKey}),
  previewDocument: (docId: string, o: Sig = {}) => op('GET /v1/wms/gate/documents/{docId}/preview').call<DocPreview>({params: {docId}, signal: o.signal}),

  // ── weighbridge ──
  weighments: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/entries/{id}/weighments').call<EntryWeighments>({params: {id}, signal: o.signal}),
  capture: (id: string, body: WeighInput, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/weighments').call<EntryWeighments>({params: {id}, body: q(body), idempotencyKey}),
  lookupVehicle: (warehouseId: string, regNo: string, o: Sig = {}) => op('GET /v1/wms/gate/weighbridge/lookup').call<VehicleLookup>({query: {warehouseId, regNo}, signal: o.signal}),
  /** N05 history across vehicles (page -> meta.total). */
  weighHistory: (f: WeighHistoryFilter, o: Sig = {}): Promise<Page<WeighHistoryRow>> => op('GET /v1/wms/gate/weighments').page<WeighHistoryRow>({query: q(f), signal: o.signal}),
  slipPdf: (id: string) => op('GET /v1/wms/gate/entries/{id}/weighment-slip.pdf').file({params: {id}}),
  /** Maker step only (PENDING_APPROVAL); the checker review stays off the panel. */
  requestOverride: (weighmentId: string, body: OverrideInput, idempotencyKey: string) => op('POST /v1/wms/gate/weighments/{id}/override').call<OverrideResult>({params: {id: weighmentId}, body: q(body), idempotencyKey}),

  // ── variance ──
  reconciliation: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/entries/{id}/reconciliation').call<Reconciliation>({params: {id}, signal: o.signal}),
  hold: (id: string, body: HoldInput, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/hold').call<EntryView>({params: {id}, body: q(body), idempotencyKey}),
  resolveHold: (id: string, body: ResolveInput, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/hold/resolve').call<EntryView>({params: {id}, body: q(body), idempotencyKey}),

  // ── decision ──
  approvals: (warehouseId: string, o: Sig & {limit?: number} = {}) => op('GET /v1/wms/gate/approvals').call<Approvals>({query: q({warehouseId, limit: o.limit}), signal: o.signal}),
  approve: (id: string, body: ApproveInput, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/approve').call<{entry: EntryView; passes: GatePass[]}>({params: {id}, body: q(body), idempotencyKey}),
  block: (id: string, body: BlockInput, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/block').call<{entry: EntryView; blocked: {gateEntry: string; vehicle: string; status: string; nextAction: string; warehouse: string}}>({params: {id}, body: q(body), idempotencyKey}),
  unblock: (id: string, remarks: string, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/unblock').call<EntryView>({params: {id}, body: {remarks}, idempotencyKey}),

  // ── passes ──
  passes: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/entries/{id}/passes').call<EntryPasses>({params: {id}, signal: o.signal}),
  passPdf: (passNo: string) => op('GET /v1/wms/gate/passes/{passNo}/pdf').file({params: {passNo}}),
  reissuePass: (passNo: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/gate/passes/{passNo}/reissue').call<GatePass>({params: {passNo}, body: {reason}, idempotencyKey}),
  scanPass: (qrToken: string, idempotencyKey: string) => op('POST /v1/wms/gate/passes/scan').call<ScanResult>({body: {qrToken}, idempotencyKey}),
  handover: (id: string, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/handover').call<Handover>({params: {id}, body: {}, idempotencyKey}),
  /** Manual "unloading complete"; a reason (>= 5 chars) is required when no CN is linked. */
  unloaded: (id: string, reason: string | null, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/unloaded').call<Handover>({params: {id}, body: q({reason}), idempotencyKey}),
  outwardPass: (id: string, body: {emptyTruckVerified?: boolean; remarks?: string | null}, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/outward-pass').call<{entry: EntryView; passes: GatePass[]}>({params: {id}, body: q(body), idempotencyKey}),
  exit: (id: string, idempotencyKey: string) => op('POST /v1/wms/gate/entries/{id}/exit').call<ExitResult>({params: {id}, body: {}, idempotencyKey}),
};
