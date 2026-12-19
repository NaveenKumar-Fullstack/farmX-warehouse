/**
 * Planning of one trip (Figma 07.08 Logistics Assignment, 07.09 Scheduling, 07.10 Route, W18.04 load plan).
 * Failed deliveries (W11.10) are decided on the DELIVERY exception: fulfilmentFlowRepository.resolveException.
 */
import {op} from '@/api/op';
import type {TripDetail, TripStatus} from './dispatch-ops.repository';

type Sig = AbortSignal | undefined;
type W = {idempotencyKey?: string};
type ISODate = string;

export interface TripRouteStop {
  name: string;
  lat: number | null;
  lng: number | null;
  shipmentId: string | null;
  /** Straight-line km from the last GPS position; null before the first ping. */
  distanceKm: number | null;
  state: 'PASSED' | 'NEXT' | 'UPCOMING';
  outcome: 'DELIVERED' | 'FAILED' | 'PENDING' | null;
}
export interface TripRoute {
  tripId: string;
  route: {id: string; code: string; name: string; corridorName: string | null} | null;
  stops: TripRouteStop[];
  /** GPS points of the last 24 h, oldest first. */
  breadcrumb: {at: ISODate; lat: number; lng: number; speedKmh: number | null}[];
}
export interface LoadPlan {
  tripId: string;
  tripNo: string;
  status: TripStatus;
  weight: {kg: number; capacityKg: number | null; pct: number | null};
  volume: {m3: number | null; capacityM3: number | null; pct: number | null; unsizedPackages: number};
  cold: {kg: number; capacityKg: number | null; pct: number | null};
  packages: {total: number; cold: number; ambient: number};
  issues: {code: string; message: string}[];
  canConfirm: boolean;
  assignmentVersion: number;
  confirmation: {at: ISODate; by: string | null; current: boolean} | null;
}

/** All writes: logistics.dispatch_assign. */
export const dispatchPlanRepository = {
  /** Another vehicle and / or driver (reason ≥ 5 characters). Clears the driver's earlier answer. */
  reassign: (id: string, body: {vehicleId?: string; driverId?: string; reason: string}, w: W = {}) => op('POST /v1/wms/dispatch/trips/{id}/reassign').call<TripDetail>({params: {id}, body, ...w}),
  /** PLANNED / LOADING only; its shipments go back to the ready list. */
  cancel: (id: string, reason: string, w: W = {}) => op('POST /v1/wms/dispatch/trips/{id}/cancel').call<TripDetail>({params: {id}, body: {reason}, ...w}),
  addShipments: (id: string, shipmentIds: string[], w: W = {}) => op('POST /v1/wms/dispatch/trips/{id}/shipments').call<TripDetail>({params: {id}, body: {shipmentIds}, ...w}),
  removeShipment: (id: string, shipmentId: string, w: W = {}) => op('DELETE /v1/wms/dispatch/trips/{id}/shipments/{shipmentId}').call<TripDetail>({params: {id, shipmentId}, ...w}),
  loadPlan: (id: string, signal?: Sig) => op('GET /v1/wms/dispatch/trips/{id}/load-plan').call<LoadPlan>({params: {id}, signal}),
  confirmLoadPlan: (id: string, assignmentVersion: number, w: W = {}) => op('POST /v1/wms/dispatch/trips/{id}/load-plan/confirm').call<LoadPlan>({params: {id}, body: {assignmentVersion}, ...w}),
  route: (id: string, signal?: Sig) => op('GET /v1/wms/dispatch/trips/{id}/route').call<TripRoute>({params: {id}, signal}),
  /** `sequence` = current 0-based stop indexes in the new order (before departure); `etaAt` until completion. */
  updateRoute: (id: string, body: {sequence?: number[]; etaAt?: string | null; expectedVersion: number}, w: W = {}) => op('PATCH /v1/wms/dispatch/trips/{id}/route').call<TripRoute>({params: {id}, body, ...w}),
};
