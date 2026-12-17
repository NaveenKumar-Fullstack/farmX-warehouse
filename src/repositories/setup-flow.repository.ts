/** Warehouse Setup guided flow (Prompt 14): read-only masters, devices, roles, audit, notification preferences, integrations and sync status. */
import {op} from '@/api/op';
import type {Page} from '@/api/types';

type Sig = {signal?: AbortSignal};

export interface AuditRow {
  id: string;
  at: string;
  actor: {id: string; name: string | null; role: null} | null;
  event: string;
  entityType: string;
  entityRef: string | null;
  result: 'SUCCESS';
  reason: string | null;
}
export interface NumberSeries {
  key: string;
  label: string;
  prefix: string;
  example: string;
  resetsEvery: 'DAY' | 'MONTH';
}
export type IntegrationState = 'CONNECTED' | 'DEGRADED' | 'NOT_CONFIGURED' | 'NOT_AVAILABLE';
export interface Integration {
  key: string;
  label: string;
  purpose: string;
  state: IntegrationState;
  lastOkAt: string | null;
  note: string | null;
}
export interface SyncStatus {
  eventsPending: number;
  oldestPendingAgeSec: number;
  healthy: boolean;
  storefrontPublishedAt: string | null;
  asOf: string;
}
export type NotifChannel = 'PUSH' | 'EMAIL' | 'SMS';
export interface NotifPref {
  category: string;
  mandatory: boolean;
  push: boolean;
  email: boolean;
  sms: boolean;
}
/** Carriers, vehicles and routes share this loose read shape (lists with no schema in the docs). */
export interface FleetRow {
  id: string;
  code?: string | null;
  name: string;
  status?: string | null;
  [k: string]: unknown;
}
export interface Code {
  code: string;
  label: string;
}
export interface StockLookups {
  adjustmentReasons: Code[];
  qualityReviewReasons: Code[];
  relabelReasons: Code[];
  varianceResolutions: Code[];
}

export const setupFlowRepository = {
  audit: (f: {warehouseId?: string; from?: string; to?: string; entityType?: string; page: number; limit: number}, o: Sig = {}): Promise<Page<AuditRow>> =>
    op('GET /v1/wms/audit').page<AuditRow>({query: f, signal: o.signal}),
  numbering: (o: Sig = {}) => op('GET /v1/wms/settings/numbering').call<NumberSeries[]>({signal: o.signal}),
  integrations: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/integrations/status').call<Integration[]>({query: {warehouseId}, signal: o.signal}),
  sync: (o: Sig = {}) => op('GET /v1/wms/sync-status').call<SyncStatus>({signal: o.signal}),
  notifPrefs: (o: Sig = {}) => op('GET /v1/notifications/preferences').call<NotifPref[]>({signal: o.signal}),
  saveNotifPrefs: (changes: {category: string; channel: NotifChannel; enabled: boolean}[], idempotencyKey: string) =>
    op('PUT /v1/notifications/preferences').call<NotifPref[]>({body: {changes}, idempotencyKey}),
  stockLookups: (o: Sig = {}) => op('GET /v1/wms/stock/lookups').call<StockLookups>({signal: o.signal}),
  carriers: (o: Sig = {}) => op('GET /v1/wms/dispatch/carriers').call<FleetRow[]>({signal: o.signal}),
  vehicles: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/dispatch/vehicles').call<FleetRow[]>({query: {warehouseId}, signal: o.signal}),
  routes: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/dispatch/routes').call<FleetRow[]>({query: {warehouseId}, signal: o.signal}),
};
