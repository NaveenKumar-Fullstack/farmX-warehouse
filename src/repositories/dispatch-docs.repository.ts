/**
 * Dispatch documents (07.06 / 07.07): per-shipment invoice, delivery challan, e-way bill and LR
 * copy, the document register and the dispatch board used to pick a shipment. The GST invoice is
 * issued by the backend (at confirmation or gate-out), so there is no free-form invoice create.
 */
import {op} from '@/api/op';
import type {Page, Query} from '@/api/types';
import type {ShipmentDocuments, ShipmentStatus} from './fulfilment-flow.types';

type Sig = AbortSignal | undefined;
const clean = (q: Record<string, unknown>): Query => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Query;

export type BoardTab = 'ready' | 'assigned' | 'in_transit' | 'completed';
export interface BoardRow {
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string | null;
  warehouseId: string;
  status: ShipmentStatus;
  holdActive: boolean;
  packages: number | null;
  customer: string | null;
  destination: {district: string | null; pinCode: string | null} | null;
  weightKg: number | null;
  value: string | number | null;
  slaDueAt: string | null;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  invoiceNo: string | null;
  qcPassed: boolean;
  ewayBill: {required: boolean; entered: boolean} | null;
  trip: {id: string; tripNo: string; status: string; leg: number; vehicleRegNo: string | null; driverName: string | null; plannedDepartAt: string | null} | null;
}
export interface BoardKpis {
  readyToDispatch: number;
  dispatchedToday: number;
  delivered: number;
  delta: {changePct: {dispatchedToday: number | null; delivered: number | null}} | null;
  tripsInTransit: number;
  shipmentsInTransit: number;
  failedDeliveries: number;
  ewayBills: {required: number; entered: number} | null;
  onTimePct: number | null;
  onTimeDays: number | null;
  documents: {key: 'INVOICE' | 'PACKING_QC' | 'EWAY_BILL' | 'DELIVERY_NOTE'; label: string; done: number; total: number}[];
}
export interface DispatchActivity {
  id: string;
  shipmentId: string;
  shipmentNo: string;
  warehouseId: string;
  action: string;
  fromStatus: string | null;
  toStatus: string;
  actorType: string;
  note: string | null;
  at: string;
}
export interface DocReference {
  id: string;
  docType: 'EWAY_BILL' | 'LR_COPY';
  refNo: string | null;
  validUntil: string | null;
  status: string;
  note: string | null;
  fileUrl: string | null;
  createdAt: string;
  cancelledAt: string | null;
  cancelReason: string | null;
}
/** The live route returns more than the Fulfilment type lists (doc ids, LR copy, file links). */
export type DispatchDocuments = Omit<ShipmentDocuments, 'invoice' | 'ewayBill' | 'references'> & {
  invoice: ShipmentDocuments['invoice'] & {replacedDocNo: string | null};
  ewayBill: ShipmentDocuments['ewayBill'] & {docId: string | null};
  lrCopy: DocReference | null;
  references: DocReference[];
};
export interface Readiness {
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string | null;
  warehouseId: string;
  status: ShipmentStatus;
  holdActive: boolean;
  coldRequired: boolean;
  weightKg: number;
  value: string;
  slaDueAt: string | null;
  packages: {total: number; verified: number; loaded: number};
  payment: {verified: boolean; label: string};
  qaRelease: {released: boolean; holdActive: boolean};
  packingQc: {passed: boolean; at: string | null};
  invoice: {docNo: string | null; issuedAt: string | null; matchesPacked: boolean};
  ewayBill: {required: boolean; status: string; refNo: string | null; validUntil: string | null};
  trip: {id: string; tripNo: string; status: string; leg: number; vehicleRegNo: string | null; driverName: string | null; plannedDepartAt: string | null; departedAt: string | null; etaAt: string | null} | null;
}
export interface DocumentInput {
  docType: 'EWAY_BILL' | 'LR_COPY';
  refNo: string;
  validUntil?: string;
  receipt?: string;
  note?: string;
}

const PDF = {timeoutMs: 60_000};

export const dispatchDocsRepository = {
  board: (f: {tab: BoardTab; warehouseId?: string; q?: string}, p: {page?: number; cursor?: string | null; limit?: number}, signal?: Sig): Promise<Page<BoardRow>> =>
    op('GET /v1/wms/dispatch/board').page<BoardRow>({query: clean({...f, ...p}), signal}),
  boardKpis: (warehouseId: string | undefined, signal?: Sig) => op('GET /v1/wms/dispatch/board/kpis').call<BoardKpis>({query: clean({warehouseId}), signal}),
  activity: (warehouseId: string | undefined, limit: number, signal?: Sig) => op('GET /v1/wms/dispatch/activity').call<DispatchActivity[]>({query: clean({warehouseId, limit}), signal}),
  readiness: (id: string, signal?: Sig) => op('GET /v1/wms/dispatch/shipments/{id}/readiness').call<Readiness>({params: {id}, signal}),

  documents: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/documents').call<DispatchDocuments>({params: {id}, signal}),
  addDocument: (id: string, body: DocumentInput, idempotencyKey: string) => op('POST /v1/wms/fulfilment/shipments/{id}/documents').call<DocReference>({params: {id}, body, idempotencyKey}),
  cancelDocument: (id: string, docId: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/fulfilment/shipments/{id}/documents/{docId}/cancel').call<unknown>({params: {id, docId}, body: {reason}, idempotencyKey}),
  retryInvoice: (id: string, idempotencyKey: string) => op('POST /v1/wms/fulfilment/shipments/{id}/invoice').call<unknown>({params: {id}, idempotencyKey}),
  invoicePdf: (id: string) => op('GET /v1/wms/fulfilment/shipments/{id}/invoice.pdf').file({params: {id}, ...PDF}),
  challanPdf: (id: string) => op('GET /v1/wms/fulfilment/shipments/{id}/manifest.pdf').file({params: {id}, ...PDF}),

  // validity / vehicle of an e-way bill that is already entered
  changeVehicle: (id: string, body: {expectedVersion: number; vehicleNo: string; reason: string}, idempotencyKey: string) => op('POST /v1/wms/compliance/eway-bills/{id}/part-b').call<unknown>({params: {id}, body, idempotencyKey}),
  extendValidity: (id: string, body: {expectedVersion: number; validUntil: string; reason: string; remainingKm: number; currentPlace: string}, idempotencyKey: string) => op('POST /v1/wms/compliance/eway-bills/{id}/extend').call<unknown>({params: {id}, body, idempotencyKey}),
};
