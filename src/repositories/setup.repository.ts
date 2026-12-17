/** Warehouse Setup (Prompt 14): warehouses, wizard draft → activate, service areas, docks / staging / yard, zones / racks / bins, scales, gate settings, masked bank. */
import {op, opPath} from '@/api/op';
import {uploadFile} from '@/api/upload';
import type {Page} from '@/api/types';

type Sig = {signal?: AbortSignal};
type W = {idempotencyKey: string};

export type WarehouseType = 'MOTHER' | 'DEPOT';
export type WarehouseStatus = 'SETUP' | 'ACTIVE' | 'LIMITED' | 'INACTIVE';
export type TempClass = 'AMB' | 'AMB_CTL' | 'CC_REF' | 'CC_FRZ' | 'HAZ';
export type WarehouseDocType = 'GST_CERTIFICATE' | 'ADDRESS_PROOF' | 'AGREEMENT';
export type AreaPriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type ResourceStatus = 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';

export interface Manager {
  userId: string;
  fullName: string | null;
  phone: string | null;
  email: string | null;
}
export interface WarehouseListItem {
  id: string;
  code: string;
  name: string;
  type: WarehouseType;
  status: WarehouseStatus;
  city: string;
  district: string | null;
  stateCode: string;
  stateName: string | null;
  manager: Manager | null;
  capacityKg: string | null;
  isAllocatable: boolean;
  reviewPending: boolean;
  setup: {done: number; total: number};
  updatedAt: string;
}
export interface SetupStep {
  key: 'details' | 'serviceArea' | 'review';
  done: boolean;
  issues: string[];
}
export interface WarehouseDocument {
  docType: WarehouseDocType;
  mime: string;
  sizeBytes: number;
  fileName: string | null;
  uploadedAt: string;
  url: string | null;
}
export interface BankMasked {
  holderName: string;
  ifsc: string;
  last4: string;
  proofUploaded: boolean;
  version: number;
  updatedAt: string;
}
export interface Warehouse extends Omit<WarehouseListItem, 'setup'> {
  parentWarehouseId: string | null;
  managerUserId: string | null;
  phone: string | null;
  email: string | null;
  addressLine: string;
  landmark: string | null;
  pinCode: string;
  gstin: string | null;
  tagline: string | null;
  totalAreaSqft: number | null;
  temperatureClasses: TempClass[];
  priority: number;
  timezone: string;
  statusReason: string | null;
  activatedAt: string | null;
  reviewFields: string[];
  version: number;
  coverageVersion: number;
  setup: {done: number; total: number; steps: SetupStep[]};
  documents: WarehouseDocument[];
  bankAccount: BankMasked | null;
}
export interface WarehouseSummary {
  total: number;
  byType: Record<WarehouseType, number>;
  byStatus: Record<WarehouseStatus, number>;
  totalCapacityKg: string;
  totalStockUnits: number | null;
  usedCapacityKg: string | null;
  capacityUsedPct: number | null;
}
export interface Lookups {
  states: {code: string; name: string}[];
  temperatureClasses: {code: TempClass; label: string; range: string | null}[];
  types: {code: WarehouseType; label: string}[];
  statuses: {code: WarehouseStatus; label: string}[];
  areaPriorities: {code: AreaPriority; label: string}[];
}
export interface WarehouseFields {
  name?: string;
  type?: WarehouseType;
  managerUserId?: string | null;
  phone?: string | null;
  email?: string | null;
  addressLine?: string;
  landmark?: string | null;
  city?: string;
  district?: string;
  stateCode?: string;
  gstin?: string | null;
  pinCode?: string;
  tagline?: string | null;
  totalAreaSqft?: number | null;
  capacity?: {value: number; unit: 'KG' | 'TONNES'} | null;
  temperatureClasses?: TempClass[];
  documents?: {docType: WarehouseDocType; receipt: string}[];
}
export interface BankInput {
  holderName: string;
  accountNumber: string;
  ifsc: string;
  proofReceipt?: string | null;
}
export interface ServiceArea {
  id: string;
  kind: 'DISTRICT' | 'IMPORTED';
  stateCode: string | null;
  stateName: string | null;
  district: string | null;
  priority: AreaPriority;
  pinCount: number;
  firstPin: string | null;
  lastPin: string | null;
  updatedAt: string;
}
export interface ServiceAreasView {
  warehouseId: string;
  coverageVersion: number;
  summary: {districts: number; pinCodes: number; unassignedPins: number; defaultPriority: AreaPriority};
  areas: ServiceArea[];
}
export interface DockYardSummary {
  date: string;
  doors: {total: number; active: number; busy: number; inactive: number};
  staging: {count: number; totalPallets: number};
  yard: {total: number; available: number; occupied: number; blocked: number};
  unloadingCapacity: {unit: string; total: string; planned: string; used: string; available: string; usedPct: number}[];
}
export type DoorType = 'UNLOADING' | 'LOADING' | 'BOTH';
export type VehicleClass = 'MINI_TRUCK' | 'TRUCK' | 'HEAVY_TRUCK' | 'ANY';
export type Equipment = 'STANDARD' | 'HOPPER' | 'CONVEYOR' | 'SCALE' | 'WEIGHBRIDGE';
export interface DockDoor {
  id: string;
  code: string;
  name: string;
  type: DoorType;
  vehicleClass: VehicleClass;
  capacityPerDay: string;
  equipment: Equipment;
  capacityUnit: 'TONNES' | 'PALLETS';
  opensAt: string | null;
  closesAt: string | null;
  status: ResourceStatus;
  displayStatus: 'AVAILABLE' | 'BUSY' | 'INACTIVE' | 'MAINTENANCE';
  currentUse: {bookingId: string; refNo: string; loadQty: string; loadUnit: string} | null;
  version: number;
}
export interface DoorInput {
  code?: string;
  name?: string;
  type?: DoorType;
  vehicleClass?: VehicleClass;
  capacityPerDay?: number;
  equipment?: Equipment;
  capacityUnit?: 'TONNES' | 'PALLETS';
  opensAt?: string | null;
  closesAt?: string | null;
  status?: ResourceStatus;
}
export interface StagingArea {
  id: string;
  name: string;
  kind: 'INBOUND' | 'OUTBOUND' | 'BOTH';
  capacityPallets: number;
  temperatureClass: TempClass | null;
  status: ResourceStatus;
}
export interface YardSlot {
  id: string;
  code: string;
  vehicleClass: VehicleClass;
  status: 'AVAILABLE' | 'OCCUPIED' | 'BLOCKED';
  occupiedByRef: string | null;
  occupiedSince: string | null;
}
export interface Zone {
  id: string;
  code: string;
  name: string;
  temperatureClass: TempClass;
  minTempC: string | null;
  maxTempC: string | null;
  isSecure: boolean;
  isFoodGrade: boolean;
  productCategoryIds: string[];
  status: ResourceStatus;
  sortOrder: number;
  version: number;
  rackCount: number;
  binCount: number;
}
export interface ZoneInput {
  code?: string;
  name?: string;
  temperatureClass?: TempClass;
  isFoodGrade?: boolean;
  isSecure?: boolean;
  status?: ResourceStatus;
  purpose?: 'STORAGE' | 'QUARANTINE';
}
export interface Rack {
  id: string;
  zoneId: string;
  zoneCode: string;
  code: string;
  maxWeightKg: string;
  volumeM3: string;
  binCount: number;
  availableWeightKg: string;
  availableVolumeM3: string;
  availablePct: number;
  status: ResourceStatus;
  version: number;
}
export interface Bin {
  id: string;
  code: string;
  zoneId: string;
  zoneCode: string;
  rackId: string;
  rackCode: string;
  temperatureClass: TempClass;
  maxWeightKg: string;
  volumeM3: string;
  availableVolumeM3: string;
  availablePct: number;
  status: ResourceStatus;
  usedUnits: number;
  maxUnits: number | null;
  binType: 'STORAGE' | 'PICK_FACE' | 'STAGING' | 'QUARANTINE';
  version: number;
}
export interface WeighScale {
  id: string;
  code: string;
  name: string;
  maxCapacityKg: number;
  divisionKg: number;
  captureMethodLabel: string;
  calibratedAt: string | null;
  calibrationValidUntil: string | null;
  calibration: 'VALID' | 'EXPIRED';
  status: string;
  connection: 'NOT_AVAILABLE' | 'UNKNOWN';
  lastWeighedAt: string | null;
  version: number;
}

const STATUS_OP = {activate: 'POST /v1/admin/warehouses/{id}/activate', limit: 'POST /v1/admin/warehouses/{id}/limit', deactivate: 'POST /v1/admin/warehouses/{id}/deactivate', reactivate: 'POST /v1/admin/warehouses/{id}/reactivate'} as const;
const id = (warehouseId: string) => ({id: warehouseId});

export const setupRepository = {
  // ── warehouses ──
  list: (f: {q?: string; type?: WarehouseType; status?: WarehouseStatus; stateCode?: string}, cursor?: string, o: Sig = {}): Promise<Page<WarehouseListItem>> =>
    op('GET /v1/admin/warehouses').page<WarehouseListItem>({query: {...f, cursor, limit: 25}, signal: o.signal}),
  summary: (o: Sig = {}) => op('GET /v1/admin/warehouses/summary').call<WarehouseSummary>({signal: o.signal}),
  lookups: (o: Sig = {}) => op('GET /v1/admin/warehouses/lookups').call<Lookups>({signal: o.signal}),
  districts: (stateCode: string, o: Sig = {}) => op('GET /v1/admin/warehouses/lookups/districts').call<string[]>({query: {stateCode}, signal: o.signal}),
  codeAvailable: (code: string, o: Sig = {}) => op('GET /v1/admin/warehouses/code-availability').call<{code: string; available: boolean}>({query: {code}, signal: o.signal}),
  get: (warehouseId: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}').call<Warehouse>({params: id(warehouseId), signal: o.signal}),
  create: (body: WarehouseFields & {code: string; bankAccount?: BankInput}, w: W) => op('POST /v1/admin/warehouses').call<Warehouse>({body, idempotencyKey: w.idempotencyKey}),
  update: (warehouseId: string, body: WarehouseFields & {expectedVersion: number; reason?: string}, w: W) =>
    op('PATCH /v1/admin/warehouses/{id}').call<Warehouse>({params: id(warehouseId), body, idempotencyKey: w.idempotencyKey}),
  discard: (warehouseId: string, expectedVersion: number, w: W) => op('DELETE /v1/admin/warehouses/{id}').call<void>({params: id(warehouseId), query: {expectedVersion}, idempotencyKey: w.idempotencyKey}),
  status: (warehouseId: string, action: 'activate' | 'limit' | 'deactivate' | 'reactivate', body: {expectedVersion: number; reason?: string}, w: W) =>
    op(STATUS_OP[action]).call<Warehouse>({params: id(warehouseId), body, idempotencyKey: w.idempotencyKey}),
  /** Masked only. The full-number GET bank-account is never called from the panel. */
  putBank: (warehouseId: string, body: BankInput & {expectedVersion: number; reason: string}, w: W) =>
    op('PUT /v1/admin/warehouses/{id}/bank-account').call<BankMasked>({params: id(warehouseId), body, idempotencyKey: w.idempotencyKey}),
  /** Firm documents and bank proof: media upload (purpose wms_document) → receipt. */
  uploadDocument: async (file: File): Promise<string> => (await uploadFile<{receipt: string}>(`${opPath('POST /v1/upload')}?purpose=wms_document`, file)).receipt,

  // ── service areas ──
  areas: (warehouseId: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/service-areas').call<ServiceAreasView>({params: id(warehouseId), signal: o.signal}),
  createArea: (warehouseId: string, body: {expectedVersion: number; stateCode: string; district: string; priority: AreaPriority; pins: string[]}, w: W) =>
    op('POST /v1/admin/warehouses/{id}/service-areas').call<ServiceAreasView>({params: id(warehouseId), body, idempotencyKey: w.idempotencyKey}),
  updateArea: (warehouseId: string, areaId: string, body: {expectedVersion: number; priority?: AreaPriority; addPins?: string[]; removePins?: string[]}, w: W) =>
    op('PATCH /v1/admin/warehouses/{id}/service-areas/{areaId}').call<ServiceAreasView>({params: {id: warehouseId, areaId}, body, idempotencyKey: w.idempotencyKey}),
  deleteArea: (warehouseId: string, areaId: string, expectedVersion: number, w: W) =>
    op('DELETE /v1/admin/warehouses/{id}/service-areas/{areaId}').call<ServiceAreasView>({params: {id: warehouseId, areaId}, query: {expectedVersion}, idempotencyKey: w.idempotencyKey}),

  // ── docks, staging, yard ──
  dockYard: (warehouseId: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/dock-yard').call<DockYardSummary>({params: id(warehouseId), signal: o.signal}),
  doors: (warehouseId: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/dock-doors').call<DockDoor[]>({params: id(warehouseId), signal: o.signal}),
  createDoor: (warehouseId: string, body: DoorInput, w: W) => op('POST /v1/admin/warehouses/{id}/dock-doors').call<DockDoor>({params: id(warehouseId), body, idempotencyKey: w.idempotencyKey}),
  updateDoor: (warehouseId: string, doorId: string, body: DoorInput & {expectedVersion: number}, w: W) =>
    op('PATCH /v1/admin/warehouses/{id}/dock-doors/{doorId}').call<DockDoor>({params: {id: warehouseId, doorId}, body, idempotencyKey: w.idempotencyKey}),
  deleteDoor: (warehouseId: string, doorId: string, w: W) => op('DELETE /v1/admin/warehouses/{id}/dock-doors/{doorId}').call<void>({params: {id: warehouseId, doorId}, idempotencyKey: w.idempotencyKey}),
  staging: (warehouseId: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/staging-areas').call<StagingArea[]>({params: id(warehouseId), signal: o.signal}),
  yardSlots: (warehouseId: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/yard-slots').call<YardSlot[]>({params: id(warehouseId), signal: o.signal}),

  // ── zones / racks / bins ──
  zones: (warehouseId: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/zones').call<Zone[]>({params: id(warehouseId), signal: o.signal}),
  createZone: (warehouseId: string, body: ZoneInput, w: W) => op('POST /v1/admin/warehouses/{id}/zones').call<Zone>({params: id(warehouseId), body, idempotencyKey: w.idempotencyKey}),
  updateZone: (warehouseId: string, zoneId: string, body: ZoneInput & {expectedVersion: number}, w: W) =>
    op('PATCH /v1/admin/warehouses/{id}/zones/{zoneId}').call<Zone>({params: {id: warehouseId, zoneId}, body, idempotencyKey: w.idempotencyKey}),
  deleteZone: (warehouseId: string, zoneId: string, w: W) => op('DELETE /v1/admin/warehouses/{id}/zones/{zoneId}').call<void>({params: {id: warehouseId, zoneId}, idempotencyKey: w.idempotencyKey}),
  racks: (warehouseId: string, zoneId?: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/racks').call<Rack[]>({params: id(warehouseId), query: {zoneId}, signal: o.signal}),
  createRack: (warehouseId: string, zoneId: string, body: {code?: string; maxWeightKg: number; volumeM3: number; generateBins?: {count: number; maxWeightKg: number; volumeM3: number}}, w: W) =>
    op('POST /v1/admin/warehouses/{id}/zones/{zoneId}/racks').call<Rack>({params: {id: warehouseId, zoneId}, body, idempotencyKey: w.idempotencyKey}),
  updateRack: (warehouseId: string, rackId: string, body: {expectedVersion: number; maxWeightKg?: number; volumeM3?: number; status?: ResourceStatus}, w: W) =>
    op('PATCH /v1/admin/warehouses/{id}/racks/{rackId}').call<Rack>({params: {id: warehouseId, rackId}, body, idempotencyKey: w.idempotencyKey}),
  deleteRack: (warehouseId: string, rackId: string, w: W) => op('DELETE /v1/admin/warehouses/{id}/racks/{rackId}').call<void>({params: {id: warehouseId, rackId}, idempotencyKey: w.idempotencyKey}),
  bins: (warehouseId: string, f: {rackId?: string; zoneId?: string}, cursor?: string, o: Sig = {}): Promise<Page<Bin>> =>
    op('GET /v1/admin/warehouses/{id}/bins').page<Bin>({params: id(warehouseId), query: {...f, cursor, limit: 100}, signal: o.signal}),
  createBins: (warehouseId: string, rackId: string, body: {count: number; maxWeightKg: number; volumeM3: number}, w: W) =>
    op('POST /v1/admin/warehouses/{id}/racks/{rackId}/bins').call<Bin[]>({params: {id: warehouseId, rackId}, body, idempotencyKey: w.idempotencyKey}),
  deleteBin: (warehouseId: string, binId: string, w: W) => op('DELETE /v1/admin/warehouses/{id}/bins/{binId}').call<void>({params: {id: warehouseId, binId}, idempotencyKey: w.idempotencyKey}),

  // ── gate ──
  scales: (warehouseId: string, o: Sig = {}) => op('GET /v1/admin/warehouses/{id}/weigh-scales').call<WeighScale[]>({params: id(warehouseId), signal: o.signal}),
};

export const TEMP_LABEL: Record<TempClass, string> = {AMB: 'Ambient', AMB_CTL: 'Cool', CC_REF: 'Cold', CC_FRZ: 'Frozen', HAZ: 'Hazardous'};
export const TYPE_LABEL: Record<WarehouseType, string> = {MOTHER: 'Mother warehouse', DEPOT: 'Depot / C&F'};
export const DOC_LABEL: Record<WarehouseDocType, string> = {GST_CERTIFICATE: 'GST certificate', ADDRESS_PROOF: 'Address proof', AGREEMENT: 'Warehouse agreement'};
