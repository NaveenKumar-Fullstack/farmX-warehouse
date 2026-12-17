'use client';
import {create} from 'zustand';
import {persist} from 'zustand/middleware';
import {SETTINGS_KEY, type AccentId, type DensityId, type FontId, type FontSizeId} from '@/constants/theme';
import type {RangeId} from '@/lib/dateRange';
import type {User} from '@/types';

/** Appearance preferences (Settings → Appearance). Applied by <SettingsApplier/>. */
interface SettingsState {
  font: FontId;
  fontSize: FontSizeId;
  accent: AccentId;
  density: DensityId;
  sidebarCollapsed: boolean;
  reduceMotion: boolean;
  set: (p: Partial<Omit<SettingsState, 'set' | 'reset'>>) => void;
  reset: () => void;
}
const DEFAULTS = {font: 'inter', fontSize: 'md', accent: 'orange', density: 'comfortable', sidebarCollapsed: false, reduceMotion: false} as const;

export const useSettings = create<SettingsState>()(
  persist(set => ({...DEFAULTS, set: p => set(p), reset: () => set({...DEFAULTS})}), {name: SETTINGS_KEY, version: 1}),
);

/**
 * Signed-in user for the UI, derived from GET /v1/wms/me (see store/shell.ts). Not persisted:
 * after a reload the guard refreshes the session and loads /me again.
 */
interface AuthState {
  user: User | null;
  /** Replace the UI user (Settings → profile edits). */
  login: (u: User) => void;
  logout: () => void;
}
export const useAuth = create<AuthState>(set => ({user: null, login: user => set({user}), logout: () => set({user: null})}));

/**
 * Warehouse in scope ('all' or a warehouse id from /me) and the dashboard date range. Persisted,
 * so the choice survives reloads; store/shell.ts drops an id the user can no longer open.
 */
interface ScopeState {
  warehouse: string;
  range: RangeId;
  setWarehouse: (id: string) => void;
  setRange: (range: RangeId) => void;
}
export const useScope = create<ScopeState>()(
  persist(set => ({warehouse: '', range: 'month', setWarehouse: warehouse => set({warehouse}), setRange: range => set({range})}), {
    name: 'farmx.wms.scope',
    version: 2,
    // v1 held mock ids ('mother', …): start again from the user's default warehouse.
    migrate: (old, version) => ({...(old as ScopeState), ...(version < 2 ? {warehouse: ''} : {})}),
  }),
);

/** warehouseId for repositories: undefined = "All warehouses" (or not chosen yet). */
export const currentWarehouseId = (): string | undefined => {
  const w = useScope.getState().warehouse;
  return w && w !== 'all' ? w : undefined;
};
/** `{warehouseId}` query fragment for scoped calls ({} for All warehouses). */
export const scopeQuery = (): {warehouseId?: string} => {
  const id = currentWarehouseId();
  return id ? {warehouseId: id} : {};
};

/** @deprecated Mock read-state used by the mock search page. The bell uses the backend. */
/** Read-state of notifications (ids marked read). */
interface InboxState {
  read: string[];
  markRead: (ids: string[]) => void;
}
export const useInbox = create<InboxState>()(persist(set => ({read: [], markRead: ids => set(s => ({read: [...new Set([...s.read, ...ids])]}))}), {name: 'farmx.wms.inbox', version: 1}));

/** In-memory toasts. */
interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}
interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
}
export const useToasts = create<ToastState>(set => ({
  toasts: [],
  push: t => {
    const id = Date.now() + Math.random();
    set(s => ({toasts: [...s.toasts, {...t, id}]}));
    setTimeout(() => set(s => ({toasts: s.toasts.filter(x => x.id !== id)})), 3600);
  },
  dismiss: id => set(s => ({toasts: s.toasts.filter(x => x.id !== id)})),
}));
export const toast = {
  success: (title: string, message?: string) => useToasts.getState().push({kind: 'success', title, message}),
  error: (title: string, message?: string) => useToasts.getState().push({kind: 'error', title, message}),
  info: (title: string, message?: string) => useToasts.getState().push({kind: 'info', title, message}),
};

/** Mobile sidebar drawer (opened from the top bar or a page's own top nav). */
export const useShell = create<{menu: boolean; setMenu: (menu: boolean) => void}>(set => ({menu: false, setMenu: menu => set({menu})}));
