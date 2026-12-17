/**
 * Module 09 Quality & Compliance (Prompt 09, D-77 W10 / W13–W16 / W20, D-78 C22 / C48 / C49 / C50 / N20–N23).
 * quality-service (/v1/quality): samples, COAs, labs, specs, batch decisions, recall cases, audit.
 * warehouse-service (/v1/wms): cold chain, quarantine (holds, investigations, expiry, write-offs), compliance reads.
 * Panel audience only. Every write sends an Idempotency-Key (the client keeps one per intent) and expectedVersion
 * where the route asks. Admin-only routes (COA review, decision search, recall approve / reject, write-off QA /
 * Finance / reject, compliance rule writes, inspectors) and Super-Admin-only actions (hold cancel, RELEASE) are not
 * called. Lists are cursor-based (Load more) except compliance audit / prescriptions (page + meta.total).
 */
import {op, opPath} from '@/api/op';
import type {Page} from '@/api/types';
import {uploadFile} from '@/api/upload';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;
type Product = {variantId?: string; sku: string; name: string; variantName?: string | null; brandName?: string | null};

/* ════════════════════════════════ quality-service ════════════════════════════════ */

// ── dashboard (N23) ──
export interface QualityDashboard {
  from: string;
  to: string;
  kpis: {underQc: number; approved: number; quarantineUnits: number; docsCompletePct: number | null; openIncidents: number | null; recallsYtd: number};
  trend: {day: string; approved: number; rejected: number}[];
  resultMix: {verdict: 'PASS' | 'FAIL' | 'PENDING'; count: number; pct: number}[];
  workflow: {received: number; sampling: number; testing: number; review: number};
  byCategory: null | unknown;
}

// ── samples (W16.01–W16.04) ──
export const SAMPLE_BUCKETS = ['pending', 'testing', 'passed', 'failed', 'cancelled'] as const;
export type SampleBucket = (typeof SAMPLE_BUCKETS)[number];
export interface SampleSummary extends Record<SampleBucket, number> {
  pendingCollection: number;
  atLab: number;
  tatOverdue: number;
  failed30d: number;
}
export interface SampleRow {
  id: string;
  sampleNo: string;
  status: string;
  bucket: SampleBucket;
  source: 'AUTO' | 'MANUAL';
  batchId: string;
  batchNo: string | null;
  product: Product | null;
  warehouseId: string;
  cnNo: string | null;
  qty: number;
  qtyUnit: string;
  lab: {id: string; name: string; type: string} | null;
  labRef: string | null;
  expectedResultAt: string | null;
  version: number;
  createdAt: string;
}
export interface SampleDetail extends SampleRow {
  receiptId: string | null;
  collectedAt: string | null;
  collectedBy: string | null;
  sentAt: string | null;
  acknowledgedAt: string | null;
  testingAt: string | null;
  resultsAt: string | null;
  closedAt: string | null;
  steps: {no: string; key: string; label: string; state: string}[];
  coa: {id: string; coaNo: string; status: string; verdict: string | null} | null;
  timeline: {at: string; type: string; fromStatus: string | null; toStatus: string | null; note: string | null; actorUserId: string | null}[];
  /** collect | send | lab-status | enter-results | review | flag | cancel */
  actions: string[];
}
export type SampleAction = 'collect' | 'send' | 'lab-status' | 'flag' | 'cancel';
export type SampleActionBody = {expectedVersion: number; at?: string; note?: string; labRef?: string; status?: 'ACKNOWLEDGED' | 'TESTING' | 'RESULTS_RECEIVED'};
export type CertFields = {certificateRef?: string; issuerName?: string; analystName?: string; signatoryName?: string; issuedAt?: string; validUntil?: string};
export type ResultInput = {paramCode: string; valueNum?: number | null; valueText?: string | null};

// ── COAs (W16.05 / W16.06 / W16.10) ──
export const COA_STATUSES = ['UPLOADED', 'LINKED', 'RESULTS_ENTERED', 'APPROVED', 'REJECTED', 'EXPIRED'] as const;
export interface CoaRow {
  id: string;
  coaNo: string;
  source: 'MANUFACTURER' | 'INDEPENDENT';
  status: string;
  verdict: string | null;
  batchId: string | null;
  batchNo: string | null;
  issuerName: string | null;
  issuedAt: string | null;
  validUntil: string | null;
  validity: {state: string; text: string};
  version: number;
  product: {sku: string; name: string} | null;
  manufacturer: string | null;
}
export interface CoaDetail {
  id: string;
  coaNo: string;
  source: 'MANUFACTURER' | 'INDEPENDENT';
  status: string;
  verdict: string | null;
  version: number;
  certificateRef: string | null;
  batchNoOnDocument: string | null;
  batch: {batchId: string; batchNo: string; mfgDate: string | null; expiryDate: string | null; serialized: boolean} | null;
  product: Product | null;
  sample: {id: string; sampleNo: string; status: string; labRef: string | null} | null;
  lab: {id: string; name: string; accreditation: string | null} | null;
  issuerName: string | null;
  analystName: string | null;
  signatoryName: string | null;
  issuedAt: string | null;
  validUntil: string | null;
  validity: {state: string; text: string};
  qrMapping: {serialized: boolean; unitsReceived: number; text: string} | null;
  mapping: {confirmed: boolean; confirmedBy: string | null; confirmedAt: string | null; candidates: {batchId: string; batchNo: string}[]};
  document: {url: string | null} | null;
  results: {paramCode: string; paramName: string; unit: string | null; rule: string; specLabel: string; valueNum: number | null; valueText: string | null; value: string; verdict: string; critical: boolean}[];
  summary: {conforms: number; fails: number; review: number};
  entered: {by: string | null; at: string | null};
  signature: {state: 'SIGNED' | 'PENDING'; reviewedBy: string | null; reviewedAt: string | null; note: string | null};
  publishedAt: string | null;
  mismatch: unknown;
  note: string | null;
  /** confirm-mapping | enter-results | approve | reject | quality-release */
  actions: string[];
}

// ── labs / specs ──
export interface Lab {
  id: string;
  code: string;
  name: string;
  accreditation: string | null;
  type: 'IN_HOUSE' | 'EXTERNAL';
  tatDays: number;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  address: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  version: number;
  connector: {mode: string; status: string; lastSyncAt: string | null; note: string};
  latestSample: {sampleNo: string; at: string} | null;
}
export interface SpecParam {code: string; name: string; unit: string | null; rule: string; min: number | null; max: number | null; expectedText: string | null; critical: boolean; specLabel: string}
export interface Spec {
  variantId: string | null;
  product: (Product & {packLabel?: string | null; imageUrl?: string | null}) | null;
  configured: boolean;
  releaseMode: string;
  sampleOnReceipt: boolean;
  sampleQty: number;
  sampleUnit: string;
  defaultLabId: string | null;
  coaValidityDays: number | null;
  isActive: boolean;
  version: number;
  params: SpecParam[];
  note: string | null;
  updatedAt: string | null;
}
export interface SpecHistory {version: number; changedBy: string; changedAt: string; reason: string; snapshot: unknown}

// ── batch decisions (W16.07) + recalls (W14.06 / W14.11) ──
export interface ReleaseCheck {
  batchId: string;
  batchNo: string;
  product: Product | null;
  state: string;
  version: number;
  releaseMode: string;
  banner: {code: string; text: string} | null;
  checklist: {key: string; label: string; state: string; detail: string | null}[];
  canRelease: boolean;
  blockers: string[];
  lastDecision: Decision | null;
}
export interface Decision {
  id: string;
  decisionNo: string;
  batchId: string;
  kind: 'RELEASE' | 'QUARANTINE' | 'RECALL';
  status: string;
  remarks: string;
  checklist: unknown;
  coaIds: string[];
  stateVersion: number;
  decidedBy: string;
  decidedAt: string;
  plannedAt: string | null;
  completedAt: string | null;
  stuck: boolean;
  progress: {total: number | null; done: number; failed: number; pending: number};
  tasks: {warehouseId: string; status: string; qtyMoved: number | null; attempts: number; lastError: string | null; updatedAt: string}[];
  evidence?: {url: string | null}[];
}
export const RECALL_STATUSES = ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CLOSED'] as const;
export interface Recall {
  id: string;
  recallNo: string;
  batchId: string;
  batchNo: string | null;
  status: (typeof RECALL_STATUSES)[number];
  statusLabel: string;
  reason: string;
  auto: boolean;
  recallDecisionId: string | null;
  initiatedBy: string | null;
  initiatedAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  closedAt: string | null;
  closeNote: string | null;
  notices: {total: number; acknowledged: number};
  completenessPct: number | null;
  version: number;
}
type StockRow = {warehouseId: string; available: number; qcHold: number; reserved: number; quarantined: number; damaged: number; expired: number; returned: number; onHand: number};
export interface RecallTrace {
  recallId: string;
  batchId: string;
  warehouses: StockRow[] | 'NOT_AVAILABLE';
  inTransit: unknown;
  delivered: {units: number; buyers: number; shipments: {shipmentId: string; orderId: string; orderNo: string | null; warehouseId: string; qty: number; dispatchedAt: string | null}[]};
}
export interface RecallNotice {userId: string; orderNo: string | null; channel: string; status: 'SENT' | 'ACKNOWLEDGED'; sentAt: string; lastSentAt: string | null; resendCount: number; ackAt: string | null}

export interface QualityAuditRow {
  id: string;
  actorUserId: string | null;
  actorType: string;
  action: string;
  targetType: string;
  targetId: string;
  warehouseId: string | null;
  before: unknown;
  after: unknown;
  reason: string | null;
  requestId: string | null;
  ip: string | null;
  at: string;
}

/* ════════════════════════════════ warehouse-service: cold chain ════════════════════════════════ */

export interface ColdDevice {
  id: string;
  warehouseId: string;
  zoneId: string | null;
  kind: 'SENSOR' | 'GATEWAY';
  code: string;
  name: string;
  gatewayId: string | null;
  model: string | null;
  serialNo: string | null;
  intervalSeconds: number;
  calibratedUntil: string | null;
  status: 'ACTIVE' | 'RETIRED';
  lastReadingAt: string | null;
  lastTempC: number | null;
  online: boolean;
  offlineSince: string | null;
  version: number;
}
export interface GatewayKey {id: string; kid: string; createdBy: string; createdAt: string; revokedAt: string | null; revokedBy: string | null; lastUsedAt: string | null}
export interface ColdDeviceDetail extends ColdDevice {
  keys: GatewayKey[];
}
export interface Excursion {
  id: string;
  excNo: string;
  warehouseId: string;
  zoneId: string | null;
  deviceId: string;
  policyId: string | null;
  kind: string;
  status: 'OPEN' | 'RECOVERED' | 'UNDER_INVESTIGATION' | 'CLOSED' | 'DISMISSED';
  statusLabel: string;
  level: number;
  levelLabel: string;
  startedAt: string;
  endedAt: string | null;
  minutesOut: number;
  peakC: number;
  lastC: number;
  holdIds: string[];
  investigationId: string | null;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  raisedBy: string | null;
  reason: string | null;
  closedAt: string | null;
  closeReason: string | null;
  version: number;
}
export interface ExcursionDetail extends Excursion {
  device: {id: string; code: string; name: string} | null;
  evidence: {hour: string; minC: number; maxC: number; avgC: number; readings: number}[];
  mktC: number | null;
  history: {id: string; actorUserId: string | null; action: string; reason: string | null; createdAt: string}[];
}
type RoomFacts = {humidityPct: number | null; capacity: {units: number}; occupancy: {units: number; pct: number | null}};
export interface ColdDashboard {
  warehouseId: string;
  rooms: (RoomFacts & {
    zoneId: string;
    code: string;
    name: string;
    temperatureClass: string;
    minC: number | null;
    maxC: number | null;
    tempC: number | null;
    state: 'OK' | 'EXCURSION' | 'OFFLINE';
    openExcursion: {id: string; excNo: string; level: number; startedAt: string} | null;
    sensors: number;
    sensorsOffline: number;
  })[];
  excursions: {open: number; recovered: number; investigating: number};
  activeHolds: number;
  coldOrdersQueue: number;
  deviceHealth: {sensors: number; online: number; offline: number; neverReported: number; calibrationDue30d: number};
  asOf: string;
}
export interface ColdLimits {policyId: string | null; minC: number; maxC: number; hardMinC: number; hardMaxC: number; warnAfterMin: number; criticalAfterMin: number; holdAfterMin: number}
export interface ColdRoom extends RoomFacts {
  zoneId: string;
  code: string;
  name: string;
  temperatureClass: string;
  limits: ColdLimits | null;
  window: '6h' | '24h' | '7d';
  sensors: ColdDevice[];
  series: {deviceId: string; at: string; tempC: number; humidityPct?: number | null; minC?: number; maxC?: number}[];
  bays: {binId: string; code: string | null; units: number; batches: number}[];
  excursions: Excursion[];
}
export interface ColdReading {deviceId: string; at: string; tempC: number; humidity: number | null; source: 'GATEWAY' | 'MANUAL'; reason: string | null}
export interface ColdReport {
  warehouseId: string;
  from: string;
  to: string;
  devices: {deviceId: string; code: string; name: string; zoneId: string | null; readings: number; expected: number; syncPct: number; minC: number | null; maxC: number | null; avgC: number | null; mktC: number | null; excursions: number; calibratedUntil: string | null}[];
}
export type PolicyStatus = 'DRAFT' | 'ACTIVE' | 'SUPERSEDED' | 'RETIRED';
export interface AlarmPolicy {
  id: string;
  name: string;
  scopeKey: string;
  minC: number;
  maxC: number;
  hardMinC: number;
  hardMaxC: number;
  warnAfterMin: number;
  criticalAfterMin: number;
  holdAfterMin: number;
  spikeDeltaC: number | null;
  spikeWithinSec: number | null;
  offlineAfterMin: number;
  status: PolicyStatus;
  reference: string | null;
  remarks: string | null;
  createdBy: string;
  createdAt: string;
  activatedBy: string | null;
  activatedAt: string | null;
  endedAt: string | null;
  version: number;
}
export interface StabilityPolicy {
  id: string;
  name: string;
  scopeKey: string;
  minC: number;
  maxC: number;
  maxExcursionMinutes: number;
  maxMktC: number | null;
  requiresLogger: boolean;
  coolant: string | null;
  maxTransitHours: number | null;
  status: PolicyStatus;
  reference: string | null;
  createdBy: string;
  createdAt: string;
  activatedBy: string | null;
  activatedAt: string | null;
  endedAt: string | null;
  version: number;
}
export type AlarmInput = {name: string; minC: number; maxC: number; hardMinC: number; hardMaxC: number; warnAfterMin: number; criticalAfterMin: number; holdAfterMin: number; spikeDeltaC?: number | null; spikeWithinSec?: number | null; offlineAfterMin?: number; remarks?: string | null; warehouseId?: string | null; zoneId?: string | null};
export type StabilityInput = {name: string; scopeKey: string; minC: number; maxC: number; maxExcursionMinutes: number; maxMktC?: number | null; requiresLogger?: boolean; coolant?: string | null; maxTransitHours?: number | null};
export interface Qualification {id: string; warehouseId: string; zoneId: string; kind: 'IQ' | 'OQ' | 'PQ' | 'MAPPING'; performedAt: string; validUntil: string; result: 'PASS' | 'FAIL'; reportKey: string | null; notes: string | null; createdBy: string; createdAt: string}
export interface Calibration {id: string; deviceId: string; calibratedAt: string; validUntil: string; certificateNo: string | null; mediaKey: string | null; createdBy: string; createdAt: string}
export interface CalendarItem {type: string; refId: string; warehouseId: string; label: string; dueOn: string; state: 'OVERDUE' | 'DUE'}
export interface AssetKpis {warehouseId: string; byKind: Record<string, Record<string, number>>; loggerCalibrationExpired: number; loggerCalibrationDue30d: number; coolant: {conditioned: number; notConditioned: number; validHours: number}}
export interface BatchExposure {
  batchId: string;
  batchNo: string;
  cumulativeMinutes: number;
  excursionMktC: number | null;
  policy: {id: string; name: string; maxExcursionMinutes: number; maxMktC: number | null} | null;
  status: 'WITHIN' | 'EXCEEDED' | 'NO_POLICY';
  remainingMinutes: number | null;
  excursions: {excursionId: string; warehouseId: string; minutes: number; peakC: number; at: string}[];
}
export interface PackingSpec {
  shipmentId: string;
  shipmentNo: string;
  status: string;
  coldRequired: boolean;
  range: {minC: number; maxC: number} | null;
  incompatible: boolean;
  requirement: {shipper: boolean; logger: boolean; seal: boolean; coolant: string | null; maxTransitHours: number | null; policies: {id: string; name: string; scopeKey: string}[]};
  boxes: {boxNo: number | string; status: string; shipperTag: string | null; loggerSerial: string | null; sealNo: string | null; coolantCount: number; missing: string[]; ok: boolean}[];
  coolantStock: {conditioned: number; notConditioned: number; validHours: number};
  ready: boolean;
}

/* ════════════════════════════════ warehouse-service: quarantine ════════════════════════════════ */

export const HOLD_REASONS = ['DAMAGE', 'TEMPERATURE', 'CONTAMINATION', 'COA_FAIL', 'LABEL_ERROR', 'CUSTOMER_COMPLAINT', 'RECALL', 'SUSPECTED_COUNTERFEIT', 'OTHER'] as const;
export const WRITE_OFF_REASONS = ['EXPIRY', 'AGEING', 'VENDOR_CAUSED', 'DAMAGE', 'LOSS'] as const;
export interface QuarantineKpis {
  holds: {open: number; units: number; byReason: {reasonCode: string; holds: number; units: number}[]};
  investigationsOpen: number;
  releasePending: number;
  nearExpiry: {'0-30': number; '31-60': number; '61-90': number};
  expired: {units: number; batches: number};
  recallActive: number;
  rtvPending: number;
  disposalPending: number;
}
export interface TimelineEntry {id: string; actorUserId: string | null; action: string; reason: string | null; createdAt: string}
export interface Hold {
  id: string;
  holdNo: string;
  warehouseId: string;
  variantId: string;
  batchId: string;
  binId: string | null;
  qty: number;
  reasonCode: string;
  source: string;
  sourceRef: string | null;
  notes: string;
  status: 'ACTIVE' | 'UNDER_INVESTIGATION' | 'DISPOSITION_PENDING' | 'CLOSED' | 'CANCELLED';
  statusLabel: string;
  investigationId: string | null;
  dispositionType: 'RELEASE' | 'RTV' | 'DISPOSAL' | null;
  dispositionId: string | null;
  outcome: string | null;
  exceptionId: string | null;
  createdBy: string | null;
  createdAt: string;
  closedAt: string | null;
  closeReason: string | null;
  version: number;
}
export interface HoldRow extends Hold {
  product: {sku: string; name: string} | null;
  batchNo: string | null;
  expiryDate: string | null;
}
export interface Investigation {
  id: string;
  qiNo: string;
  warehouseId: string;
  source: 'HOLD' | 'EXCURSION' | 'RETURN' | 'COA';
  sourceId: string;
  batchId: string | null;
  status: 'OPEN' | 'SUBMITTED' | 'DECIDED' | 'CANCELLED';
  statusLabel: string;
  checklist: {key: string; label: string; done: boolean; note?: string | null}[];
  findings: string | null;
  rootCause: string | null;
  evidenceKeys: string[];
  decision: 'RELEASE' | 'RTV' | 'DISPOSAL' | null;
  decisionNote: string | null;
  openedBy: string;
  openedAt: string;
  submittedBy: string | null;
  submittedAt: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  cancelReason: string | null;
  version: number;
  timeline?: TimelineEntry[];
}
export interface HoldDetail extends Hold {
  positions: {positionId: string; qty: number}[];
  evidenceKeys: string[];
  batch: {id: string; batchNo: string; expiryDate: string | null; qualityState: string | null; qualityBlocked: boolean} | null;
  product: Product | null;
  investigation: Investigation | null;
  timeline: TimelineEntry[];
}
export type ExpiryBucket = '0-30' | '31-60' | '61-90' | 'expired';
export interface ExpiryPosition {
  positionId: string;
  warehouseId: string;
  product: {variantId: string; sku: string; name: string; packLabel: string};
  batch: {id: string; batchNo: string};
  binId: string | null;
  ownerType: 'SOR' | 'FARMX' | 'JIT';
  vendorId: string | null;
  expiryDate: string;
  daysToExpiry: number;
  ladder: {tier: string; label: string};
  available: number;
  qcHold: number;
  reserved: number;
  quarantined: number;
  damaged: number;
  expired: number;
  onHand: number;
  rtvEligible: boolean;
}
export interface WriteOff {
  id: string;
  woNo: string;
  warehouseId: string;
  variantId: string;
  batchId: string;
  source: 'HOLD' | 'EXPIRY' | 'DAMAGE';
  sourceId: string | null;
  reasonCode: string;
  reason: string;
  qty: number;
  valuePaise: number;
  vendorBornePaise: number;
  farmxBornePaise: number;
  manualCost: boolean;
  status: 'DRAFT' | 'PENDING_QA' | 'PENDING_FINANCE' | 'APPROVED' | 'POSTED' | 'REJECTED' | 'CANCELLED';
  statusLabel: string;
  approvalTier: number | null;
  requiredPermission: string | null;
  evidenceKeys: string[];
  certificateKey: string | null;
  createdBy: string;
  createdAt: string;
  submittedBy: string | null;
  qaBy: string | null;
  qaAt: string | null;
  financeBy: string | null;
  financeAt: string | null;
  postedAt: string | null;
  rejectReason: string | null;
  cancelReason: string | null;
  version: number;
  lines: {lineNo: number; positionId: string; fromStatus: string; ownerType: string; vendorId: string | null; qty: number; unitCostPaise: number; costBasis: string; valuePaise: number; borneBy: 'FARMX' | 'VENDOR'}[];
  timeline?: TimelineEntry[];
}

/* ════════════════════════════════ warehouse-service: compliance (reads) ════════════════════════════════ */

export interface ComplianceKpis {
  tabs: {key: string; label: string; count: number}[];
  autoAuditAvgMinutes: number | null;
  blockedOrders: number;
  eWayToReview: number;
  coverage: {coaVerifiedPct: number | null; licencesValidPct: number | null; rxDocumentedPct: number | null};
  statePortalSync: null;
  modules: {statePortal: boolean; ocr: boolean; whatsapp: boolean};
  asOf: string;
}
export interface ComplianceRule {
  id: string;
  ruleKey: string;
  versionNo: number;
  name: string;
  appliesWhen: {drugSchedules?: string[]; antimicrobial?: boolean; vetConsult?: boolean; hazardous?: boolean; hazardClasses?: string[]};
  requiredChecks: string[];
  legalBasis: string | null;
  periodLimitQty: number | null;
  isActive: boolean;
  effectiveFrom: string;
  status: string;
  state?: string;
  makerId: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  version: number;
  createdAt: string;
}
export interface BuyerLicence {id: string; customerUserId: string; type: string; licenceNo: string; issuerName: string | null; validUntil: string; sourceCaseId: string; verifiedBy: string; verifiedAt: string; state: 'VALID' | 'EXPIRED'}
export interface ComplianceAuditRow {id: string; at: string; actor: {id: string; name: string | null; role: null} | null; event: string; entityType: string; entityRef: string; result: string; reason: string | null}
export interface Prescription {
  id: string;
  rxRef: string | null;
  farm: {id: string; code: null; name: string | null} | null;
  doctorName: string | null;
  doctorRegNo: string | null;
  validUntil: string | null;
  variant: {variantId: string; name: string | null} | null;
  moreLines: number;
  orderNo: string | null;
  caseNo: string;
  status: 'VALID' | 'EXPIRED' | 'PENDING' | 'REJECTED';
}
export interface ComplianceDocument {id: string; docType: 'INVOICE' | 'LR_COPY' | 'EWAY_BILL' | 'CHALLAN'; refNo: string; warehouseId: string; status: string; value: number | null; link: {kind: string; id: string}; at: string}
export interface ComplianceCaseCard {id: string; caseNo: string; orderNo: string; customer: string | null; status: string; skuLabel: string; restrictedCount: number; slaDueAt: string; overdue: boolean}
export interface RestrictedLedger {
  caseId: string;
  lines: {
    lineNo: number;
    variantId: string;
    sku: string | null;
    name: string | null;
    drugSchedule: string | null;
    antimicrobial: boolean;
    hazardClass: string | null;
    qty: number;
    proposedLot: {batchNo: string; expiryDate: string | null; positionId: string; bin: string | null} | null;
    secureZone: string | null;
    status: 'CLEARED' | 'PENDING';
    customerPeriod: {qty: number; orders: number};
  }[];
  periodDays: number;
}
export interface EwayBill {
  id: string;
  ewbNo: string;
  subjectType: 'SHIPMENT' | 'TRANSFER' | 'RTV';
  subjectId: string;
  subjectNo: string;
  warehouseId: string;
  value: number | null;
  vehicleNo: string | null;
  validUntil: string | null;
  hoursLeft: number | null;
  status: 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'CANCELLED';
  cancelReason: string | null;
  version: number;
  createdAt: string;
  history?: {id: string; kind: string; vehicleNo: string | null; validUntil: string | null; remainingKm: number | null; currentPlace: string | null; reason: string | null; by: string | null; at: string}[];
}
export interface FulfilmentException {
  id: string;
  exNo: string;
  type: string;
  typeLabel: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: string;
  title: string;
  orderNo: string | null;
  warehouse: {id: string; code: string | null; name: string | null};
  sku: string | null;
  productName: string | null;
  impactedQty: number;
  slaDueAt: string | null;
  overdue: boolean;
  createdAt: string;
  assignedTo: {id: string; name: string | null} | null;
}

type Query = Record<string, string | number | boolean | undefined>;
type Paged = {cursor?: string; limit?: number};

export const qualityRepository = {
  /* ── quality-service ── */
  dashboard: (query: {from: string; to: string; warehouseId?: string}, o: Sig = {}) => op('GET /v1/quality/dashboard').call<QualityDashboard>({query: q(query), signal: o.signal}),
  sampleSummary: (warehouseId: string | undefined, o: Sig = {}) => op('GET /v1/quality/samples/summary').call<SampleSummary>({query: q({warehouseId}), signal: o.signal}),
  samples: (query: {warehouseId?: string; bucket?: SampleBucket; status?: string; labId?: string; batchId?: string; q?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/quality/samples').page<SampleRow>({query: q(query), signal: o.signal}),
  sample: (id: string, o: Sig = {}) => op('GET /v1/quality/samples/{id}').call<SampleDetail>({params: {id}, signal: o.signal}),
  createSample: (body: {batchId: string; warehouseId: string; cnNo?: string; qty: number; qtyUnit?: string; labId?: string}, idempotencyKey: string) =>
    op('POST /v1/quality/samples').call<{id: string; sampleNo: string; status: string; version: number}>({body: q(body), idempotencyKey}),
  sampleAction: (id: string, action: SampleAction, body: SampleActionBody, idempotencyKey: string) => {
    const o = {params: {id}, body: q(body), idempotencyKey};
    switch (action) {
      case 'collect':
        return op('POST /v1/quality/samples/{id}/collect').call<unknown>(o);
      case 'send':
        return op('POST /v1/quality/samples/{id}/send').call<unknown>(o);
      case 'lab-status':
        return op('POST /v1/quality/samples/{id}/lab-status').call<unknown>(o);
      case 'flag':
        return op('POST /v1/quality/samples/{id}/flag').call<unknown>(o);
      case 'cancel':
        return op('POST /v1/quality/samples/{id}/cancel').call<unknown>(o);
    }
  },
  sampleResults: (id: string, body: {results: ResultInput[]; expectedVersion: number; receipt?: string} & CertFields, idempotencyKey: string) =>
    op('PUT /v1/quality/samples/{id}/results').call<unknown>({params: {id}, body: q(body), idempotencyKey}),

  coas: (query: {batchId?: string; status?: string; source?: string; expiringWithinDays?: number; q?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/quality/coas').page<CoaRow>({query: q(query), signal: o.signal}),
  coa: (id: string, o: Sig = {}) => op('GET /v1/quality/coas/{id}').call<CoaDetail>({params: {id}, signal: o.signal}),
  /** COA PDF / image → a media receipt (purpose wms_document; quality-service verifies the uploader). */
  uploadDocument: (file: File) => uploadFile<{receipt: string}>(`${opPath('POST /v1/upload')}?purpose=wms_document`, file),
  uploadCoa: (body: {receipt: string; batchNo: string; variantId?: string; cnNo?: string} & CertFields, idempotencyKey: string) =>
    op('POST /v1/quality/coas').call<{id: string}>({body: q(body), idempotencyKey}),
  confirmMapping: (id: string, body: {batchId?: string; expectedVersion: number}, idempotencyKey: string) =>
    op('POST /v1/quality/coas/{id}/confirm-mapping').call<unknown>({params: {id}, body: q(body), idempotencyKey}),
  coaResults: (id: string, body: {results: ResultInput[]; expectedVersion: number} & CertFields, idempotencyKey: string) =>
    op('PUT /v1/quality/coas/{id}/results').call<unknown>({params: {id}, body: q(body), idempotencyKey}),

  labs: (status: 'ACTIVE' | 'INACTIVE' | undefined, o: Sig = {}) => op('GET /v1/quality/labs').call<Lab[]>({query: q({status}), signal: o.signal}),
  lab: (id: string, o: Sig = {}) => op('GET /v1/quality/labs/{id}').call<Lab>({params: {id}, signal: o.signal}),
  /** Read-only connector check (same quality.view guard; no state change). */
  testLab: (id: string, idempotencyKey: string) => op('POST /v1/quality/labs/{id}/test-connection').call<{labId: string; mode: string; status: string; note: string}>({params: {id}, idempotencyKey}),

  specs: (query: {q?: string} & Paged, o: Sig = {}) => op('GET /v1/quality/specs').page<Spec>({query: q(query), signal: o.signal}),
  spec: (variantId: string, o: Sig = {}) => op('GET /v1/quality/specs/{variantId}').call<Spec>({params: {variantId}, signal: o.signal}),
  specHistory: (variantId: string, o: Sig = {}) => op('GET /v1/quality/specs/{variantId}/history').call<SpecHistory[]>({params: {variantId}, signal: o.signal}),

  releaseCheck: (batchId: string, o: Sig = {}) => op('GET /v1/quality/batches/{batchId}/release-check').call<ReleaseCheck>({params: {batchId}, signal: o.signal}),
  decisions: (batchId: string, o: Sig = {}) => op('GET /v1/quality/batches/{batchId}/decisions').call<Decision[]>({params: {batchId}, signal: o.signal}),
  /** Panel: kind QUARANTINE only (RELEASE / RECALL need GLOBAL keys or a recall case). */
  quarantineBatch: (batchId: string, body: {remarks: string; expectedVersion: number}, idempotencyKey: string) =>
    op('POST /v1/quality/batches/{batchId}/decisions').call<Decision>({params: {batchId}, body: {kind: 'QUARANTINE', ...body}, idempotencyKey}),
  decision: (id: string, o: Sig = {}) => op('GET /v1/quality/decisions/{id}').call<Decision>({params: {id}, signal: o.signal}),
  retryDecision: (id: string, idempotencyKey: string) => op('POST /v1/quality/decisions/{id}/retry').call<Decision>({params: {id}, idempotencyKey}),

  recalls: (query: {status?: string; batchId?: string} & Paged, o: Sig = {}) => op('GET /v1/quality/recalls').page<Recall>({query: q(query), signal: o.signal}),
  recall: (id: string, o: Sig = {}) => op('GET /v1/quality/recalls/{id}').call<Recall & {evidenceKeys: string[]; quarantineDecisionId: string | null}>({params: {id}, signal: o.signal}),
  recallTrace: (id: string, o: Sig = {}) => op('GET /v1/quality/recalls/{id}/trace').call<RecallTrace>({params: {id}, signal: o.signal}),
  recallNotices: (id: string, o: Sig = {}) => op('GET /v1/quality/recalls/{id}/notices').call<{items: RecallNotice[]}>({params: {id}, signal: o.signal}),
  recallReportPath: (id: string) => opPath('GET /v1/quality/recalls/{id}/report.csv', {id}),
  openRecall: (body: {batchId: string; reason: string}, idempotencyKey: string) => op('POST /v1/quality/recalls').call<Recall>({body, idempotencyKey}),
  closeRecall: (id: string, body: {expectedVersion: number; note?: string}, idempotencyKey: string) =>
    op('POST /v1/quality/recalls/{id}/close').call<Recall>({params: {id}, body: q(body), idempotencyKey}),
  resendNotices: (id: string, idempotencyKey: string) => op('POST /v1/quality/recalls/{id}/notices/resend').call<{recallId: string; resent: number; cooldownMinutes: number}>({params: {id}, idempotencyKey}),

  qualityAudit: (query: {targetType?: string; targetId?: string; actorUserId?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/quality/audit').page<QualityAuditRow>({query: q(query), signal: o.signal}),

  /* ── cold chain ── */
  coldDashboard: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/coldchain/dashboard').call<ColdDashboard>({query: {warehouseId}, signal: o.signal}),
  coldRoom: (zoneId: string, query: {warehouseId: string; window?: '6h' | '24h' | '7d'}, o: Sig = {}) =>
    op('GET /v1/wms/coldchain/rooms/{zoneId}').call<ColdRoom>({params: {zoneId}, query: q(query), signal: o.signal}),
  readings: (query: {warehouseId: string; zoneId?: string; deviceId?: string; from: string; to: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/coldchain/readings').page<ColdReading>({query: q(query), signal: o.signal}),
  coldReport: (query: {warehouseId: string; zoneId?: string; deviceId?: string; from: string; to: string}, o: Sig = {}) =>
    op('GET /v1/wms/coldchain/reports').call<ColdReport>({query: q(query), signal: o.signal}),
  coldReportCsvPath: () => opPath('GET /v1/wms/coldchain/reports/export.csv'),
  devices: (query: {warehouseId?: string; zoneId?: string; kind?: string; status?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/coldchain/devices').page<ColdDevice>({query: q(query), signal: o.signal}),
  device: (id: string, o: Sig = {}) => op('GET /v1/wms/coldchain/devices/{id}').call<ColdDeviceDetail>({params: {id}, signal: o.signal}),
  createDevice: (body: {warehouseId: string; kind: 'SENSOR' | 'GATEWAY'; code: string; name: string; zoneId?: string | null; gatewayId?: string | null; model?: string | null; serialNo?: string | null; intervalSeconds?: number}, idempotencyKey: string) =>
    op('POST /v1/wms/coldchain/devices').call<ColdDeviceDetail>({body: q(body), idempotencyKey}),
  updateDevice: (id: string, body: {expectedVersion: number; name?: string; zoneId?: string | null; gatewayId?: string | null; model?: string | null; serialNo?: string | null; intervalSeconds?: number}, idempotencyKey: string) =>
    op('PATCH /v1/wms/coldchain/devices/{id}').call<ColdDeviceDetail>({params: {id}, body, idempotencyKey}),
  retireDevice: (id: string, body: {expectedVersion: number; reason: string}, idempotencyKey: string) =>
    op('POST /v1/wms/coldchain/devices/{id}/retire').call<ColdDeviceDetail>({params: {id}, body, idempotencyKey}),
  issueKey: (id: string, idempotencyKey: string) => op('POST /v1/wms/coldchain/devices/{id}/keys').call<{gatewayId: string; kid: string; key: string; header: string; shownOnce: true}>({params: {id}, idempotencyKey}),
  revokeKey: (kid: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/coldchain/keys/{kid}/revoke').call<{kid: string; revoked: true}>({params: {kid}, body: {reason}, idempotencyKey}),
  manualReading: (id: string, body: {at: string; tempC: number; humidity?: number | null; reason: string}, idempotencyKey: string) =>
    op('POST /v1/wms/coldchain/devices/{id}/readings').call<unknown>({params: {id}, body: q(body), idempotencyKey}),

  excursions: (query: {warehouseId?: string; zoneId?: string; deviceId?: string; status?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/coldchain/excursions').page<Excursion>({query: q(query), signal: o.signal}),
  excursion: (id: string, o: Sig = {}) => op('GET /v1/wms/coldchain/excursions/{id}').call<ExcursionDetail>({params: {id}, signal: o.signal}),
  excursionCsvPath: (id: string) => opPath('GET /v1/wms/coldchain/excursions/{id}/report.csv', {id}),
  raiseExcursion: (body: {deviceId: string; tempC?: number | null; reason: string}, idempotencyKey: string) =>
    op('POST /v1/wms/coldchain/excursions').call<ExcursionDetail>({body: q(body), idempotencyKey}),
  excursionStep: (id: string, step: 'acknowledge' | 'investigate' | 'dismiss' | 'close', body: {expectedVersion: number; note?: string; reason?: string}, idempotencyKey: string) => {
    const o = {params: {id}, body: q(body), idempotencyKey};
    switch (step) {
      case 'acknowledge':
        return op('POST /v1/wms/coldchain/excursions/{id}/acknowledge').call<ExcursionDetail>(o);
      case 'investigate':
        return op('POST /v1/wms/coldchain/excursions/{id}/investigate').call<ExcursionDetail>(o);
      case 'dismiss':
        return op('POST /v1/wms/coldchain/excursions/{id}/dismiss').call<ExcursionDetail>(o);
      case 'close':
        return op('POST /v1/wms/coldchain/excursions/{id}/close').call<ExcursionDetail>(o);
    }
  },

  alarmPolicies: (query: {scopeKey?: string; status?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/coldchain/alarm-policies').page<AlarmPolicy>({query: q(query), signal: o.signal}),
  alarmPolicy: (id: string, o: Sig = {}) => op('GET /v1/wms/coldchain/alarm-policies/{id}').call<AlarmPolicy>({params: {id}, signal: o.signal}),
  createAlarm: (body: AlarmInput, idempotencyKey: string) => op('POST /v1/wms/coldchain/alarm-policies').call<AlarmPolicy>({body: q(body), idempotencyKey}),
  updateAlarm: (id: string, body: Partial<AlarmInput> & {expectedVersion: number}, idempotencyKey: string) =>
    op('PATCH /v1/wms/coldchain/alarm-policies/{id}').call<AlarmPolicy>({params: {id}, body, idempotencyKey}),
  activateAlarm: (id: string, body: {expectedVersion: number; reference?: string | null; remarks?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/coldchain/alarm-policies/{id}/activate').call<AlarmPolicy>({params: {id}, body: q(body), idempotencyKey}),
  retireAlarm: (id: string, body: {expectedVersion: number; reason: string}, idempotencyKey: string) =>
    op('POST /v1/wms/coldchain/alarm-policies/{id}/retire').call<AlarmPolicy>({params: {id}, body, idempotencyKey}),

  stabilityPolicies: (query: {scopeKey?: string; status?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/coldchain/stability-policies').page<StabilityPolicy>({query: q(query), signal: o.signal}),
  stabilityPolicy: (id: string, o: Sig = {}) => op('GET /v1/wms/coldchain/stability-policies/{id}').call<StabilityPolicy>({params: {id}, signal: o.signal}),
  createStability: (body: StabilityInput, idempotencyKey: string) => op('POST /v1/wms/coldchain/stability-policies').call<StabilityPolicy>({body: q(body), idempotencyKey}),
  updateStability: (id: string, body: Partial<StabilityInput> & {expectedVersion: number}, idempotencyKey: string) =>
    op('PATCH /v1/wms/coldchain/stability-policies/{id}').call<StabilityPolicy>({params: {id}, body, idempotencyKey}),
  activateStability: (id: string, body: {expectedVersion: number; reference?: string | null; remarks?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/coldchain/stability-policies/{id}/activate').call<StabilityPolicy>({params: {id}, body: q(body), idempotencyKey}),
  retireStability: (id: string, body: {expectedVersion: number; reason: string}, idempotencyKey: string) =>
    op('POST /v1/wms/coldchain/stability-policies/{id}/retire').call<StabilityPolicy>({params: {id}, body, idempotencyKey}),
  batchExposure: (batchId: string, o: Sig = {}) => op('GET /v1/wms/coldchain/batches/{batchId}/exposure').call<BatchExposure>({params: {batchId}, signal: o.signal}),

  qualifications: (query: {warehouseId?: string; zoneId?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/coldchain/qualifications').page<Qualification>({query: q(query), signal: o.signal}),
  createQualification: (body: {warehouseId: string; zoneId: string; kind: string; performedAt: string; validUntil: string; result: 'PASS' | 'FAIL'; receipt?: string | null; notes?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/coldchain/qualifications').call<Qualification>({body: q(body), idempotencyKey}),
  calibrations: (query: {warehouseId: string; deviceId?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/coldchain/calibrations').page<Calibration>({query: q(query), signal: o.signal}),
  createCalibration: (body: {deviceId: string; calibratedAt: string; validUntil: string; certificateNo?: string | null; receipt?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/coldchain/calibrations').call<Calibration>({body: q(body), idempotencyKey}),
  calibrationRegisterPath: () => opPath('GET /v1/wms/coldchain/calibrations/register.csv'),
  calendar: (query: {warehouseId?: string; from: string; to: string}, o: Sig = {}) => op('GET /v1/wms/coldchain/calendar').call<CalendarItem[]>({query: q(query), signal: o.signal}),
  assetKpis: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/coldchain/assets/kpis').call<AssetKpis>({query: {warehouseId}, signal: o.signal}),
  conditionCoolant: (body: {warehouseId: string; tags: string[]}, idempotencyKey: string) =>
    op('POST /v1/wms/coldchain/assets/condition').call<{conditioned: number; at: string; validUntil: string}>({body, idempotencyKey}),
  packingSpec: (shipmentId: string, o: Sig = {}) => op('GET /v1/wms/coldchain/packing/{shipmentId}/spec').call<PackingSpec>({params: {shipmentId}, signal: o.signal}),

  /* ── quarantine ── */
  quarantineKpis: (warehouseId: string | undefined, o: Sig = {}) => op('GET /v1/wms/quarantine/kpis').call<QuarantineKpis>({query: q({warehouseId}), signal: o.signal}),
  holds: (query: {warehouseId?: string; status?: string; reasonCode?: string; batchId?: string; q?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/quarantine/holds').page<HoldRow>({query: q(query), signal: o.signal}),
  hold: (id: string, o: Sig = {}) => op('GET /v1/wms/quarantine/holds/{id}').call<HoldDetail>({params: {id}, signal: o.signal}),
  createHold: (body: {warehouseId: string; batchId: string; binId?: string | null; qty?: number; reasonCode: string; notes: string}, idempotencyKey: string) =>
    op('POST /v1/wms/quarantine/holds').call<HoldDetail>({body: q(body), idempotencyKey}),
  escalateHold: (id: string, note: string, idempotencyKey: string) => op('POST /v1/wms/quarantine/holds/{id}/escalate').call<HoldDetail>({params: {id}, body: {note}, idempotencyKey}),
  startInvestigation: (id: string, idempotencyKey: string) => op('POST /v1/wms/quarantine/holds/{id}/investigation').call<Investigation>({params: {id}, idempotencyKey}),
  /** RTV or DISPOSAL only (RELEASE is Super Admin). */
  holdDisposition: (id: string, body: {type: 'RTV' | 'DISPOSAL'; expectedVersion: number; reason: string; reasonCode?: string; unitCostPaise?: number}, idempotencyKey: string) =>
    op('POST /v1/wms/quarantine/holds/{id}/disposition').call<HoldDetail>({params: {id}, body: q(body), idempotencyKey}),
  expiry: (query: {warehouseId?: string; bucket?: ExpiryBucket; ownerType?: string; q?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/quarantine/expiry').page<ExpiryPosition>({query: q(query), signal: o.signal}),
  /** Expired / damaged stock → DISPOSAL write-off (quality.hold_create) or RTV (receiving.debit_note_manage). */
  createDisposition: (
    body: {type: 'RTV' | 'DISPOSAL'; warehouseId: string; batchId: string; fromStatus: 'EXPIRED' | 'DAMAGED'; binId?: string | null; qty?: number; reason: string; reasonCode?: string; unitCostPaise?: number; vendorId?: string},
    idempotencyKey: string,
  ) => op('POST /v1/wms/quarantine/dispositions').call<{id: string; woNo?: string; rtvNo?: string}>({body: q(body), idempotencyKey}),

  investigations: (query: {warehouseId?: string; status?: string; source?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/quarantine/investigations').page<Investigation>({query: q(query), signal: o.signal}),
  investigation: (id: string, o: Sig = {}) => op('GET /v1/wms/quarantine/investigations/{id}').call<Investigation>({params: {id}, signal: o.signal}),
  patchInvestigation: (id: string, body: {expectedVersion: number; checklist?: Investigation['checklist']; findings?: string; rootCause?: string | null}, idempotencyKey: string) =>
    op('PATCH /v1/wms/quarantine/investigations/{id}').call<Investigation>({params: {id}, body, idempotencyKey}),
  submitInvestigation: (id: string, expectedVersion: number, idempotencyKey: string) =>
    op('POST /v1/wms/quarantine/investigations/{id}/submit').call<Investigation>({params: {id}, body: {expectedVersion}, idempotencyKey}),
  decideInvestigation: (id: string, body: {expectedVersion: number; decision: 'RELEASE' | 'RTV' | 'DISPOSAL'; note: string}, idempotencyKey: string) =>
    op('POST /v1/wms/quarantine/investigations/{id}/decide').call<Investigation>({params: {id}, body, idempotencyKey}),
  cancelInvestigation: (id: string, body: {expectedVersion: number; reason: string}, idempotencyKey: string) =>
    op('POST /v1/wms/quarantine/investigations/{id}/cancel').call<Investigation>({params: {id}, body, idempotencyKey}),

  writeOffs: (query: {warehouseId?: string; status?: string; source?: string; batchId?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/quarantine/write-offs').page<WriteOff>({query: q(query), signal: o.signal}),
  writeOff: (id: string, o: Sig = {}) => op('GET /v1/wms/quarantine/write-offs/{id}').call<WriteOff>({params: {id}, signal: o.signal}),
  submitWriteOff: (id: string, expectedVersion: number, idempotencyKey: string) =>
    op('POST /v1/wms/quarantine/write-offs/{id}/submit').call<WriteOff>({params: {id}, body: {expectedVersion}, idempotencyKey}),
  cancelWriteOff: (id: string, body: {expectedVersion: number; reason: string}, idempotencyKey: string) =>
    op('POST /v1/wms/quarantine/write-offs/{id}/cancel').call<WriteOff>({params: {id}, body, idempotencyKey}),
  writeOffCertificate: (id: string, body: {expectedVersion: number; receipt: string}, idempotencyKey: string) =>
    op('POST /v1/wms/quarantine/write-offs/{id}/certificate').call<WriteOff>({params: {id}, body, idempotencyKey}),

  /* ── compliance (reads) ── */
  complianceKpis: (warehouseId: string | undefined, o: Sig = {}) => op('GET /v1/wms/compliance/kpis').call<ComplianceKpis>({query: q({warehouseId}), signal: o.signal}),
  registry: (o: Sig = {}) => op('GET /v1/wms/compliance/registry').call<ComplianceRule[]>({signal: o.signal}),
  rules: (query: {ruleKey?: string; status?: string} & Paged, o: Sig = {}) => op('GET /v1/wms/compliance/rules').page<ComplianceRule>({query: q(query), signal: o.signal}),
  rule: (id: string, o: Sig = {}) => op('GET /v1/wms/compliance/rules/{id}').call<ComplianceRule>({params: {id}, signal: o.signal}),
  buyerLicences: (query: {customerUserId?: string; q?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/compliance/buyer-licences').page<BuyerLicence>({query: q(query), signal: o.signal}),
  complianceAudit: (query: {warehouseId?: string; from?: string; to?: string; entityType?: string; actorId?: string; page?: number; limit?: number}, o: Sig = {}) =>
    op('GET /v1/wms/compliance/audit').page<ComplianceAuditRow>({query: q(query), signal: o.signal}),
  complianceCsvPath: () => opPath('GET /v1/wms/compliance/audit/export.csv'),
  prescriptions: (query: {warehouseId?: string; q?: string; validOn?: string; page?: number; limit?: number}, o: Sig = {}) =>
    op('GET /v1/wms/compliance/prescriptions').page<Prescription>({query: q(query), signal: o.signal}),
  documents: (query: {warehouseId?: string; docType?: string; status?: string; q?: string; from?: string; to?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/compliance/documents').page<ComplianceDocument>({query: q(query), signal: o.signal}),
  /** Read-only case picker for the restricted ledger (case work itself is Prompt 05A). */
  cases: (query: {status?: string; q?: string; warehouseId?: string; page?: number; limit?: number}, o: Sig = {}) =>
    op('GET /v1/wms/compliance/cases').page<ComplianceCaseCard>({query: q(query), signal: o.signal}),
  restrictedLedger: (id: string, o: Sig = {}) => op('GET /v1/wms/compliance/cases/{id}/restricted-ledger').call<RestrictedLedger>({params: {id}, signal: o.signal}),
  ewayBills: (query: {warehouseId?: string; status?: string; subjectType?: string; q?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/compliance/eway-bills').page<EwayBill>({query: q(query), signal: o.signal}),
  ewayBill: (id: string, o: Sig = {}) => op('GET /v1/wms/compliance/eway-bills/{id}').call<EwayBill>({params: {id}, signal: o.signal}),

  /* ── fulfilment exceptions (read list for the Exceptions screen) ── */
  exceptions: (query: {warehouseId?: string; type?: string; status?: string; severity?: string; q?: string} & Paged, o: Sig = {}) =>
    op('GET /v1/wms/fulfilment/exceptions').page<FulfilmentException>({query: q(query as Query), signal: o.signal}),
};

export type {Page};
