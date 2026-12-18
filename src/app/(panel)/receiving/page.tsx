'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import Link from 'next/link';
import {ArrowRight, CalendarDays, Download, Eye, Plus, Radio, Search, SlidersHorizontal, Trash2, Truck} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useKeyset} from '@/api/useKeyset';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FormModal} from '@/components/inbound/GateKit';
import {IconBtn} from '@/components/gate/GateParts';
import {ReceivingWizard} from '@/components/receiving/ReceivingWizard';
import {NextSteps, ReceiptConfirmed, RecvEmpty, RecvStatusChip, RecvTabs, type RecvTab} from '@/components/receiving/RecvParts';
import {ApiErrorState, EmptyState, PageSkeleton, Pager} from '@/components/ui/ApiStates';
import {PageHead} from '@/components/ui/PageHead';
import {cn, fmt} from '@/lib/hooks';
import {istDay, isEditable, receivingCore, type ConfirmResult, type ReceivingRow, type TopVendor} from '@/repositories/receiving-core.repository';
import {scopeQuery, toast, useScope} from '@/store';
import {useCan} from '@/store/shell';

const LIMIT = 20;
const NO_VENDOR = 'No vendor (unplanned delivery)';
const STEPS = ['Challan', 'Count', 'CN', 'Inspection', 'GRN'] as const;

/** Where a row goes next, by status. */
function nextOf(r: ReceivingRow): {label: string; href: string} | null {
  if (r.status === 'RECEIVED') return {label: 'Inspect', href: `/receiving/inspection?id=${r.id}`};
  if (r.status === 'INSPECTED') return {label: 'Verify GRN', href: `/receiving/verify/${r.id}`};
  return null;
}

function ReceivingView() {
  const router = useRouter();
  const params = useSearchParams();
  const can = useCan();
  const warehouse = useScope(s => s.warehouse);
  const [tab, setTab] = useState<RecvTab>(((p: string | null) => (p === 'received' || p === 'variances' ? p : 'pending'))(params.get('tab')));
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [filters, setFilters] = useState(false);
  const [from, setFrom] = useState(istDay(29));
  const [to, setTo] = useState(istDay(0));
  const [page, setPage] = useState(1);
  const [start, setStart] = useState<ReceivingRow | null>(null);
  const [done, setDone] = useState<{result: ConfirmResult; vendor: string | null} | null>(null);
  const [del, setDel] = useState<ReceivingRow | null>(null);
  const [create, setCreate] = useState(false);
  const [exporting, setExporting] = useState(false);
  const w = useWrite();

  // Search goes to the server (q ≥ 2 chars), debounced.
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim().length >= 2 ? search.trim() : ''), 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [tab, q, vendorId, from, to, warehouse]);

  const changeTab = (t: RecvTab) => {
    setTab(t);
    router.replace(`/receiving?tab=${t}`, {scroll: false});
  };

  const base = {...scopeQuery(), q: q || undefined, vendorId: vendorId || undefined};
  const range = tab === 'received' ? {from, to} : {};
  const counts = useLoad(signal => receivingCore.counts(scopeQuery().warehouseId, {signal}), [warehouse]);
  const paged = useLoad(signal => (tab === 'variances' ? Promise.resolve(null) : receivingCore.list({...base, ...range, tab}, {page, limit: LIMIT}, {signal})), [tab, q, vendorId, from, to, page, warehouse]);
  const vars = useKeyset((cursor, signal) => (tab === 'variances' ? receivingCore.list({...scopeQuery(), tab: 'variances'}, {cursor, limit: LIMIT}, {signal}) : Promise.resolve({items: [], meta: {}})), [tab, warehouse]);
  const vendors = useLoad(signal => receivingCore.topVendors({...scopeQuery(), from: istDay(89), to: istDay(0), limit: 20}, {signal}), [warehouse]);

  const reload = () => {
    counts.retry();
    paged.retry();
    vars.reload();
  };

  const rows: ReceivingRow[] = tab === 'variances' ? vars.items : (paged.data?.items ?? []);
  const loading = tab === 'variances' ? vars.status === 'loading' && !vars.items.length : paged.status === 'loading' && !paged.data;
  const error = tab === 'variances' ? (vars.status === 'error' ? vars.error : null) : paged.status === 'error' ? paged.error : null;
  const c = counts.data;
  const tabCounts = {pending: c?.pending ?? null, received: tab === 'received' && typeof paged.data?.meta.total === 'number' ? paged.data.meta.total : null, variances: c?.variances ?? null};
  const vendorList: TopVendor[] = (vendors.data ?? []).filter(v => v.vendor.id);
  const vendorOptions = vendorList.map((x, i) => `${x.vendor.name ?? 'Unnamed vendor'} (#${i + 1})`);
  const filterCount = (vendorId ? 1 : 0) + (tab === 'received' && (from !== istDay(29) || to !== istDay(0)) ? 1 : 0);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const f = tab === 'received' ? {from, to} : {from: istDay(91), to: istDay(0)};
      saveFile(await receivingCore.exportCsv({tab, ...scopeQuery(), ...f}), `farmx-receiving-${tab}.csv`);
      toast.success('Export ready');
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  const showEmptyPending = tab === 'pending' && !loading && !error && !rows.length && !q && !vendorId;

  return (
    <div className="space-y-5">
      <PageHead title="Receiving Queue" subtitle="Every consignment is counted, checked and timestamped before it is stocked.">
        <RecvTabs tab={tab} counts={tabCounts} onChange={changeTab} />
      </PageHead>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card">
        <label className="flex h-11 min-w-0 flex-[1_1_240px] items-center gap-3 rounded-xl bg-blue-soft/70 px-4 sm:max-w-md">
          <Search size={18} className="shrink-0 text-ink-2" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search RCV, CN, GRN, PO, vehicle or vendor..." aria-label="Search receiving" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none placeholder:text-ink-3" />
        </label>
        <span className="hidden flex-1 sm:block" />
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button onClick={() => setFilters(f => !f)} aria-expanded={filters} disabled={tab === 'variances'} className={cn('inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft/70 px-4 text-[0.88rem] font-semibold disabled:opacity-50', filterCount > 0 && 'text-brand')}>
              <SlidersHorizontal size={16} /> Filters {filterCount ? `(${filterCount})` : ''}
            </button>
            {filters && tab !== 'variances' ? (
              <div className="pop-in absolute right-0 z-20 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-3 shadow-pop">
                <p className="px-1 pb-2 text-[0.74rem] font-semibold tracking-wider text-ink-3 uppercase">Vendor</p>
                <select value={vendorId} onChange={e => setVendorId(e.target.value)} aria-label="Vendor" className="h-10 w-full min-w-0 rounded-lg border border-line bg-surface-2 px-2 text-[0.86rem]">
                  <option value="">All vendors</option>
                  {vendorList.map(v => (
                    <option key={v.vendor.id ?? ''} value={v.vendor.id ?? ''}>
                      {v.vendor.name ?? 'Unnamed vendor'} ({v.receivings})
                    </option>
                  ))}
                </select>
                {tab === 'received' ? (
                  <>
                    <p className="mt-3 px-1 pb-2 text-[0.74rem] font-semibold tracking-wider text-ink-3 uppercase">GRN date (max 92 days)</p>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="date" value={from} max={to} onChange={e => e.target.value && setFrom(e.target.value)} aria-label="From" className="h-10 min-w-0 rounded-lg border border-line bg-surface-2 px-2 text-[0.82rem]" />
                      <input type="date" value={to} min={from} max={istDay(0)} onChange={e => e.target.value && setTo(e.target.value)} aria-label="To" className="h-10 min-w-0 rounded-lg border border-line bg-surface-2 px-2 text-[0.82rem]" />
                    </div>
                  </>
                ) : null}
                <div className="mt-3 flex justify-between border-t border-line px-1 pt-2">
                  <button onClick={() => (setVendorId(''), setFrom(istDay(29)), setTo(istDay(0)))} className="text-[0.84rem] text-ink-2">
                    Clear
                  </button>
                  <button onClick={() => setFilters(false)} className="text-[0.84rem] font-semibold text-brand">
                    Done
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          <button onClick={exportCsv} disabled={exporting} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft/70 px-4 text-[0.88rem] font-semibold disabled:opacity-60">
            <Download size={16} /> {exporting ? 'Exporting…' : 'Export'}
          </button>
          <Link href="/receiving/live" className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-soft px-4 text-[0.88rem] font-semibold text-[#b4430d] dark:text-orange">
            <Radio size={16} /> Live board
          </Link>
          {can('inventory.receive') ? (
            <button onClick={() => (scopeQuery().warehouseId ? setCreate(true) : toast.error('Select a warehouse', 'A manual receiving belongs to one warehouse.'))} className="brand-gradient inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[0.88rem] font-semibold text-white">
              <Plus size={16} /> New receiving
            </button>
          ) : null}
        </div>
      </div>

      {error && !rows.length ? (
        <ApiErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <PageSkeleton />
      ) : showEmptyPending ? (
        <RecvEmpty received={c?.received ?? null} onGate={() => router.push('/gate')} onHistory={() => changeTab('received')} />
      ) : (
        <section className="rise min-w-0 overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          {tab === 'received' ? (
            <p className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 text-[0.82rem] text-ink-2">
              <CalendarDays size={14} /> GRN posted {from} → {to}
              {c ? <span className="ml-auto font-medium">Today: {fmt(c.received)}</span> : null}
            </p>
          ) : null}
          {rows.length ? (
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-[0.9rem]">
                <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                  <tr>
                    <th className="px-4 py-4">Receiving</th>
                    <th className="px-4 py-4">Vendor</th>
                    <th className="px-4 py-4">PO Number</th>
                    <th className="px-4 py-4 text-center">Expected Qty</th>
                    <th className="px-4 py-4 text-center">Received Qty</th>
                    <th className="px-4 py-4 text-center">Damaged Qty</th>
                    <th className="px-4 py-4 text-center">Status</th>
                    <th className="px-4 py-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map(r => {
                    const counted = r.status !== 'QUEUED' && r.status !== 'CHALLAN';
                    const next = nextOf(r);
                    return (
                      <tr key={r.id} className="transition hover:bg-surface-2">
                        <td className="px-4 py-4">
                          <Link href={`/receiving/${r.id}`} className="flex min-w-0 items-center gap-2 font-bold hover:text-brand">
                            <Truck size={17} className="shrink-0 text-ink-2" /> <span className="truncate">{r.rcvNo}</span>
                          </Link>
                          <span className="mt-0.5 block truncate text-[0.78rem] text-ink-3" title={r.vehicleRegNo ?? undefined}>
                            {r.vehicleRegNo ?? (r.gateEntryNo ? r.gateEntryNo : 'Manual')}
                            {r.mode === 'BLIND' ? ' · Blind' : ''}
                          </span>
                        </td>
                        <td className="max-w-[230px] px-4 py-4">
                          <span className="block truncate font-semibold" title={r.vendor?.name ?? undefined}>
                            {r.vendor?.name ?? '—'}
                          </span>
                          <span className="text-[0.82rem] text-ink-2">
                            {r.lineCount} line{r.lineCount === 1 ? '' : 's'}
                            {r.grnNo ? ` · ${r.grnNo}` : ''}
                          </span>
                        </td>
                        <td className="px-4 py-4">{r.poNo ? <span className="rounded-md bg-blue-soft px-2 py-1 font-mono text-[0.84rem] font-semibold break-all">{r.poNo}</span> : '—'}</td>
                        <td className="px-4 py-4 text-center font-semibold">{fmt(r.expectedUnits)}</td>
                        <td className="px-4 py-4 text-center">{counted ? <b className={cn(r.countedUnits !== r.expectedUnits && 'text-amber')}>{fmt(r.countedUnits)}</b> : '—'}</td>
                        <td className="px-4 py-4 text-center">{counted ? <span className={cn(r.damagedUnits > 0 && 'font-semibold text-red')}>{fmt(r.damagedUnits)}</span> : '—'}</td>
                        <td className="max-w-[220px] px-4 py-4 text-center">
                          <span className="inline-flex max-w-full flex-col items-center gap-1">
                            <RecvStatusChip status={r.status} label={r.statusLabel} />
                            {r.varianceCount > 0 ? <span className="text-[0.74rem] font-semibold text-red">{r.varianceCount} open variance{r.varianceCount === 1 ? '' : 's'}</span> : null}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="flex items-center justify-center gap-2">
                            {isEditable(r.status) && can('inventory.receive') ? (
                              <button onClick={() => setStart(r)} className="brand-gradient inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[0.88rem] font-semibold whitespace-nowrap text-white shadow-[0_8px_18px_-10px_var(--brand)] hover:brightness-105">
                                {r.status === 'QUEUED' ? 'Start' : 'Continue'} <ArrowRight size={15} />
                              </button>
                            ) : next ? (
                              <Link href={next.href} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-orange-soft px-3.5 text-[0.86rem] font-semibold whitespace-nowrap text-[#b4430d] dark:text-orange">
                                {next.label} <ArrowRight size={14} />
                              </Link>
                            ) : null}
                            <IconBtn label={`View ${r.rcvNo}`} onClick={() => router.push(`/receiving/${r.id}`)} tone="green">
                              <Eye size={17} />
                            </IconBtn>
                            {isEditable(r.status) && can('inventory.receive') ? (
                              <IconBtn label={`Cancel ${r.rcvNo}`} onClick={() => setDel(r)} tone="red">
                                <Trash2 size={16} />
                              </IconBtn>
                            ) : null}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="Nothing matches" body={tab === 'variances' ? 'No receiving has an open variance.' : 'Clear the search or filters.'} />
          )}
          <div className="px-4">
            {tab === 'variances' ? (
              <Pager meta={vars.data?.meta} page={1} limit={LIMIT} onLoadMore={vars.loadMore} loading={vars.status === 'loading'} />
            ) : (
              <Pager meta={paged.data?.meta} page={page} limit={LIMIT} onPage={setPage} loading={paged.status === 'loading'} rowsShown={rows.length} />
            )}
          </div>
        </section>
      )}

      <NextSteps steps={STEPS} active={start ? 1 : 0} />
      {c ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {(
            [
              ['Pending', c.pending],
              ['Awaiting GRN', c.grnPending],
              ['GRN blocked', c.grn.blocked],
              ['Open variances', c.variances],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-card">
              <p className="truncate text-[0.78rem] font-semibold text-ink-2">{k}</p>
              <p className="text-[1.4rem] font-bold">{fmt(v)}</p>
            </div>
          ))}
        </div>
      ) : null}

      {start ? (
        <ReceivingWizard
          receivingId={start.id}
          onClose={() => setStart(null)}
          onDone={result => {
            setDone({result, vendor: start.vendor?.name ?? null});
            setStart(null);
            reload();
          }}
        />
      ) : null}
      <ReceiptConfirmed result={done?.result ?? null} vendor={done?.vendor} onClose={() => setDone(null)} onView={() => done && router.push(`/receiving/${done.result.receivingId}`)} onLabels={() => done && router.push(`/receiving/inspection?id=${done.result.receivingId}`)} />
      <FormModal
        open={!!del}
        onClose={() => setDel(null)}
        title={`Cancel ${del?.rcvNo ?? ''}?`}
        desc="The receiving is cancelled (never deleted) and its open variances are closed. Give a reason."
        primary={w.busy ? 'Cancelling…' : 'Cancel receiving'}
        cancel="Keep"
        fields={[{label: 'Reason (min 5 characters)', value: '', edit: true, required: true}]}
        onPrimary={async v => {
          if (!del) return;
          const reason = v[0]!.trim();
          if (reason.length < 5) return toast.error('Reason too short', 'Write at least 5 characters.');
          const ok = await w.run(key => receivingCore.void(del.id, reason, key), {success: `${del.rcvNo} cancelled`, reload});
          if (ok) {
            setDel(null);
            reload();
          }
        }}
      />
      <FormModal
        open={create}
        onClose={() => setCreate(false)}
        title="New receiving"
        desc="Start a receiving for a delivery that did not come through the gate. Gate handovers create their receiving automatically."
        primary={w.busy ? 'Creating…' : 'Create receiving'}
        fields={[
          {label: 'Vendor', value: NO_VENDOR, edit: [NO_VENDOR, ...vendorOptions]},
          {label: 'Count mode', value: 'STANDARD', edit: ['STANDARD', 'BLIND']},
        ]}
        onPrimary={async v => {
          const warehouseId = scopeQuery().warehouseId;
          if (!warehouseId) return toast.error('Select a warehouse');
          const at = vendorOptions.indexOf(v[0] ?? '');
          const vendorId = at >= 0 ? (vendorList[at]?.vendor.id ?? null) : null;
          const r = await w.run(key => receivingCore.start({warehouseId, vendorId, mode: v[1] === 'BLIND' ? 'BLIND' : 'STANDARD'}, key), {success: 'Receiving created'});
          if (r) {
            setCreate(false);
            router.push(`/receiving/workspace?id=${r.id}`);
          }
        }}
      />
    </div>
  );
}

export default function ReceivingPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReceivingView />
    </Suspense>
  );
}

