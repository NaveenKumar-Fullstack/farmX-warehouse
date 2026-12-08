'use client';
import {create} from 'zustand';
import {persist} from 'zustand/middleware';
import {SETTINGS_KEY, type AccentId, type DensityId, type FontId, type FontSizeId} from '@/constants/theme';
import type {RangeId} from '@/mocks/dashboards.mock';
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

interface AuthState {
  user: User | null;
  login: (u: User) => void;
  logout: () => void;
}
export const useAuth = create<AuthState>()(
  persist(set => ({user: null, login: user => set({user}), logout: () => set({user: null})}), {name: 'farmx.wms.auth', version: 1}),
);

/** Warehouse filter in the top bar ('all' or a warehouse id) and the dashboard date range. */
interface ScopeState {
  warehouse: string;
  range: RangeId;
  setWarehouse: (id: string) => void;
  setRange: (range: RangeId) => void;
}
export const useScope = create<ScopeState>()(
  persist(set => ({warehouse: 'all', range: 'month', setWarehouse: warehouse => set({warehouse}), setRange: range => set({range})}), {name: 'farmx.wms.scope', version: 1}),
);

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
