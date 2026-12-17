/**
 * Module 02 Inbound — storage floor (warehouse-service features/floor storage screens, D-74 W8 + D-78):
 * grid → bin details / history / capacity, bin exceptions; setup reads (put-away strategy, storage
 * rules). Reads inventory.view · capacity edit warehouse.configure · exceptions inventory.exception_raise.
 * Storage rules are a staff read (`warehouse.view`, read-only here). Replenishment and bin transfers
 * live in binTransfer.repository (shared with 03A).
 */
import {op} from '@/api/op';
import type {Page} from '@/api/types';

type Sig = {signal?: AbortSignal};

export type BinState = 'AVAILABLE' | 'OCCUPIED' | 'FULL' | 'RESERVED' | 'BLOCKED' | 'FROZEN';
export const BIN_STATES: readonly BinState[] = ['AVAILABLE', 'OCCUPIED', 'FULL', 'RESERVED', 'BLOCKED', 'FROZEN'];
export interface GridBin {
  id: string;
  code: string;
  level: number | null;
  position: number | null;
  binType: string;
  usedUnits: number;
  maxUnits: number | null;
  fillPct: number | null;
  state: BinState;
}
export interface GridZone {
  id: string;
  code: string;
  name: string;
  chip: string;
  temperatureClass: string;
  purpose: 'STORAGE' | 'QUARANTINE' | string;
  racks: {id: string; code: string; bins: GridBin[]}[];
}
export interface Grid {
  warehouseId: string;
  summary: {locations: number; occupied: number; available: number; full: number; reserved: number; blocked: number; frozen: number};
  zones: GridZone[];
  asOf: string;
  future: Record<string, string>;
}
export interface BinStockRow {
  cnNo: string | null;
  grnNo: string | null;
  asnNo: string | null;
  positionId: string;
  product: {variantId: string; sku: string | null; name: string | null};
  batch: {id: string; batchNo: string | null; expiry: string | null};
  ownerType: string;
  qty: {total: number; available: number; reserved: number; qcHold: number; quarantined: number; damaged: number; expired: number; returned: number};
  quality: {status: 'RELEASED' | 'PARTIALLY_HELD' | 'ON_HOLD'; label: string};
  receivedAt: string;
}
export interface BinDetail {
  id: string;
  code: string;
  path: string;
  zone: {id: string; code: string; name: string; chip: string; temperatureClass: string};
  rack: {id: string; code: string};
  binType: string;
  status: string;
  level: number | null;
  position: number | null;
  fixedVariantId: string | null;
  minQty: number | null;
  maxQty: number | null;
  state: BinState;
  usedUnits: number;
  maxUnits: number | null;
  fillPct: number | null;
  openException: boolean;
  frozen: boolean;
  incoming: number;
  stock: BinStockRow[];
}
export interface Movement {
  id: string;
  at: string;
  type: string;
  movement: string;
  source: {binId: string | null; label: string | null};
  destination: {binId: string | null; label: string | null};
  sku: string | null;
  batchNo: string | null;
  quantity: number;
  signed: boolean;
  refNo: string | null;
  reference: string | null;
  actorName: string | null;
}
export interface Capacity {
  binId: string;
  code: string;
  version: number;
  units: {max: number | null; used: number; incoming: number; free: number | null};
  weightKg: {max: number; used: number; free: number};
  volumeM3: {max: number; used: number; free: number};
  capacityKnownPct: number;
  fillPct: number | null;
  allowed: {temperatureClasses: string[]; categoryIds: string[]; secure: boolean; foodGrade: boolean; purpose: string; binType: string; fixedVariantId: string | null};
  blockedBy: {type: string; categoryIds: string[]}[];
}
export type BinExceptionType = 'CAPACITY' | 'TEMPERATURE' | 'LOCATION';
export interface BinException {
  id: string;
  exNo: string;
  type: string;
  status: string;
  severity: string;
  binId: string;
  binCode: string;
  blocksAllocation: boolean;
}
export interface StorageRule {
  id: string;
  type: 'SEGREGATION' | 'HAZARD_CLASS' | 'FOOD_GRADE_ZONE' | 'INCOMPATIBLE';
  name: string;
  subjectCategories: {id: string; name?: string}[];
  keepAwayCategories: {id: string; name?: string}[];
  allowedZone: {id: string; code: string; name: string} | null;
  minDistanceM: string | null;
  notes: string | null;
  status: string;
  version: number;
  warnings: {code: string; message: string}[];
}
export interface RulesSummary {
  activeRules: number;
  foodGradeZones: number;
  restrictedItems: number;
  itemsNeedingReview: number;
  enforcement: string;
}

/** All bins of a grid, flat (for pickers and lookups by code). */
export const gridBins = (g: Grid) => g.zones.flatMap(z => z.racks.flatMap(r => r.bins.map(b => ({...b, zone: z, rack: r}))));

export const storageRepository = {
  grid: (f: {warehouseId: string; zoneId?: string; purpose?: string; q?: string; fresh?: boolean}, o: Sig = {}) => op('GET /v1/wms/storage/grid').call<Grid>({query: f, signal: o.signal}),
  bin: (binId: string, o: Sig = {}) => op('GET /v1/wms/storage/bins/{binId}').call<BinDetail>({params: {binId}, signal: o.signal}),
  history: (binId: string, f: {from: string; to: string; page: number; limit: number}, o: Sig = {}): Promise<Page<Movement>> =>
    op('GET /v1/wms/storage/bins/{binId}/history').page<Movement>({params: {binId}, query: f, signal: o.signal}),
  capacity: (binId: string, o: Sig = {}) => op('GET /v1/wms/storage/bins/{binId}/capacity').call<Capacity>({params: {binId}, signal: o.signal}),
  setCapacity: (binId: string, body: {maxUnits?: number | null; maxWeightKg?: number; volumeM3?: number; expectedVersion: number}, idempotencyKey: string) =>
    op('PATCH /v1/wms/storage/bins/{binId}/capacity').call<Capacity>({params: {binId}, body, idempotencyKey}),
  raiseException: (binId: string, body: {type: BinExceptionType; note: string}, idempotencyKey: string) =>
    op('POST /v1/wms/storage/bins/{binId}/exceptions').call<BinException>({params: {binId}, body, idempotencyKey}),
  rules: (warehouseId: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/storage-rules').call<StorageRule[]>({params: {id: warehouseId}, signal: o.signal}),
  rulesSummary: (warehouseId: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/storage-rules/summary').call<RulesSummary>({params: {id: warehouseId}, signal: o.signal}),
};
