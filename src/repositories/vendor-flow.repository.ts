/**
 * Module 11 Vendor & Settlement (Prompt 11) — read-only for the warehouse (D-77 W19 ownership, D-79 P7 vendor damage).
 * Panel routes only: stock/ownership*, vendors (+ ownership rules, title events, SOR due), quarantine/expiry,
 * receiving vendor scorecards, stock/damage-incidents, dispositions, nodes/{id}/storage-charges.
 * Settlement (payables, runs, deductions, statements) exists only at /v1/admin/settlements/* and is NOT called.
 * Vendor master writes, ownership-rule writes / approvals and title approvals are admin: not here.
 * Writes (attestations, damage cancel / execute) send an Idempotency-Key; versioned ones send expectedVersion.
 */
import {op} from '@/api/op';
import type {Page} from '@/api/types';
import {stockRepository, type Ageing, type OwnershipKpis, type OwnershipRow, type OwnerType, type OwnerVendor} from './stock.repository';
import {vendorRepository, type Vendor, type VendorDetail} from './ledger.repository';
import {qualityRepository, type ExpiryBucket, type ExpiryPosition} from './quality.repository';
import {returnsRepository, type SorDue, type VendorReturn} from './returns.repository';
import type {WriteOff} from './quality.repository';
import type {AuditEntry} from './returns.repository';

type Sig = {signal?: AbortSignal};
export const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;

export type {AuditEntry, VendorReturn, WriteOff};
export type {Ageing, ExpiryBucket, ExpiryPosition, OwnershipKpis, OwnershipRow, OwnerType, OwnerVendor, SorDue, Vendor, VendorDetail};

// ── Ownership rules (W19.02, read) ──
export const RULE_STATUSES = ['DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'SUPERSEDED', 'REJECTED'] as const;
export type RuleStatus = (typeof RULE_STATUSES)[number];
export type TitleTrigger = 'RESERVATION' | 'DISPATCH' | 'DELIVERY' | 'FULFILMENT';
export interface OwnershipRule {
  id: string;
  ruleNo: string;
  vendorId: string;
  variantId: string;
  model: OwnerType;
  titleTrigger: TitleTrigger;
  returnWindowDays: number;
  note: string | null;
  status: RuleStatus;
  effectiveFrom: string | null;
  supersededAt: string | null;
  makerId: string;
  submittedAt: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  /** Detail only. */
  history?: AuditEntry[];
}

// ── Title events (W19.03) ──
export type TitleKind = 'TRANSFER' | 'REVERSAL' | 'LOSS';
export interface TitleEvent {
  id: string;
  kind: TitleKind;
  sourceType: string;
  sourceId: string;
  refNo: string | null;
  vendorId: string;
  ownerType: OwnerType;
  warehouseId: string;
  variantId: string;
  batchId: string;
  qty: number;
  shipmentId: string | null;
  orderId: string | null;
  orderLineNo: number | null;
  /** Rupees (number). */
  unitPrice: number | null;
  listPrice: number | null;
  ruleId: string | null;
  titleTrigger: string | null;
  reversesId: string | null;
  occurredAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewRemarks: string | null;
}
export interface TitleTimeline {
  shipmentId: string | null;
  batchId: string | null;
  steps: {step: string; at: string | null; ref: string | null; qty: number | null}[];
  events: TitleEvent[];
}
export interface OwnershipReview {
  id: string;
  warehouseId: string | null;
  remarks: string;
  reviewedBy: string;
  reviewedAt: string;
}

// ── Vendor scorecards (receiving, D-78 N07) ──
export interface ScoreFigures {
  otifPct: number | null;
  receiptVariancePct: number | null;
  rejectionPct: number | null;
  expiryQualityPct: number | null;
  acceptancePct: number | null;
  targets: {otifPct: number; receiptVariancePct: number; rejectionPct: number; expiryQualityPct: number};
  rating: {score: number | null; band: 'A' | 'B' | 'C' | 'D' | null};
}
export interface Scorecard extends ScoreFigures {
  vendorId: string | null;
  from: string;
  to: string;
  receivings: number;
  claims: {active: number; overdueResponses: number};
}
export interface ScorecardRow extends ScoreFigures {
  vendor: {id: string; code: string | null; name: string};
  receivings: number;
  openClaims: number;
}
export interface ScorecardShipment {
  id: string;
  rcvNo: string;
  poNo: string | null;
  receivedAt: string;
  dueAt: string | null;
  onTime: boolean;
  inFull: boolean;
  expected: number;
  counted: number;
  damaged: number;
}
export interface TopVendor {
  vendor: {id: string; name: string | null};
  receivings: number;
}
export type DateRange = {warehouseId?: string; from: string; to: string};

// ── Vendor damage (D-79 P7) ──
export type IncidentStatus = 'AWAITING_ELECTION' | 'RETURN_CHOSEN' | 'DESTROY_CHOSEN' | 'CLOSED';
export interface DamageIncident {
  incidentId: string;
  incidentNo: string;
  consignmentId: string | null;
  vendorId: string;
  nodeId: string;
  variantId: string;
  batchId: string;
  units: number;
  /** Rupees as a decimal string. */
  value: string;
  responsibility: 'VENDOR' | 'FARMX' | 'CARRIER';
  settlementEffect: string;
  returnFreight: string;
  destructionFee: string;
  /** CANCELLED is reported as CLOSED + cancelled: true. */
  status: IncidentStatus;
  cancelled: boolean;
  election: 'RETURN' | 'DESTROY' | null;
  electedAt: string | null;
  dispositionNo: string | null;
  executedAt: string | null;
  reportedAt: string;
  note: string | null;
  version: number;
  item: string;
  batch: string | null;
}
export interface DamageIncidentDetail extends DamageIncident {
  sourceType: 'VARIANCE' | 'HOLD';
  sourceId: string;
  evidence: string[] | null;
  electionNote: string | null;
  cancelReason: string | null;
}
export interface StorageCharges {
  nodeId: string;
  ratePerUnitDay: string | null;
  graceDays: number;
  rateSet: boolean;
  vendors: {vendorId: string; vendorName: string | null; units: number; accrued: string}[];
  items: {
    vendorId: string;
    vendorName: string | null;
    variantId: string;
    sku: string | null;
    item: string | null;
    batchId: string;
    batch: string | null;
    units: number;
    returnDueOn: string;
    chargingSince: string;
    daysCharged: number;
    accrued: string;
  }[];
  capped: boolean;
}

export const vendorFlowRepository = {
  // Vendor stock (W19.01)
  ownership: stockRepository.ownership,
  ownershipKpis: stockRepository.ownershipKpis,
  ownershipAgeing: stockRepository.ownershipAgeing,
  ownershipVendors: stockRepository.ownershipVendors,
  vendors: vendorRepository.list,
  vendor: vendorRepository.get,

  // Consignment ageing (W19.06)
  sorDue: returnsRepository.sorDue,
  expiry: (f: {warehouseId?: string; bucket?: ExpiryBucket; ownerType?: OwnerType; q?: string}, cursor?: string, o: Sig = {}) => qualityRepository.expiry({...f, cursor, limit: 20}, o) as Promise<Page<ExpiryPosition>>,

  // Ownership rules + title events (W19.02 / W19.03)
  rules: (f: {vendorId?: string; variantId?: string; status?: string}, cursor?: string, o: Sig = {}) =>
    op('GET /v1/wms/vendors/ownership-rules').page<OwnershipRule>({query: q({...f, cursor, limit: 20}), signal: o.signal}) as Promise<Page<OwnershipRule>>,
  rule: (id: string, o: Sig = {}) => op('GET /v1/wms/vendors/ownership-rules/{id}').call<OwnershipRule>({params: {id}, signal: o.signal}),
  titleEvents: (f: {vendorId?: string; warehouseId?: string; kind?: TitleKind; reviewed?: boolean; from?: string; to?: string}, cursor?: string, o: Sig = {}) =>
    op('GET /v1/wms/vendors/title-events').page<TitleEvent>({query: q({...f, cursor, limit: 20}), signal: o.signal}) as Promise<Page<TitleEvent>>,
  timeline: (f: {shipmentId: string} | {batchId: string}, o: Sig = {}) => op('GET /v1/wms/vendors/title-events/timeline').call<TitleTimeline>({query: f, signal: o.signal}),
  reviewTitle: (id: string, remarks: string, idempotencyKey: string) => op('POST /v1/wms/vendors/title-events/{id}/review').call<TitleEvent>({params: {id}, body: {remarks}, idempotencyKey}),
  attestOwnership: (warehouseId: string, remarks: string, idempotencyKey: string) => op('POST /v1/wms/stock/ownership/reviews').call<OwnershipReview>({body: {warehouseId, remarks}, idempotencyKey}),

  // Vendor scorecards (receiving)
  topVendors: (r: DateRange & {limit?: number}, o: Sig = {}) => op('GET /v1/wms/receiving/top-vendors').call<TopVendor[]>({query: q(r), signal: o.signal}),
  scorecard: (r: DateRange & {vendorId?: string}, o: Sig = {}) => op('GET /v1/wms/receiving/vendor-scorecard').call<Scorecard>({query: q(r), signal: o.signal}),
  scorecards: (r: DateRange, page: number, limit: number, o: Sig = {}) => op('GET /v1/wms/receiving/vendor-scorecards').page<ScorecardRow>({query: q({...r, page, limit}), signal: o.signal}) as Promise<Page<ScorecardRow>>,
  scorecardShipments: (f: {vendorId: string; from: string; to: string}, cursor?: string, o: Sig = {}) =>
    op('GET /v1/wms/receiving/vendor-scorecard/shipments').page<ScorecardShipment>({query: q({...f, cursor, limit: 20}), signal: o.signal}) as Promise<Page<ScorecardShipment>>,

  // Vendor damage (D-79 P7)
  incidents: (f: {warehouseId?: string; vendorId?: string; status?: string; from?: string; to?: string}, cursor?: string, o: Sig = {}) =>
    op('GET /v1/wms/stock/damage-incidents').page<DamageIncident>({query: q({...f, cursor, limit: 20}), signal: o.signal}) as Promise<Page<DamageIncident>>,
  incident: (id: string, o: Sig = {}) => op('GET /v1/wms/stock/damage-incidents/{id}').call<DamageIncidentDetail>({params: {id}, signal: o.signal}),
  cancelIncident: (id: string, expectedVersion: number, reason: string, idempotencyKey: string) => op('POST /v1/wms/stock/damage-incidents/{id}/cancel').call<DamageIncident>({params: {id}, body: {reason, expectedVersion}, idempotencyKey}),
  dispositionQueue: (f: {warehouseId?: string; vendorId?: string}, cursor?: string, o: Sig = {}) =>
    op('GET /v1/wms/dispositions').page<DamageIncident>({query: q({...f, cursor, limit: 20}), signal: o.signal}) as Promise<Page<DamageIncident>>,
  /** RETURN_CHOSEN: dispositionId = a DISPATCHED / CLOSED return to vendor of this vendor × batch × node; DESTROY_CHOSEN: a POSTED write-off of the batch with its certificate. */
  executeDisposition: (id: string, dispositionId: string, expectedVersion: number, idempotencyKey: string) =>
    op('POST /v1/wms/dispositions/{id}/execute').call<DamageIncident>({params: {id}, body: {dispositionId, expectedVersion}, idempotencyKey}),
  storageCharges: (nodeId: string, o: Sig = {}) => op('GET /v1/wms/nodes/{nodeId}/storage-charges').call<StorageCharges>({params: {nodeId}, signal: o.signal}),
  /** Candidate documents for executing a disposition (the server re-checks them). */
  doneReturns: (f: {warehouseId: string; vendorId: string; status: 'DISPATCHED' | 'CLOSED'}, o: Sig = {}) => returnsRepository.vendorReturns(f, undefined, 50, o) as Promise<Page<VendorReturn>>,
  postedWriteOffs: (f: {warehouseId: string; batchId: string}, o: Sig = {}) => qualityRepository.writeOffs({...f, status: 'POSTED', limit: 50}, o) as Promise<Page<WriteOff>>,
};
