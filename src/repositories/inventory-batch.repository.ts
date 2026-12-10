/** Batch & Location, Batch Traceability, Stock Movement, Storage Grid and Bin Transfer screens. */
import * as M from '@/mocks/inventory-batch.mock';
import {clone, pick} from './http';

export type {BatchRow, CoaStatus, GridCell, MovementRow, MovementType, Pallet, StorageZoneGrid, TraceDetail, TransferBatch, TransferItem, TransferLogRow, ZoneKind} from '@/mocks/inventory-batch.mock';

export const INVENTORY_BATCH_ENDPOINTS = {
  BATCHES: '/wms/inventory/batches',
  TRACE: (id: string) => `/wms/inventory/batches/${encodeURIComponent(id)}/trace`,
  MOVEMENTS: '/wms/inventory/movements',
  STORAGE_GRID: '/wms/inventory/storage-grid',
  TRANSFER: '/wms/inventory/bin-transfer',
};

export type BatchOverview = {kpis: typeof M.MOCK_BATCH_KPIS; batches: M.BatchRow[]};
export type MovementLedger = {kpis: typeof M.MOCK_MOVEMENT_KPIS; rows: M.MovementRow[]; skus: string[]; batches: string[]; dateRanges: readonly string[]};
export type StorageGridView = {warehouses: string[]; zones: M.StorageZoneGrid[]; exceptionTypes: string[]; warehouseName: string};
export type TransferView = {items: M.TransferItem[]; occupied: Record<number, number[]>; bin: typeof M.TRANSFER_BIN; log: M.TransferLogRow[]; activity: typeof M.MOCK_TRANSFER_ACTIVITY};

/** Trace detail for a batch: a known batch-list row adapts the product block, anything else keeps the Figma data under that id. */
function traceFor(id: string): M.TraceDetail {
  const d = clone(M.MOCK_TRACE_DETAIL);
  d.id = id;
  const row = M.MOCK_BATCHES.find(r => r.batch === id);
  if (row) {
    d.product = row.item;
    d.sku = row.sku;
    d.manufacturer = row.manufacturer;
    d.expiry = row.expiry;
    d.grn = row.grn;
    d.received = row.grnDate;
  }
  return d;
}

export const inventoryBatchRepository = {
  batches: () => pick<BatchOverview>({kpis: M.MOCK_BATCH_KPIS, batches: M.MOCK_BATCHES}, INVENTORY_BATCH_ENDPOINTS.BATCHES),
  trace: (id: string) => pick<M.TraceDetail>(traceFor(id), INVENTORY_BATCH_ENDPOINTS.TRACE(id)),
  movements: () =>
    pick<MovementLedger>({kpis: M.MOCK_MOVEMENT_KPIS, rows: M.MOCK_MOVEMENTS, skus: M.MOVEMENT_SKUS, batches: M.MOVEMENT_BATCHES, dateRanges: M.DATE_RANGES}, INVENTORY_BATCH_ENDPOINTS.MOVEMENTS),
  storageGrid: () =>
    pick<StorageGridView>({warehouses: M.STORAGE_WAREHOUSES, zones: M.MOCK_STORAGE_ZONES, exceptionTypes: M.STORAGE_EXCEPTION_TYPES, warehouseName: 'Mother WH – Eluru'}, INVENTORY_BATCH_ENDPOINTS.STORAGE_GRID),
  transfer: () =>
    pick<TransferView>({items: M.MOCK_TRANSFER_ITEMS, occupied: M.TRANSFER_OCCUPIED, bin: M.TRANSFER_BIN, log: M.MOCK_TRANSFER_LOG, activity: M.MOCK_TRANSFER_ACTIVITY}, INVENTORY_BATCH_ENDPOINTS.TRANSFER),
};

export const cellCode = M.cellCode;
