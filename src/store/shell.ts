'use client';
/**
 * Shell state from GET /v1/wms/me: user, warehouses (+ permission keys per warehouse), canSeeAll,
 * defaultWarehouseId, module flags. `can(key)` answers for the warehouse in scope.
 */
import {create} from 'zustand';
import {isApiError} from '@/api/errors';
import {session} from '@/api/session';
import {shellRepository, type Me, type MeWarehouse} from '@/repositories/shell.repository';
import {useAuth, useScope} from './index';

export type ShellStatus = 'idle' | 'loading' | 'ready' | 'signed-out' | 'forbidden' | 'error';

interface ShellState {
  status: ShellStatus;
  me: Me | null;
  error: unknown;
  /** Refresh the session if needed, then load /me. */
  load: () => Promise<void>;
  reset: (status?: ShellStatus) => void;
}

const roleLabel = (me: Me) => me.user.jobTitle ?? me.user.roles[0]?.replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) ?? 'Warehouse staff';

/** Keep the persisted choice when it is still allowed; else the default warehouse. */
function reconcileScope(me: Me) {
  const {warehouse, setWarehouse} = useScope.getState();
  const ok = (warehouse === 'all' && me.canSeeAll) || me.warehouses.some(w => w.id === warehouse);
  if (!ok) setWarehouse(me.defaultWarehouseId ?? me.warehouses[0]?.id ?? (me.canSeeAll ? 'all' : ''));
}

let inflight: Promise<void> | null = null;

export const useShellStore = create<ShellState>((set, get) => ({
  status: 'idle',
  me: null,
  error: null,
  load() {
    inflight ??= (async () => {
      if (get().status !== 'ready') set({status: 'loading', error: null});
      try {
        const token = await session.ensure();
        if (!token) return set({status: 'signed-out', me: null});
        const me = await shellRepository.me();
        reconcileScope(me);
        useAuth.getState().login({id: me.user.id, name: me.user.fullName ?? me.user.email ?? 'Staff', email: me.user.email ?? '', initials: me.user.initials ?? (me.user.fullName ?? 'U').charAt(0).toUpperCase(), role: roleLabel(me)});
        set({status: 'ready', me, error: null});
      } catch (e) {
        if (isApiError(e) && e.status === 401) set({status: 'signed-out', me: null});
        else if (isApiError(e) && e.status === 403) set({status: 'forbidden', error: e});
        else set({status: 'error', error: e});
      }
    })().finally(() => {
      inflight = null;
    });
    return inflight;
  },
  reset(status = 'idle') {
    useAuth.getState().logout();
    set({status, me: null, error: null});
  },
}));

// A failed refresh anywhere (or sign-out in another tab) ends the shell.
if (typeof window !== 'undefined')
  session.on(e => {
    if (e.type === 'expired' || e.type === 'signed-out') useShellStore.getState().reset('signed-out');
  });

// ── selectors ────────────────────────────────────────────────────────────────

export const useMe = () => useShellStore(s => s.me);
export const useWarehouses = (): MeWarehouse[] => useShellStore(s => s.me?.warehouses) ?? EMPTY;
const EMPTY: MeWarehouse[] = [];

/** Keys usable in the current scope: one warehouse → its keys; All → any warehouse's keys. */
export function keysInScope(me: Me | null, warehouse: string): Set<string> {
  if (!me) return new Set();
  const list = warehouse && warehouse !== 'all' ? me.warehouses.filter(w => w.id === warehouse) : me.warehouses;
  return new Set(list.flatMap(w => w.permissions));
}

/** May ask for a stock adjustment (Super Admin decides it). Fixing an owner still needs inventory.adjust. */
export const ADJUST_REQUEST = ['inventory.adjust', 'inventory.adjust_request'] as const;

/** `can(key)` / `can([a, b])` (any of) for the warehouse in scope. */
export function useCan() {
  const me = useShellStore(s => s.me);
  const warehouse = useScope(s => s.warehouse);
  const keys = keysInScope(me, warehouse);
  return (key: string | readonly string[]) => (typeof key === 'string' ? keys.has(key) : key.some(k => keys.has(k)));
}

/** Non-hook check (event handlers, repositories). */
export function can(key: string | readonly string[]): boolean {
  const keys = keysInScope(useShellStore.getState().me, useScope.getState().warehouse);
  return typeof key === 'string' ? keys.has(key) : key.some(k => keys.has(k));
}

export const moduleOn = (me: Me | null, flag: string | undefined) => !flag || me?.modules?.[flag] !== false;


export interface WarehouseOption {
  id: string;
  label: string;
  hint: string;
}
/** Switcher options from /me: "All warehouses" first when canSeeAll. */
export function useWarehouseOptions(): WarehouseOption[] {
  const me = useShellStore(s => s.me);
  if (!me) return [];
  const list = me.warehouses.map(w => ({id: w.id, label: w.name, hint: [w.code, w.city, w.type === 'MOTHER' ? 'Mother' : null].filter(Boolean).join(' · ')}));
  return me.canSeeAll ? [{id: 'all', label: `All warehouses (${me.warehouses.length})`, hint: 'Every warehouse you can see'}, ...list] : list;
}
