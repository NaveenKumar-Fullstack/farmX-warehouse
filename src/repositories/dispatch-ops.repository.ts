/**
 * Dispatch board, trips and fleet masters (Figma 07 dashboard, 07.02 Ready for Dispatch, Order Details,
 * W11.03 Assign Delivery Partner). Shapes follow warehouse-service features/dispatch (dispatch.flow.ts,
 * dispatch.service.ts), whose docs declare `data: any`.
 */
import {op} from '@/api/op';
import type {Page, Query} from '@/api/types';
import type {ShipmentPriority, ShipmentStatus, TripStatus} from './fulfilment-flow.types';

type Sig = AbortSignal | undefined;
type W = {idempotencyKey?: string};
type ISODate = string;
const clean = (q: Record<string, unknown>): Query => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Query;

export type {ShipmentPriority, ShipmentStatus, TripStatus};
export type VehicleClass = 'MINI_TRUCK' | 'TRUCK' | 'HEAVY_TRUCK' | 'ANY';
export type FleetStatus = 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';
export type CarrierType = 'OWN_FLEET' | 'THREE_PL' | 'COURIER';
export type TripType = 'STANDARD' | 'BULK' | 'TRANSFER';
export type DriverResponse = 'ACCEPTED' | 'DECLINED';

// ── Board (W11.01) ──
export type BoardTab = 'ready' | 'assigned' | 'in_transit' | 'completed';
export type BoardFilter = {warehouseId?: string; q?: string; channel?: string; priority?: ShipmentPriority; zone?: string};
export interface TripRef {
  id: string;
  tripNo: string;
  status: TripStatus;
  leg: number;
  vehicleRegNo: string | null;
  driverName: string | null;
  plannedDepartAt: ISODate | null;
  windowStart: ISODate | null;
  windowEnd: ISODate | null;
}
export interface BoardRow {
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string;
  warehouseId: string;
  status: ShipmentStatus;
  holdActive: boolean;
  isBulk: boolean;
  channel: string | null;
  priority: ShipmentPriority;
  packages: number;
  pallets: number;
  /** Destination district. */
  zone: string | null;
  coldRequired: boolean;
  customer: string | null;
  destination: {district: string | null; pinCode: string | null};
  weightKg: number;
  value: string;
  slaDueAt: ISODate | null;
  stagedAt: ISODate | null;
  dispatchedAt: ISODate | null;
  deliveredAt: ISODate | null;
  invoiceNo: string | null;
  qcPassed: boolean;
  ewayBill: {required: boolean; entered: boolean};
  redelivery: {slotStart: ISODate; slotEnd: ISODate | null} | null;
  /** The shipment's newest trip (may be a closed or cancelled one). */
  trip: TripRef | null;
}
export interface BoardKpis {
  readyToDispatch: number;
  dispatchedToday: number;
  delivered: number;
  delta: {previous: {dispatchedToday: number; delivered: number}; changePct: {dispatchedToday: number | null; delivered: number | null}; basis: 'YESTERDAY'};
  statusMix: {status: 'READY' | 'IN_TRANSIT' | 'DELIVERED_TODAY' | 'FAILED'; count: number}[];
  podMix: {type: 'OTP' | 'OVERRIDE' | 'NO_POD'; count: number}[];
  planCoveragePct: number | null;
  redelivery: number;
  vehiclesScheduled: number;
  tripsInTransit: number;
  shipmentsInTransit: number;
  failedDeliveries: number;
  ewayBills: {required: number; entered: number};
  onTimePct: number | null;
  onTimeDays: number;
  documents: {key: 'INVOICE' | 'PACKING_QC' | 'EWAY_BILL' | 'DELIVERY_NOTE'; label: string; done: number; total: number}[];
}
export interface ActivityRow {
  id: string;
  shipmentId: string;
  shipmentNo: string;
  warehouseId: string;
  action: string;
  fromStatus: string | null;
  toStatus: ShipmentStatus;
  actorType: string;
  note: string | null;
  at: ISODate;
}
/** W11.02 order dispatch details. */
export interface Readiness {
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string | null;
  warehouseId: string;
  status: ShipmentStatus;
  holdActive: boolean;
  coldRequired: boolean;
  customer: {name: string | null; farmName: string | null; phoneMasked: string | null};
  destination: {district: string | null; pinCode: string | null};
  weightKg: number;
  value: string;
  slaDueAt: ISODate | null;
  lines: {lineNo: number; variantId: string; qty: number; packedQty: number}[];
  packages: {total: number; verified: number; loaded: number};
  payment: {verified: boolean; label: string};
  qaRelease: {released: boolean; holdActive: boolean};
  packingQc: {passed: boolean; at: ISODate | null};
  invoice: {docNo: string | null; issuedAt: ISODate | null; matchesPacked: boolean};
  ewayBill: {required: boolean; status: 'NOT_REQUIRED' | 'NOT_ENTERED' | 'ENTERED' | 'EXPIRED'; refNo: string | null; validUntil: ISODate | null};
  attempts: number;
  redelivery: {slotStart: ISODate; slotEnd: ISODate | null} | null;
  trip: (TripRef & {departedAt: ISODate | null; etaAt: ISODate | null}) | null;
  legs: {leg: number; tripId: string; tripNo: string; status: TripStatus; departedAt: ISODate | null}[];
}

// ── Fleet masters ──
export interface Carrier {
  id: string;
  name: string;
  type: CarrierType;
  phone: string | null;
  coldCapable: boolean;
  /** Routes served; empty = any. */
  routeIds: string[];
  slaHours: number | null;
  status: FleetStatus;
  version: number;
  /** Completed trips with a delivery window, last 90 days. */
  onTimePct: number | null;
  /** Sum of its active vehicles. */
  capacityKg: number;
  /** Future: the backend sends null today. */
  ratePerTonnePaise: number | null;
  rating: number | null;
}
export interface Vehicle {
  id: string;
  regNo: string;
  carrierId: string | null;
  /** null = shared pool. */
  warehouseId: string | null;
  vehicleClass: VehicleClass;
  capacityKg: number;
  capacityM3: number | null;
  refrigerated: boolean;
  make: string | null;
  model: string | null;
  status: FleetStatus;
  eligible: boolean;
  coldEligible: boolean;
  eligibilityReasons: string[];
  busy: boolean;
  currentTripNo: string | null;
  availability: 'ON_TRIP' | 'IN_SERVICE' | 'AVAILABLE' | 'INACTIVE';
  version: number;
}
export interface Driver {
  id: string;
  name: string;
  phone: string;
  carrierId: string | null;
  warehouseId: string | null;
  status: FleetStatus;
  /** Set = uses the FarmX driver app (gets the trip there and accepts / declines it). */
  appUserId: string | null;
  driverType: 'EMPLOYEE' | 'PARTNER' | 'THREE_PL';
  defaultVehicleId: string | null;
  defaultVehicleRegNo: string | null;
  eligible: boolean;
  coldEligible: boolean;
  eligibilityReasons: string[];
  busy: boolean;
  currentTripNo: string | null;
  availability: 'ON_TRIP' | 'AVAILABLE' | 'OFF';
  version: number;
}
export interface RouteStop {
  name: string;
  lat: number | null;
  lng: number | null;
  shipmentId?: string | null;
}
export interface DispatchRoute {
  id: string;
  warehouseId: string;
  code: string;
  name: string;
  corridorName: string | null;
  districts: string[];
  stops: RouteStop[];
  transitMinutes: number | null;
  distanceKm: number | null;
  isActive: boolean;
}

// ── Trips ──
interface TripBase {
  id: string;
  tripNo: string;
  warehouseId: string;
  type: TripType;
  status: TripStatus;
  vehicle: {id: string; regNo: string; vehicleClass: VehicleClass; capacityKg: number | null} | null;
  driver: {id: string; name: string} | null;
  carrier: {id: string; name: string; type: CarrierType} | null;
  route: {id: string; code: string; name: string} | null;
  dockDoorId: string | null;
  plannedKg: number;
  loadedPct: number;
  plannedDepartAt: ISODate | null;
  departedAt: ISODate | null;
  etaAt: ISODate | null;
  completedAt: ISODate | null;
  lastPingAt: ISODate | null;
  position: {lat: number; lng: number} | null;
  stopsTotal: number;
  stopsDone: number;
  packages: number;
  /** The driver app's answer to this assignment; null = not answered (or a driver without the app). */
  driverResponse: DriverResponse | null;
  driverResponseAt: ISODate | null;
  driverResponseReason: string | null;
  windowStart: ISODate | null;
  windowEnd: ISODate | null;
  from: string | null;
  to: string | null;
  version: number;
}
export interface TripRow extends TripBase {
  /** Number of shipments (the detail returns the rows instead). */
  shipments: number;
}
export interface TripShipment {
  shipmentId: string;
  seq: number;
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
    units: number;
    customer: {name: string | null; farmName: string | null; phone: string | null};
    destination: {district: string | null; pinCode: string | null; formatted: string | null; lat: number | null; lng: number | null};
  } | null;
}
export type TripStepKey = 'ASSIGN' | 'SCHEDULE' | 'CHECKLIST' | 'SCAN_OUT' | 'CONFIRM';
export type TripBlocker = 'VEHICLE_OR_DRIVER_MISSING' | 'CHECKLIST_FAILED' | 'CHECKLIST_NOT_CONFIRMED' | 'CUSTODY_NOT_ACCEPTED' | 'DRIVER_ACK_MISSING' | 'SCAN_OUT_INCOMPLETE';
export interface TripDetail extends TripBase {
  shipments: TripShipment[];
  /** null for transfer trips and trips made before the wizard. */
  steps: {key: TripStepKey; label: string; done: boolean}[] | null;
  blockers: TripBlocker[];
  assignmentVersion: number | null;
  routeStops: RouteStop[];
  note: string | null;
}
export type TripFilter = {warehouseId?: string; status?: TripStatus; type?: 'STANDARD' | 'BULK'; q?: string};
export interface TripCreate {
  warehouseId: string;
  shipmentIds: string[];
  vehicleId?: string;
  driverId?: string;
  carrierId?: string;
  routeId?: string;
  dockDoorId?: string;
  plannedDepartAt?: string;
  etaAt?: string;
  windowStart?: string;
  windowEnd?: string;
  note?: string;
}
export interface FitCheck {
  ok: boolean;
  issues: {code: string; message: string}[];
  totals: {shipments: number; weightKg: number; capacityKg: number | null; utilisationPct: number | null; coldRequired: boolean};
}
export type FitBody = {warehouseId: string; shipmentIds: string[]; vehicleId?: string; driverId?: string; carrierId?: string; routeId?: string};
export interface FleetSummary {
  vehicles: number;
  vehiclesAvailable: number;
  vehiclesOnTrip: number;
  vehiclesInService: number;
  servicesDueSoon: number;
  activeTrips: number;
  delayedTrips: number;
  utilisationPct: number | null;
}

export const dispatchOpsRepository = {
  board: (tab: BoardTab, f: BoardFilter, p: {page: number; limit: number}, signal?: Sig): Promise<Page<BoardRow>> => op('GET /v1/wms/dispatch/board').page<BoardRow>({query: {...clean({...f, tab}), ...p}, signal}),
  kpis: (f: Omit<BoardFilter, 'q'>, signal?: Sig) => op('GET /v1/wms/dispatch/board/kpis').call<BoardKpis>({query: clean(f), signal}),
  activity: (q: {warehouseId?: string; limit?: number}, signal?: Sig) => op('GET /v1/wms/dispatch/activity').call<ActivityRow[]>({query: clean(q), signal}),
  readiness: (shipmentId: string, signal?: Sig) => op('GET /v1/wms/dispatch/shipments/{id}/readiness').call<Readiness>({params: {id: shipmentId}, signal}),
  fleetSummary: (q: {warehouseId?: string}, signal?: Sig) => op('GET /v1/wms/dispatch/fleet/summary').call<FleetSummary>({query: clean(q), signal}),

  carriers: (q: {type?: CarrierType; status?: FleetStatus; q?: string; minOnTimePct?: number; vehicleClass?: VehicleClass}, signal?: Sig) => op('GET /v1/wms/dispatch/carriers').call<Carrier[]>({query: clean(q), signal}),
  /** With a warehouse: its own vehicles / drivers plus the shared pool. */
  vehicles: (q: {warehouseId?: string; status?: FleetStatus; carrierId?: string; vehicleClass?: VehicleClass}, signal?: Sig) => op('GET /v1/wms/dispatch/vehicles').call<Vehicle[]>({query: clean(q), signal}),
  drivers: (q: {warehouseId?: string; status?: FleetStatus; carrierId?: string}, signal?: Sig) => op('GET /v1/wms/dispatch/drivers').call<Driver[]>({query: clean(q), signal}),
  routes: (q: {warehouseId?: string; active?: boolean}, signal?: Sig) => op('GET /v1/wms/dispatch/routes').call<DispatchRoute[]>({query: clean(q), signal}),

  trips: (f: TripFilter, p: {page: number; limit: number}, signal?: Sig): Promise<Page<TripRow>> => op('GET /v1/wms/dispatch/trips').page<TripRow>({query: {...clean(f), ...p}, signal}),
  trip: (id: string, signal?: Sig) => op('GET /v1/wms/dispatch/trips/{id}').call<TripDetail>({params: {id}, signal}),
  /** A read (fulfilment.view) sent as POST: changes nothing. */
  fitCheck: (body: FitBody, signal?: Sig) => op('POST /v1/wms/dispatch/trips/fit-check').call<FitCheck>({body, signal}),
  /** logistics.dispatch_assign */
  createTrip: (body: TripCreate, w: W = {}) => op('POST /v1/wms/dispatch/trips').call<TripDetail>({body, ...w}),
};
