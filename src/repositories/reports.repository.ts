/**
 * Module 12 Planning & Reports (Prompt 12). There is no report backend: this module lists the panel's real exports
 * per area (direct CSV downloads, rate-limited 5/min on most routes) plus the async `exports` jobs
 * (POD archive / delivered / fulfilled CSV: create → poll → download), a document finder for single-record PDFs
 * (`GET /v1/wms/scan` resolves a document number to its id) and the one dashboard series (movement-trend).
 * Forecasting, planning cycles, fill rate / OTIF / ETA (admin metrics) and report schedules have no panel route.
 */
import {op} from '@/api/op';
import type {FileResult, Page} from '@/api/types';
import {dashboardRepository, type MovementTrend} from './dashboard.repository';
import {fulfilmentFlowRepository} from './fulfilment-flow.repository';
import type {ExportJob, ExportType} from './fulfilment-flow.types';
import {shellRepository, type ScanHit} from './shell.repository';

type Sig = {signal?: AbortSignal};
export type Query = Record<string, string | undefined>;
const q = (o: Query) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as Record<string, string>;
const T = {timeoutMs: 120_000};

export type {ExportJob, ExportType, MovementTrend, ScanHit};

/** Direct CSV exports by id (each bound to its exact contract op). */
export const CSV = {
  alerts: (x: Query) => op('GET /v1/wms/alerts/export.csv').file({query: q(x), ...T}),
  orders: (x: Query) => op('GET /v1/wms/fulfilment/orders/export.csv').file({query: q(x), ...T}),
  exceptions: (x: Query) => op('GET /v1/wms/fulfilment/exceptions/export.csv').file({query: q(x), ...T}),
  exceptionAnalysis: (x: Query) => op('GET /v1/wms/fulfilment/exceptions/analysis/export.csv').file({query: q(x), ...T}),
  printLog: (x: Query) => op('GET /v1/wms/labels/print-log/export.csv').file({query: q(x), ...T}),
  routingRules: () => op('GET /v1/wms/routing/rules/export.csv').file({...T}),
  complianceCases: (x: Query) => op('GET /v1/wms/compliance/audit/export.csv').file({query: q(x), ...T}),
  myActivity: (x: Query) => op('GET /v1/auth/me/activity/export.csv').file({query: q(x), ...T}),
  stockRecords: (x: Query) => op('GET /v1/wms/stock/records/export.csv').file({query: q(x), ...T}),
  stockMovements: (x: Query) => op('GET /v1/wms/stock/movements/export.csv').file({query: q(x), ...T}),
  stockProducts: (x: Query) => op('GET /v1/wms/stock/products/export.csv').file({query: q(x), ...T}),
  atpItems: (x: Query) => op('GET /v1/wms/atp/items/export.csv').file({query: q(x), ...T}),
  coldChainReport: (x: Query) => op('GET /v1/wms/coldchain/reports/export.csv').file({query: q(x), ...T}),
  calibrationRegister: (x: Query) => op('GET /v1/wms/coldchain/calibrations/register.csv').file({query: q(x), ...T}),
  bulkOrders: (x: Query) => op('GET /v1/wms/bulk/orders/export.csv').file({query: q(x), ...T}),
  receiving: (x: Query) => op('GET /v1/wms/receiving/export.csv').file({query: q(x), ...T}),
  paymentsLedger: (x: Query) => op('GET /v1/wms/payments-view/orders/export.csv').file({query: q(x), ...T}),
} satisfies Record<string, (x: Query) => Promise<FileResult>>;
export type CsvId = keyof typeof CSV;

/** Single-record documents (id from the document finder). */
export const DOCS = {
  invoice: (id: string) => op('GET /v1/wms/fulfilment/shipments/{id}/invoice.pdf').file({params: {id}, ...T}),
  manifest: (id: string) => op('GET /v1/wms/fulfilment/shipments/{id}/manifest.pdf').file({params: {id}, ...T}),
  weighmentSlip: (id: string) => op('GET /v1/wms/gate/entries/{id}/weighment-slip.pdf').file({params: {id}, ...T}),
  gatePass: (passNo: string) => op('GET /v1/wms/gate/passes/{passNo}/pdf').file({params: {passNo}, ...T}),
  grn: (id: string) => op('GET /v1/wms/receiving/{id}/grn.pdf').file({params: {id}, ...T}),
  debitNote: (id: string) => op('GET /v1/wms/receiving/debit-notes/{id}/pdf').file({params: {id}, ...T}),
  po: (id: string) => op('GET /v1/wms/stock/restock-requests/{id}/po.pdf').file({params: {id}, ...T}),
} satisfies Record<string, (id: string) => Promise<FileResult>>;
export type DocId = keyof typeof DOCS;

export interface DebitNoteRow {
  id: string;
  dnNo: string;
  status: string;
  receivingId?: string | null;
}

export const reportsRepository = {
  movementTrend: (f: {warehouseId?: string; from?: string; to?: string}, o: Sig = {}) => dashboardRepository.movementTrend(f, o),

  // Async exports (fulfilment.view)
  createExport: (type: ExportType, filters: {warehouseId?: string; from?: string; to?: string}, idempotencyKey: string) =>
    fulfilmentFlowRepository.createExport({type, filters: q(filters)}, {idempotencyKey}),
  exports: (cursor: string | undefined, o: Sig = {}) => fulfilmentFlowRepository.exports(cursor ?? null, o.signal) as Promise<Page<ExportJob>>,
  exportJob: (id: string, o: Sig = {}) => fulfilmentFlowRepository.exportJob(id, o.signal),
  exportDownload: (id: string) => fulfilmentFlowRepository.exportDownload(id),

  // Document finder
  scan: (code: string, signal?: AbortSignal) => shellRepository.scan(code, signal),
  debitNotesOf: (receivingId: string, o: Sig = {}) =>
    op('GET /v1/wms/receiving/debit-notes').page<DebitNoteRow>({query: {receivingId, limit: 20}, signal: o.signal}) as Promise<Page<DebitNoteRow>>,
};
