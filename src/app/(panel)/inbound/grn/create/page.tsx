'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState, type ReactNode} from 'react';
import {Check, ChevronLeft, ChevronRight, ClipboardList, Package, Search, Send, Truck, UserSquare2} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FormModal} from '@/components/inbound/GateKit';
import {Box, Chip, GridTable, PageCard, StagePills, ghostBtn, grnCrumbs, outlineBtn, primaryBtn} from '@/components/inbound/RecvKit';
import {ApiErrorState, EmptyState, PageSkeleton} from '@/components/ui/ApiStates';
import {cn, fmt} from '@/lib/hooks';
import {GRN_LABEL, GRN_TONE, dateOnly, dateTime, receivingGrnRepository as repo, showBackendError, type GrnStatus} from '@/repositories/receiving-grn.repository';
import {toast, useScope} from '@/store';
import {useCan} from '@/store/shell';

const PICK: GrnStatus[] = ['READY', 'BLOCKED'];
const LIMIT = 8;

function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
const Ro = ({k, v, accent}: {k: string; v: ReactNode; accent?: boolean}) => (
  <div className="flex items-start justify-between gap-3 py-1 text-[0.84rem]">
    <span className="shrink-0 text-ink-2">{k}</span>
    <b className={cn('min-w-0 text-right break-words', accent && 'text-[#c2410c] dark:text-orange')}>{v}</b>
  </div>
);
const cardTitle = (icon: ReactNode, text: string) => (
  <span className="flex min-w-0 items-center gap-2 text-[1rem]">
    {icon} <span className="truncate">{text}</span>
  </span>
);

/** Picker over real receivings waiting for their GRN (GET /v1/wms/receiving?grnStatus=READY|BLOCKED). */
function ReceivingPicker({selected, onPick}: {selected: string; onPick: (id: string) => void}) {
  const wh = useScope(s => s.warehouse);
  const warehouseId = wh && wh !== 'all' ? wh : undefined;
  const [status, setStatus] = useState<GrnStatus>('READY');
  const [q, setQ] = useState('');
  const query = useDebounced(q);
  const [page, setPage] = useState(1);
  const list = useLoad(signal => repo.list({warehouseId, grnStatus: status, q: query, page, limit: LIMIT}, {signal}), [warehouseId, status, query, page]);
  const rows = list.data?.items ?? [];
  const total = typeof list.data?.meta.total === 'number' ? list.data.meta.total : rows.length;
  const pages = Math.max(1, Math.ceil(total / LIMIT));
  return (
    <Box title={cardTitle(<ClipboardList size={16} className="shrink-0 text-[#c2410c]" />, 'Select Receiving')}>
      <div className="flex gap-1.5">
        {PICK.map(s => (
          <button key={s} onClick={() => (setStatus(s), setPage(1))} aria-pressed={status === s} className={cn('h-8 min-w-0 flex-1 truncate rounded-sm px-2 text-[0.8rem] font-semibold', status === s ? 'bg-[#c2410c] text-white' : 'border border-line text-ink-2 hover:text-ink')}>
            {GRN_LABEL[s]}
          </button>
        ))}
      </div>
      <label className="mt-2 flex h-9 items-center gap-2 rounded-sm border border-line px-2.5">
        <Search size={14} className="shrink-0 text-ink-2" />
        <input value={q} onChange={e => (setQ(e.target.value), setPage(1))} placeholder="RCV, PO, vehicle or vendor" aria-label="Search receivings" className="min-w-0 flex-1 bg-transparent text-[0.84rem] outline-none placeholder:text-ink-3" />
      </label>
      {list.status === 'error' && !list.data ? (
        <ApiErrorState error={list.error} onRetry={list.retry} className="mt-2 border-0 py-6 shadow-none" />
      ) : !list.data ? (
        <div className="mt-2 h-40 animate-pulse rounded-xl bg-muted" />
      ) : rows.length ? (
        <ul className={cn('thin-scroll mt-2 max-h-[260px] space-y-1.5 overflow-y-auto pr-0.5', list.status === 'loading' && 'opacity-60')}>
          {rows.map(r => (
            <li key={r.id}>
              <button onClick={() => onPick(r.id)} aria-pressed={selected === r.id} className={cn('w-full min-w-0 rounded-lg border px-3 py-2 text-left transition', selected === r.id ? 'border-[#fdba8c] bg-[#fffaf6] dark:bg-orange-soft/20' : 'border-line hover:border-line-strong')}>
                <span className="flex items-center gap-2">
                  <b className="min-w-0 flex-1 truncate text-[0.86rem]">{r.rcvNo}</b>
                  <span className="shrink-0 text-[0.74rem] text-ink-2">{r.lineCount} lines</span>
                </span>
                <span className="block truncate text-[0.76rem] text-ink-2" title={`${r.vendor?.name ?? '—'} · ${r.poNo ?? '—'}`}>
                  {r.vendor?.name ?? '—'} · {r.poNo ?? 'No PO'}
                  {r.vehicleRegNo ? ` · ${r.vehicleRegNo}` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={`No receivings ${status === 'READY' ? 'ready for GRN' : 'blocked'}`} body="Receivings show here after inspection." />
      )}
      {pages > 1 ? (
        <div className="mt-2 flex items-center justify-between text-[0.8rem] text-ink-2">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} aria-label="Previous page" className="grid size-8 place-items-center rounded-md border border-line disabled:opacity-40">
            <ChevronLeft size={14} />
          </button>
          <span>
            Page {page} of {pages}
          </span>
          <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page >= pages} aria-label="Next page" className="grid size-8 place-items-center rounded-md border border-line disabled:opacity-40">
            <ChevronRight size={14} />
          </button>
        </div>
      ) : null}
    </Box>
  );
}

/** Figma "Create GRN (Goods Received Note)": starts from a real inspected receiving (?id= or ?rcv=). */
function CreateGrn() {
  const router = useRouter();
  const params = useSearchParams();
  const can = useCan();
  const w = useWrite();
  const [id, setId] = useState(params.get('id') ?? params.get('rcv') ?? '');
  const [submitOpen, setSubmitOpen] = useState(false);
  const det = useLoad(signal => (id ? repo.detail(id, {signal}) : Promise.resolve(null)), [id]);
  const ver = useLoad(signal => (id ? repo.verification(id, {signal}) : Promise.resolve(null)), [id]);
  const d = det.data;
  const v = ver.data;

  const pick = (next: string) => {
    setId(next);
    router.replace(`/inbound/grn/create?id=${encodeURIComponent(next)}`, {scroll: false});
  };
  const reload = () => (det.retry(), ver.retry());
  const expected = v ? v.lines.reduce((t, l) => t + l.expected, 0) : 0;
  const accepted = v ? v.lines.reduce((t, l) => t + l.accepted, 0) : 0;
  const received = v ? v.lines.reduce((t, l) => t + l.received, 0) : 0;
  const variance = received - expected;
  const blind = d ? d.lines.some(l => l.expectedQty === null) : false;
  const ready = !!d && d.grn.status === 'READY' && !!v?.canGenerateGrn;
  const allowed = can('receiving.grn');

  const generate = async () => {
    if (!d) return;
    const r = await w.run(key => repo.generateGrn(d.id, key), {onError: showBackendError('GRN not posted'), reload});
    if (r) {
      toast.success('GRN generated', r.grns.map(g => g.grnNo).join(', ') || d.rcvNo);
      router.push(`/inbound/grn/${d.id}`);
    }
  };

  const empty = <EmptyState title="Pick a receiving" body="Choose an inspected receiving on the left to load its details." />;
  const loading = id && det.status === 'loading' && !d;

  return (
    <div className="rise space-y-4">
      <PageCard crumbs={grnCrumbs('Create GRN').map((c, i) => (i === 1 ? {...c, href: '/inbound/consignments'} : c))} title="Create GRN (Goods Received Note)" subtitle="Record accepted stock against a verified, inspected receiving.">
        <StagePills className="mt-3" labels={['ASN', 'Gate Entry', 'Receiving & QC', '4 · GRN', '5 · QR', '6 · Put-away']} current={3} />
      </PageCard>

      <div className="grid gap-4 lg:grid-cols-3">
        <ReceivingPicker selected={id} onPick={pick} />
        <Box title={cardTitle(<Package size={16} className="shrink-0 text-[#c2410c]" />, 'Supplier & Order Details')}>
          {det.status === 'error' && !d ? (
            <ApiErrorState error={det.error} onRetry={det.retry} className="border-0 py-6 shadow-none" />
          ) : loading ? (
            <div className="h-40 animate-pulse rounded-xl bg-muted" />
          ) : d ? (
            <div className="space-y-1">
              <Ro k="Supplier" v={d.vendor?.name ?? '—'} />
              <Ro k="Purchase Order (PO)" v={d.poNo ?? '—'} />
              <Ro k="Challan No." v={d.challan.no ?? '—'} accent />
              <Ro k="Challan Date" v={dateOnly(d.challan.date)} />
              <Ro k="Mode" v={d.mode === 'BLIND' ? 'Blind count' : 'Standard'} />
              <Ro k="GRN Status" v={d.grn.status ? <Chip tone={GRN_TONE[d.grn.status]}>{GRN_LABEL[d.grn.status]}</Chip> : d.statusLabel} />
            </div>
          ) : (
            empty
          )}
        </Box>
        <Box title={cardTitle(<Truck size={16} className="shrink-0 text-[#c2410c]" />, 'Consignment & Vehicle')}>
          {loading ? (
            <div className="h-40 animate-pulse rounded-xl bg-muted" />
          ) : d ? (
            <div className="space-y-1">
              <Ro k="Receiving Ref." v={d.rcvNo} accent />
              <Ro k="Gate Entry No." v={d.gateEntry?.entryNo ?? '—'} />
              <Ro k="Vehicle No." v={d.gateEntry?.vehicleRegNo ?? '—'} />
              <Ro
                k="Driver"
                v={
                  d.driver ? (
                    <span className="inline-flex items-center gap-1">
                      <UserSquare2 size={13} className="shrink-0" /> {d.driver.name ?? '—'}
                      {d.driver.phoneMasked ? ` · ${d.driver.phoneMasked}` : ''}
                    </span>
                  ) : (
                    '—'
                  )
                }
              />
              <Ro k="Dock No." v={d.dock.code ?? d.staging.dockCode ?? '—'} />
              <Ro k="Received On" v={dateTime(d.confirmedAt ?? d.createdAt)} />
            </div>
          ) : (
            empty
          )}
        </Box>
      </div>

      <Box title="Received Items" right={v ? <span className="text-[0.8rem] font-semibold text-ink-2">{v.lines.length} lines · from the count and inspection</span> : null}>
        {!id ? (
          empty
        ) : ver.status === 'error' && !v ? (
          <ApiErrorState error={ver.error} onRetry={ver.retry} className="border-0 py-6 shadow-none" />
        ) : !v ? (
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
        ) : (
          <GridTable head={['SKU Code', 'Product / Item', 'Expected Qty', 'Received Qty', 'Accepted Qty', 'Rejected', 'Short', 'Batch No.', 'Ownership']} min={860}>
            {v.lines.map(l => (
              <tr key={l.lineNo}>
                <td className="px-3 py-2 font-bold whitespace-nowrap">{l.sku ?? '—'}</td>
                <td className="max-w-[220px] px-3 py-2">
                  <span className="block truncate" title={l.name ?? undefined}>
                    {l.name ?? '—'}
                  </span>
                </td>
                <td className="px-3 py-2">{blind ? '—' : fmt(l.expected)}</td>
                <td className="px-3 py-2">{fmt(l.received)}</td>
                <td className="px-3 py-2 font-semibold text-[#0f6b4f] dark:text-green">{fmt(l.accepted)}</td>
                <td className={cn('px-3 py-2', l.rejected > 0 && 'font-semibold text-[#b42318]')}>{fmt(l.rejected)}</td>
                <td className={cn('px-3 py-2', l.short > 0 && 'font-semibold text-[#b45309]')}>{fmt(l.short)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{l.batchNo ?? '—'}</td>
                <td className="px-3 py-2">{l.ownership ?? '—'}</td>
              </tr>
            ))}
            {!v.lines.length ? (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-ink-2">
                  No lines on this receiving.
                </td>
              </tr>
            ) : null}
          </GridTable>
        )}
      </Box>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.05fr]">
        <Box title="GRN Summary">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              ['Expected Qty', v && !blind ? `${fmt(expected)} Units` : '—', ''],
              ['Accepted Qty', v ? `${fmt(accepted)} Units` : '—', ''],
              ['Variance', v && !blind ? `${variance > 0 ? '+' : ''}${fmt(variance)} Units` : '—', 'v'],
            ].map(([k, val, t]) => (
              <div key={k} className={cn('min-w-0 rounded-xl border border-line p-3', t && v && !blind && (variance === 0 ? 'bg-[#f2fbf7] dark:bg-green-soft/30' : 'bg-[#fffaf0] dark:bg-amber-soft/30'))}>
                <p className="truncate text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{k}</p>
                <p className="text-[1.15rem] font-semibold break-words">{val}</p>
              </div>
            ))}
          </div>
        </Box>
        <Box title="GRN Prerequisites" right={v ? v.canGenerateGrn ? <Chip tone="green" check>Clear</Chip> : <Chip tone="amber">Not ready</Chip> : null}>
          {v ? (
            <ul className="space-y-2">
              {v.prerequisites.map(p => (
                <li key={p.key} className="flex min-w-0 items-start gap-2.5 rounded-xl border border-line px-3 py-2 text-[0.84rem]">
                  <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[0.66rem] text-white', p.done ? 'bg-[#0f8a5f]' : 'bg-[#d97706]')}>{p.done ? '✓' : '!'}</span>
                  <span className="min-w-0 flex-1">
                    <b className="block">{p.label}</b>
                    <span className="block break-words text-ink-2">
                      {p.detail}
                      {p.ref ? ` · ${p.ref}` : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[0.84rem] text-ink-2">Inspection, documents and variance approval are checked by the server before the GRN.</p>
          )}
        </Box>
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={() => router.push('/inbound/grn')} className={ghostBtn}>
          Cancel
        </button>
        <span className="flex-1" />
        {allowed ? (
          <>
            <button onClick={() => setSubmitOpen(true)} disabled={!ready || w.busy} className={cn(outlineBtn, 'disabled:cursor-not-allowed disabled:opacity-50')}>
              <Send size={14} /> Submit for Approval
            </button>
            <button onClick={generate} disabled={!ready || w.busy} title={!ready && d ? 'Clear the prerequisites first' : undefined} className={primaryBtn}>
              <Check size={15} /> {w.busy ? 'Posting…' : 'Generate GRN'}
            </button>
          </>
        ) : d ? (
          <p className="text-[0.84rem] text-ink-2">Your role cannot post GRNs (needs receiving.grn).</p>
        ) : null}
      </div>

      <FormModal
        open={submitOpen && !!d}
        onClose={() => setSubmitOpen(false)}
        title="Submit GRN for approval"
        desc={`${d?.rcvNo ?? ''} goes to an approver; the GRN is generated when it is approved. The note is added to the comments.`}
        primary="Submit"
        fields={[{label: 'Note (optional)', value: '', edit: true}]}
        onPrimary={async values => {
          if (!d) return;
          const note = (values[0] ?? '').trim();
          const r = await w.run(key => repo.submitGrn(d.id, note || null, key), {success: 'Submitted for approval', onError: showBackendError('Could not submit'), reload});
          if (r) {
            setSubmitOpen(false);
            router.push(`/inbound/grn/${d.id}`);
          }
        }}
      />
    </div>
  );
}

export default function CreateGrnPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CreateGrn />
    </Suspense>
  );
}
