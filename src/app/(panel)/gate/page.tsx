'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState} from 'react';
import {AlertTriangle, ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Eye, Pencil, Plus, RefreshCcw, Search, SlidersHorizontal, SquareKanban, Trash2} from 'lucide-react';
import {ConfirmDialog, GateInModal, ShipmentDrawer, shortTime} from '@/components/gate/GateDialogs';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {GateFlow, type FlowDoc, type FlowStep} from '@/components/gate/GateFlow';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import {EntryStatusCard, GateEmpty, GateKpiCard, GateStatusChip, IconBtn, RecentActivityCard} from '@/components/gate/GateParts';
import {ShipmentWizard} from '@/components/gate/ShipmentWizard';
import {EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast, useScope} from '@/store';
import type {GateShipment, GateStatus} from '@/types';

const PAGE = 5;
const TABS: {id: 'all' | GateStatus; label: string}[] = [
  {id: 'all', label: 'All'},
  {id: 'Expected', label: 'Expected'},
  {id: 'Arrived', label: 'Arrived'},
  {id: 'In Progress', label: 'In Progress'},
  {id: 'Blocked', label: 'Blocked'},
];

export default function GatePage() {
  const router = useRouter();
  const {warehouse: scope, setWarehouse} = useScope();
  const res = useResource(() => warehouseRepository.gate.dashboard(scope), [scope]);
  const opts = useResource(warehouseRepository.gate.formOptions);
  const [tab, setTab] = useState<'all' | GateStatus>('all');
  const [q, setQ] = useState('');
  const [bay, setBay] = useState('all');
  const [dateF, setDateF] = useState('all');
  const [draft, setDraft] = useState({wh: '', status: 'all' as 'all' | GateStatus, date: 'all', bay: 'all'});
  const [filters, setFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [auto, setAuto] = useState(true);
  const [wizard, setWizard] = useState<{open: boolean; edit?: GateShipment; key: number}>({open: false, key: 0});
  const [view, setView] = useState<GateShipment | null>(null);
  const [gateIn, setGateIn] = useState<GateShipment | null>(null);
  const [del, setDel] = useState<GateShipment | null>(null);
  const [busy, setBusy] = useState(false);
  const [flow, setFlow] = useState<{step: FlowStep | null; s: GateShipment | null; doc: FlowDoc | null}>({step: null, s: null, doc: null});
  const d = res.data;
  const startFlow = (step: FlowStep, s: GateShipment, doc: FlowDoc | null = null) => (setView(null), setFlow({step, s, doc}));

  useEffect(() => {
    if (!auto) return;
    const id = setInterval(res.retry, 30_000);
    return () => clearInterval(id);
  }, [auto, res.retry]);
  useEffect(() => setPage(1), [tab, q, bay, dateF]);
  useEffect(() => {
    if (filters) setDraft({wh: scope, status: tab, date: dateF, bay});
  }, [filters, scope, tab, dateF, bay]);
  // /gate?create=1 (Create Shipment from the dashboard) opens the wizard straight away.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('create') !== '1') return;
    setWizard(w => ({open: true, key: w.key + 1}));
    window.history.replaceState(null, '', '/gate');
  }, []);

  const all = useMemo(() => d?.shipments ?? [], [d]);
  const counts = useMemo(() => Object.fromEntries(TABS.map(t => [t.id, t.id === 'all' ? all.length : all.filter(s => s.status === t.id).length])), [all]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter(
      s =>
        (tab === 'all' || s.status === tab) &&
        (bay === 'all' || s.bay === bay) &&
        (dateF === 'all' || s.date === dateF) &&
        (!needle || `${s.id} ${s.ref} ${s.vehicle} ${s.vehicle.replace(/\s/g, '')} ${s.recipient} ${s.farmId} ${s.driver}`.toLowerCase().includes(needle)),
    );
  }, [all, tab, bay, dateF, q]);
  const dates = useMemo(() => [...new Set(all.map(s => s.date))].sort(), [all]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);

  const openWizard = (edit?: GateShipment) => setWizard(w => ({open: true, edit, key: w.key + 1}));
  const toScale = (s: GateShipment) => router.push(`/gate/weighment?vehicle=${encodeURIComponent(s.vehicle.replace(/\s+/g, '-'))}`);

  const doGateIn = async (s: GateShipment, thenScale: boolean) => {
    setBusy(true);
    try {
      const upd = await warehouseRepository.gate.setStatus(s.id, 'In Progress');
      res.retry();
      setGateIn(null);
      setView(null);
      toast.success('Boom barrier raised', `${upd.vehicle} → ${upd.bay}`);
      if (thenScale) toScale(upd);
    } catch (e) {
      toast.error('Gate-in failed', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
          <ArrowLeft size={13} /> Back to dashboard
        </Link>
        <div className="mt-3 flex flex-wrap items-end gap-4">
          <div className="min-w-0 flex-1 basis-full sm:basis-auto">
            <h1 className="text-[clamp(1.6rem,2.6vw,2.05rem)] font-semibold tracking-tight">Gate &amp; weighbridge</h1>
            <p className="mt-1 text-[0.86rem] text-ink-3">Every vehicle is identified, checked and timestamped before it enters.</p>
          </div>
          <button
            onClick={() => (opts.data ? openWizard() : toast.info('Loading form…'))}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-surface px-5 text-[0.88rem] font-medium shadow-[0_6px_20px_-8px_rgba(16,24,40,.25)] transition hover:-translate-y-0.5">
            <Plus size={17} /> Create Shipment
          </button>
          <Link href="/gate/weighment" className="brand-gradient inline-flex h-11 items-center gap-2 rounded-full px-5 text-[0.88rem] font-semibold text-white shadow-[0_10px_24px_-10px_var(--brand)] transition hover:-translate-y-0.5">
            <Plus size={17} /> Start weighment
          </Link>
        </div>
      </div>

      {res.status === 'error' && !d ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d ? (
        <PageSkeleton />
      ) : !d.shipments.length ? (
        <GateEmpty kpis={d.emptyKpis} onNew={() => (opts.data ? openWizard() : toast.info('Loading form…'))} onSchedule={() => (setWarehouse('mother'), toast.info('Showing Mother WH - Eluru', '3 vehicles are scheduled there today.'))} />
      ) : (
        <div className="rise space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {d.kpis.map(k => (
              <GateKpiCard key={k.id} k={k} />
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <EntryStatusCard slices={d.entry} />
            <RecentActivityCard rows={d.activity} />
          </div>

          <section className="rounded-2xl border border-line bg-surface p-3 shadow-card sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <div role="tablist" className="no-scrollbar flex min-w-0 flex-1 basis-full gap-2 overflow-x-auto sm:basis-auto">
                {TABS.map(t => {
                  const on = tab === t.id;
                  const red = t.id === 'Blocked';
                  return (
                    <button
                      key={t.id}
                      role="tab"
                      aria-selected={on}
                      onClick={() => setTab(t.id)}
                      className={cn(
                        'inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[0.88rem] font-semibold transition',
                        on ? 'brand-gradient text-white shadow-[0_8px_18px_-10px_var(--brand)]' : red ? 'bg-surface-2 text-red hover:bg-red-soft' : t.id === 'Expected' ? 'bg-surface-2 text-[#1e3a8a] hover:bg-blue-soft dark:text-[#9db8ff]' : 'bg-surface-2 text-ink-2 hover:text-ink',
                      )}>
                      {red ? <AlertTriangle size={15} /> : null}
                      {t.label}
                      <span className={cn('grid min-w-5 place-items-center rounded-full px-1 text-[0.72rem]', on ? 'bg-white/25' : red ? 'bg-red text-white' : 'text-ink-3')}>{counts[t.id]}</span>
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => (setAuto(a => !a), toast.info(auto ? 'Auto-refresh paused' : 'Auto-refresh on', auto ? undefined : 'Every 30 seconds'))}
                aria-pressed={auto}
                className={cn('inline-flex items-center gap-2 text-[0.84rem]', auto ? 'text-ink-2' : 'text-ink-3 line-through')}>
                Auto-refresh (30s)
                <RefreshCcw size={16} className={cn(res.status === 'loading' && 'animate-spin text-brand')} />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 rounded-2xl bg-surface-2 p-2">
              <label className="flex h-11 min-w-0 flex-[1_1_260px] items-center gap-3 rounded-xl bg-surface px-4 shadow-card">
                <Search size={17} className="text-ink-2" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by Shipment ID, Vehicle No, or Vendor Name..." aria-label="Search shipments" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none placeholder:text-ink-3" />
              </label>
              <label className="relative flex h-11 flex-[0_1_200px] items-center rounded-xl bg-surface shadow-card">
                <select value={bay} onChange={e => setBay(e.target.value)} aria-label="Bay" className="h-full w-full appearance-none bg-transparent pr-9 pl-4 text-[0.88rem] font-semibold outline-none">
                  <option value="all">All Inbound Bays</option>
                  {d.bays.map(b => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
                <ChevronDown size={16} className="pointer-events-none absolute right-3 text-ink-2" />
              </label>
              <button onClick={() => setFilters(true)} aria-haspopup="dialog" className={cn('inline-flex h-11 items-center gap-2 rounded-xl bg-surface px-4 text-[0.88rem] font-medium shadow-card', (dateF !== 'all' || tab !== 'all' || bay !== 'all') && 'text-brand')}>
                <SlidersHorizontal size={16} /> Filters
              </button>
            </div>

            {shown.length ? (
              <div className="thin-scroll mt-4 overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-[0.9rem]">
                  <thead className="bg-table-head text-[0.76rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">
                    <tr>
                      <th className="rounded-l-xl px-3 py-5">Shipment ID</th>
                      <th className="px-3 py-5">Farm ID</th>
                      <th className="px-3 py-5">Vehicle &amp; Payload</th>
                      <th className="px-3 py-5">Time (ETA)</th>
                      <th className="px-3 py-5 text-center">Status</th>
                      <th className="rounded-r-xl px-3 py-5 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {shown.map(s => {
                      const t = shortTime(s);
                      const first = s.items[0];
                      return (
                        <tr key={s.id} className="rise transition hover:bg-surface-2">
                          <td className="px-3 py-5">
                            <button onClick={() => setView(s)} className="text-left">
                              <span className="flex items-center gap-1.5 font-bold tracking-tight">
                                <SquareKanban size={16} className="text-blue" /> {s.id}
                              </span>
                              <span className="pl-[22px] text-[0.8rem] text-ink-2">{s.ref}</span>
                            </button>
                          </td>
                          <td className="max-w-[220px] px-3 py-5">
                            <span className="block truncate font-semibold">{s.recipient}</span>
                            <span className="block truncate text-[0.8rem] text-ink-2">Farm ID - {s.farmId}</span>
                          </td>
                          <td className="px-3 py-5">
                            <span className="block font-mono font-semibold">{s.vehicle.replace(/\s/g, '')}</span>
                            <span className="text-[0.8rem] text-ink-2">
                              {first ? `${first.qty} ${first.pack.split(' ')[0]}` : '—'}
                              {s.items.length > 1 ? ` +${s.items.length - 1}` : ''}
                            </span>
                          </td>
                          <td className="px-3 py-5 font-medium">
                            {t.date},<br />
                            {t.time}
                          </td>
                          <td className="px-3 py-5 text-center">
                            <GateStatusChip status={s.status} />
                          </td>
                          <td className="px-3 py-5">
                            <span className="flex justify-center gap-2">
                              <IconBtn label={`View ${s.id}`} onClick={() => router.push(`/gate/shipments/${s.id}`)} tone="green">
                                <Eye size={17} />
                              </IconBtn>
                              <IconBtn label={`Edit ${s.id}`} onClick={() => openWizard(s)}>
                                <Pencil size={16} />
                              </IconBtn>
                              <IconBtn label={`Delete ${s.id}`} onClick={() => setDel(s)} tone="red">
                                <Trash2 size={16} />
                              </IconBtn>
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No shipments match" body="Clear the search, bay or filters — or create a new shipment." />
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-[0.84rem]">
              <p className="min-w-0 flex-1 text-ink-2">
                Showing <b className="text-ink">{rows.length ? `${(page - 1) * PAGE + 1} - ${Math.min(page * PAGE, rows.length)}` : 0}</b> of {rows.length} queued inbound manifests <span className="mx-1">•</span>
                <span className="font-medium text-brand">Weighbridge scale tare synchronized at {d.scaleSync}</span>
              </p>
              <nav aria-label="Pages" className="flex items-center gap-2">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} aria-label="Previous page" className="grid size-9 place-items-center rounded-lg bg-surface-2 text-ink-2 disabled:opacity-40">
                  <ChevronLeft size={16} />
                </button>
                {Array.from({length: pages}, (_, i) => i + 1).map(n => (
                  <button key={n} onClick={() => setPage(n)} aria-current={page === n ? 'page' : undefined} className={cn('grid size-9 place-items-center rounded-lg font-semibold', page === n ? 'brand-gradient text-white' : 'bg-orange-soft text-brand')}>
                    {n}
                  </button>
                ))}
                <button disabled={page === pages} onClick={() => setPage(p => p + 1)} aria-label="Next page" className="grid size-9 place-items-center rounded-lg bg-surface-2 text-ink-2 disabled:opacity-40">
                  <ChevronRight size={16} />
                </button>
              </nav>
            </div>
          </section>
        </div>
      )}

      {opts.data && d && wizard.open ? (
        <ShipmentWizard
          key={wizard.key}
          open
          options={opts.data}
          initial={wizard.edit}
          next={d.next}
          onClose={() => setWizard(w => ({...w, open: false}))}
          onSaved={(s, created) => {
            setWizard(w => ({...w, open: false}));
            res.retry();
            if (created) {
              toast.success('Shipment created', `${s.id} · ${s.vehicle}`);
              setGateIn(s);
            } else toast.success('Shipment updated', s.id);
          }}
        />
      ) : null}
      <ShipmentDrawer
        s={view}
        busy={busy}
        onClose={() => setView(null)}
        onEdit={() => {
          const s = view;
          setView(null);
          if (s) openWizard(s);
        }}
        onGateIn={async () => {
          if (!view) return;
          if (view.status !== 'Expected') return setGateIn(view);
          // Expected → vehicle at the gate: mark it Arrived, then confirm.
          setBusy(true);
          try {
            setGateIn(await warehouseRepository.gate.setStatus(view.id, 'Arrived'));
            res.retry();
          } catch (e) {
            toast.error('Gate-in failed', (e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
        onWeigh={() => view && toScale(view)}
        onPreview={doc => view && setFlow({step: 'preview', s: view, doc: {name: doc.name, size: doc.sizeKb >= 1024 ? `${(doc.sizeKb / 1024).toFixed(1)} MB` : `${doc.sizeKb} KB`}})}
        onVerify={() => view && startFlow('approve', view)}
        onBlock={() => view && startFlow('block', view)}
      />
      <FieldModal
        open={filters && !!d}
        title="Gate filters"
        sub="Filter arrivals, weighments and blocked vehicles."
        primary="Apply filters"
        onClose={() => setFilters(false)}
        onPrimary={() => {
          if (draft.wh !== scope) setWarehouse(draft.wh);
          setTab(draft.status);
          setDateF(draft.date);
          setBay(draft.bay);
          setFilters(false);
        }}>
        <FlowField label="Warehouse">
          <select value={draft.wh} onChange={e => setDraft(x => ({...x, wh: e.target.value}))} aria-label="Warehouse" className={fieldCls}>
            <option value="all">All warehouses</option>
            {MOCK_WAREHOUSES.map(w => (
              <option key={w.id} value={w.id}>
                {w.short}
              </option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Status">
          <select value={draft.status} onChange={e => setDraft(x => ({...x, status: e.target.value as 'all' | GateStatus}))} aria-label="Status" className={fieldCls}>
            <option value="all">Expected / Arrived / In progress / Blocked</option>
            {TABS.slice(1).map(t => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Date range">
          <select value={draft.date} onChange={e => setDraft(x => ({...x, date: e.target.value}))} aria-label="Date range" className={fieldCls}>
            <option value="all">All scheduled dates</option>
            {dates.map(x => (
              <option key={x} value={x}>
                {new Date(`${x}T00:00`).toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'})}
              </option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Bay">
          <select value={draft.bay} onChange={e => setDraft(x => ({...x, bay: e.target.value}))} aria-label="Bay" className={fieldCls}>
            <option value="all">All inbound bays</option>
            {(d?.bays ?? []).map(b => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </FlowField>
      </FieldModal>
      <GateFlow step={flow.step} onStep={step => setFlow(f => ({...f, step}))} shipment={flow.s} doc={flow.doc} onChanged={res.retry} />
      <GateInModal shipment={gateIn} busy={busy} onClose={() => setGateIn(null)} onToScale={() => gateIn && doGateIn(gateIn, true)} />
      <ConfirmDialog
        open={!!del}
        busy={busy}
        title={`Delete ${del?.id ?? ''}?`}
        body={`${del?.vehicle ?? ''} · ${del?.recipient ?? ''} will be removed from the gate queue.`}
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (!del) return;
          setBusy(true);
          await warehouseRepository.gate.deleteShipment(del.id);
          setBusy(false);
          toast.success('Shipment deleted', del.id);
          setDel(null);
          res.retry();
        }}
      />
    </div>
  );
}
