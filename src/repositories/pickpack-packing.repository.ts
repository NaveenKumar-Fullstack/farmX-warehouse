/**
 * Packing floor (warehouse-service features/fulfilment): packing view, pack scan, boxes, weigh / seal / QC of a
 * box, cartonisation, stations, materials and staging. The shipment goes PACKING, QC (pack complete), then
 * READY_TO_DISPATCH (stage).
 */
import {op} from '@/api/op';
import type {Query} from '@/api/types';
import type {ShipmentHeader} from './fulfilment-flow.types';
import type {ShipmentState} from './pickpack-picking.repository';

type Sig = AbortSignal | undefined;
type W = {idempotencyKey?: string};
const clean = (q: Record<string, unknown>): Query => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Query;

export const PACKAGE_TYPES = ['BOX', 'BAG', 'PALLET', 'DRUM', 'CAN', 'CASK', 'TANK'] as const;
export type PackageType = (typeof PACKAGE_TYPES)[number];
/** The four checks a box verification must send. */
export const BOX_CHECKS = ['WEIGHT_DIMENSIONS', 'SEAL_CONDITION', 'CONTENTS_MATCH', 'PHOTO_REVIEWED'] as const;
export type BoxCheck = (typeof BOX_CHECKS)[number];

export interface PackLine {
  allocationId: string;
  lineNo: number;
  variantId: string;
  sku: string | null;
  name: string | null;
  packLabel: string | null;
  batchNo: string | null;
  expiryDate: string | null;
  picked: number;
  scanned: number;
  remaining: number;
  status: string;
}
export interface PackBox {
  id: string;
  boxNo: number;
  code: string | null;
  packageType: PackageType;
  material: {id: string; code: string; name: string} | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  dimWeightKg: number | null;
  grossKg: number | null;
  netKg: number | null;
  expectedGrossKg: number | null;
  toleranceKg: number | null;
  chargeableKg: number | null;
  rangeChecks: {key: string; ok: boolean}[];
  sealNo: string | null;
  shipperTag: string | null;
  loggerSerial: string | null;
  coolantCount: number | null;
  tempMinC: number | null;
  tempMaxC: number | null;
  status: 'OPEN' | 'VERIFIED' | 'ISSUE';
  checks: {key: string; passed: boolean}[] | null;
  photoKeys: string[];
  issueNote: string | null;
  note: string | null;
  verifiedBy: string | {userId: string; name: string | null} | null;
  verifiedAt: string | null;
  version: number;
}
export interface PackingView {
  shipment: ShipmentHeader & {packer: {userId: string; name: string | null} | null; qcPassedAt: string | null};
  station: {id: string; code: string; name: string; coldCapable: boolean} | null;
  lines: PackLine[];
  packages: PackBox[];
  totals: {picked: number; scanned: number; packages: number; verified: number; netKg: number; grossKg: number};
  checks: {key: string; label: string}[];
  readiness: {allScanned: boolean; allVerified: boolean; canComplete: boolean; blockers: string[]};
  history: {at: string; action: string; note: string | null; by: {userId: string; name: string | null} | null}[];
}
export interface PackScanResult {
  result: string;
  variantId: string;
  qty: number;
  lineRemaining: number;
  remaining: number;
  allScanned: boolean;
}
export type PackageInput = {
  materialId?: string;
  packageType?: PackageType;
  count?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  grossKg?: number;
  netKg?: number;
  shipperTag?: string;
  loggerSerial?: string;
  sealNo?: string;
  coolantCount?: number;
  note?: string;
};
export type VerifyBoxBody = {
  expectedVersion: number;
  grossKg: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  sealNo?: string;
  checks: {key: BoxCheck; passed: boolean}[];
  photoKeys: string[];
  issueNote?: string;
};
export interface CartonPlan {
  material: {id: string; code: string; name: string; packageType: PackageType; note: string | null};
  packageCount: number;
  netKgPerPackage: number | null;
  estGrossKgPerPackage: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  dimWeightKgPerPackage: number | null;
}
export interface Cartonisation {
  shipmentId: string;
  shipmentNo: string;
  coldRequired: boolean;
  netKg: number;
  carrierDivisor: number;
  recommended: CartonPlan | null;
  handlingFlags: string[];
  ruleChecks: {key: string; ok: boolean}[];
  alternatives: CartonPlan[];
  requirements: {materialId: string; code: string; name: string; required: number; available: number | null; minStock: number | null; after: number | null}[];
  warnings: string[];
}
export interface PackStation {
  id: string;
  warehouseId: string;
  code: string;
  name: string;
  coldCapable: boolean;
  active: boolean;
  note: string | null;
  packing: number;
  version: number;
  state: 'ACTIVE' | 'IDLE';
  currentPacker: {id: string; name: string | null} | null;
}
export interface PackMaterial {
  id: string;
  code: string;
  name: string;
  kind: string;
  packageType: PackageType | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  maxKg: number | null;
  tareKg: number | null;
  coldCapable: boolean;
  active: boolean;
}
export interface MaterialStock {
  materialId: string;
  code: string;
  name: string;
  onHand: number;
  minStock: number | null;
  status: 'IN_STOCK' | 'LOW' | 'OUT' | 'NEGATIVE';
}

export const pickpackPackingRepository = {
  packing: (shipmentId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/packing').call<PackingView>({params: {id: shipmentId}, signal}),
  cartonisation: (shipmentId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/cartonisation').call<Cartonisation>({params: {id: shipmentId}, signal}),
  stations: (q: {warehouseId?: string; active?: boolean}, signal?: Sig) => op('GET /v1/wms/fulfilment/pack-stations').call<{items: PackStation[]}>({query: clean(q), signal}),
  materials: (signal?: Sig) => op('GET /v1/wms/fulfilment/pack-materials').call<{items: PackMaterial[]}>({query: {active: true}, signal}),
  /** Needs one warehouse. */
  materialStock: (warehouseId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/pack-materials/stock').call<{items: MaterialStock[]}>({query: {warehouseId}, signal}),
  deliveryNote: (shipmentId: string) => op('GET /v1/wms/fulfilment/shipments/{id}/manifest.pdf').file({params: {id: shipmentId}, timeoutMs: 120_000}),

  /* Writes: fulfilment.manage */
  scan: (shipmentId: string, body: {code: string; qty?: number}, w: W = {}) => op('POST /v1/wms/fulfilment/shipments/{id}/pack/scan').call<PackScanResult>({params: {id: shipmentId}, body, ...w}),
  /** Replaces the boxes that are still OPEN; verified boxes stay. */
  setPackages: (shipmentId: string, body: {stationId?: string | null; packages: PackageInput[]}, w: W = {}) => op('PUT /v1/wms/fulfilment/shipments/{id}/packages').call<PackingView>({params: {id: shipmentId}, body, ...w}),
  applyCartonisation: (shipmentId: string, body: {materialId?: string; packageCount?: number; stationId?: string}, w: W = {}) => op('POST /v1/wms/fulfilment/shipments/{id}/cartonisation/apply').call<PackingView>({params: {id: shipmentId}, body, ...w}),
  /** A failed check needs issueNote and marks the box ISSUE; a passed PHOTO_REVIEWED needs a photo. */
  verifyBox: (shipmentId: string, packageId: string, body: VerifyBoxBody, w: W = {}) => op('POST /v1/wms/fulfilment/shipments/{id}/packages/{packageId}/verify').call<PackingView>({params: {id: shipmentId, packageId}, body, ...w}),
  complete: (shipmentId: string, body: {stationId?: string; note?: string}, w: W = {}) => op('POST /v1/wms/fulfilment/shipments/{id}/pack/complete').call<PackingView>({params: {id: shipmentId}, body, ...w}),
  /** QC passed, then READY_TO_DISPATCH; the pick task is closed. */
  stage: (shipmentId: string, body: {palletCount?: number; dispatcherId?: string; handoverChecks?: {key: string; ok: boolean}[]}, w: W = {}) => op('POST /v1/wms/fulfilment/shipments/{id}/stage').call<ShipmentState>({params: {id: shipmentId}, body, ...w}),
};
