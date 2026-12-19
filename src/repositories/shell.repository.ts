/** The panel shell: who am I (`/v1/wms/me`), header search, scan box, notification bell. */
import {isApiError} from '@/api/errors';
import {op, opPath} from '@/api/op';
import {openStream} from '@/api/stream';

export interface MeWarehouse {
  id: string;
  code: string;
  name: string;
  type: 'MOTHER' | 'SATELLITE' | string;
  status: string;
  city: string | null;
  stateName: string | null;
  /** Saved location; missing until the backend that sends it is live. */
  latitude?: string | null;
  longitude?: string | null;
  addressLine?: string | null;
  pinCode?: string | null;
  /** Permission keys the user holds AT this warehouse (global grants included). */
  permissions: string[];
}
export interface Me {
  user: {
    id: string;
    fullName: string | null;
    email: string | null;
    initials: string | null;
    roles: string[];
    employeeCode: string | null;
    jobTitle: string | null;
    shift: {id: string; name: string; startsAt: string; endsAt: string; onNow: boolean} | null;
  };
  /** Holds warehouse.view GLOBALLY: may pick "All warehouses". */
  canSeeAll: boolean;
  warehouses: MeWarehouse[];
  defaultWarehouseId: string | null;
  preferences: Record<string, unknown> | null;
  modules: Record<string, boolean>;
}

export interface SearchHit {
  type: string;
  id: string;
  title: string;
  subtitle: string;
  warehouseId: string | null;
}
export interface ScanHit {
  kind: string;
  id: string;
  /** Backend API path under /v1/wms that opens it. */
  route: string;
  warehouseId: string | null;
}

export interface InboxItem {
  id: string;
  category: string;
  priority: string;
  title: string;
  body: string;
  data: unknown;
  read: boolean;
  readAt: string | null;
  createdAt: string;
  kind: string;
  tags: string[];
  actionLabel: string | null;
  deepLink: string | null;
}

/** The warehouse panel reads the WAREHOUSE inbox (INTERNAL users default to ADMIN). */
const APP = 'WAREHOUSE';

export const shellRepository = {
  me: (signal?: AbortSignal) => op('GET /v1/wms/me').call<Me>({signal}),

  search: (q: string, signal?: AbortSignal) => op('GET /v1/wms/search').call<SearchHit[]>({query: {q}, signal}),

  /** Scan box: any code (QR, GRN, bin, vehicle …); unknown to /scan → try the label resolver. */
  async scan(code: string, signal?: AbortSignal): Promise<ScanHit | {kind: 'label'; label: unknown}> {
    try {
      return await op('GET /v1/wms/scan').call<ScanHit>({query: {code}, signal});
    } catch (e) {
      if (!isApiError(e) || e.status !== 404 || code.trim().length < 3) throw e;
      return {kind: 'label', label: await op('GET /v1/wms/labels/resolve').call<unknown>({query: {code}, signal})};
    }
  },

  unreadCount: (warehouseId?: string, signal?: AbortSignal) =>
    op('GET /v1/notifications/unread-count').call<{unreadCount: number; notifications: number; announcements: number}>({query: {app: APP, warehouseId}, signal}),

  inbox: (q: {warehouseId?: string; unread?: boolean; cursor?: string; limit?: number} = {}, signal?: AbortSignal) =>
    op('GET /v1/notifications').page<InboxItem>({query: {app: APP, limit: 10, ...q}, signal}),

  markRead: (id: string) => op('POST /v1/notifications/{id}/read').call<InboxItem>({params: {id}, query: {app: APP}}),

  markAllRead: () => op('POST /v1/notifications/read-all').call<unknown>({body: {app: APP}}),

  /** Live inbox (SSE): `unread_count`, `notification`, `reauth`. Returns a stop function. */
  stream: (onEvent: (event: string, data: unknown) => void) => openStream(`${opPath('GET /v1/notifications/stream')}?app=${APP}`, {onEvent}),
};
