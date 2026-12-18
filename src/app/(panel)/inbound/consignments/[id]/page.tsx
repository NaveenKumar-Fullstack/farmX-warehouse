'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {Check, Download, FileText, Printer} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {FlowCrumbs} from '@/components/inbound/GateKit';
import {Box, Chip, GridTable, LineTabs, Thumb} from '@/components/inbound/RecvKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ApiErrorState, EmptyState, PageSkeleton} from '@/components/ui/ApiStates';
import {cn, fmt} from '@/lib/hooks';
import {CHECK_LABEL, GRN_LABEL, GRN_TONE, QC_LABEL, QC_TONE, dateOnly, dateTime, receivingGrnRepository as repo, type ReceivingDetail} from '@/repositories/receiving-grn.repository';
import {toast} from '@/store';

type Tab = 'overview' | 'items' | 'qc' | 'grn' | 'docs' | 'log';
const TABS: {id: Tab; label: string}[] = [
  {id: 'overview', label: 'Consignment Overview'},
  {id: 'items', label: 'Received Items'},
  {id: 'qc', label: 'QC Details'},
  {id: 'grn', label: 'GRN Details'},
  {id: 'docs', label: 'Documents'},
  {id: 'log', label: 'Activity Log'},
];
const STEP_LABEL: Record<string, string> = {CHALLAN: 'Challan', COUNT: 'Count', CN: 'CN', INSPECTION: 'Inspection', GRN: 'GRN'};
const btn = 'inline-flex h-9 items-center gap-1.5 rounded-sm border border-line bg-surface px-3.5 text-[0.84rem] font-semibold hover:border-line-strong hover:text-brand disabled:opacity-50';

function Row({k, v, strong}: {k: string; v: ReactNode; strong?: boolean}) {
  return (
    <div className="flex justify-between gap-3 text-[0.86rem]">
      <dt className="shrink-0 text-ink-2">{k}</dt>
      <dd className={cn('min-w-0 text-right font-semibold break-words', strong && 'text-[#c2410c] dark:text-orange')}>{v}</dd>
    </div>
  );
}

function ActivityLog({id}: {id: string}) {
  const t = useLoad(signal => repo.timeline(id, {signal}), [id]);
  if (t.status === 'error') return <ApiErrorState error={t.error} onRetry={t.retry} />;
  if (!t.data) return <div className="h-40 animate-pulse rounded-[20px] bg-muted" />;
  return (
    <Box title="Activity Log" right={t.data.next ? <Chip tone="amber">Next: {t.data.next.label}</Chip> : null}>
      {t.data.items.length ? (
        <ol className="relative space-y-4 border-l border-line pl-5">
          {t.data.items.map(l => (
            <li key={l.id} className="relative min-w-0 text-[0.88rem]">
              <span className={cn('absolute top-1.5 -left-[25px] size-2.5 rounded-full', l.source === 'GATE' ? 'bg-[#2563eb]' : 'bg-[#ea580c]')} />
              <b className="break-words">{l.label}</b>
              <p className="text-[0.8rem] break-words text-ink-2">
                {dateTime(l.at)}
                {l.by?.name ? ` · ${l.by.name}` : ''}
                {l.note ? ` · ${l.note}` : ''}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState title="No activity yet" />
      )}
    </Box>
  );
}

/** Figma "Consignment Details" — one receiving (GET /v1/wms/receiving/{id} + timeline). */
export default function ConsignmentDetailPage() {
  const {id: raw} = useParams<{id: string}>();
  const id = decodeURIComponent(raw);
  const res = useLoad(signal => repo.detail(id, {signal}), [id]);
  const [tab, setTab] = useState<Tab>('overview');
  const [pdfBusy, setPdfBusy] = useState(false);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  const d: ReceivingDetail | undefined = res.data;
  if (!d) return <PageSkeleton />;

  const posted = d.grn.status === 'GENERATED';
  const stepIdx = d.steps.indexOf(d.step);
  const doneAll = d.step === 'DONE';
  const download = async () => {
    setPdfBusy(true);
    try {
      saveFile(await repo.grnPdf(d.id), `${d.grn.no ?? d.rcvNo}.pdf`);
    } catch (e) {
      toast.error('Download failed', errorMessage(e));
    } finally {
      setPdfBusy(false);
    }
  };

  const items = (
    <Box title={`Consignment Items (${d.lines.length})`}>
      <GridTable head={['SKU / Product', 'Expected', 'Received', 'Accepted', 'Variance', 'Batch / Expiry']} min={560}>
        {d.lines.map(i => {
          const v = i.expectedQty === null ? null : i.countedQty - i.expectedQty;
          return (
            <tr key={i.lineNo}>
              <td className="max-w-[240px] px-3 py-2.5">
                <span className="flex min-w-0 items-center gap-3">
                  <Thumb className="hidden size-9 shrink-0 2xl:grid" />
                  <span className="min-w-0">
                    <b className="block truncate">{i.sku ?? '—'}</b>
                    <span className="block truncate text-[0.76rem] font-semibold tracking-[0.03em] text-ink-2" title={i.name ?? undefined}>
                      {i.name ?? '—'}
                      {i.packLabel ? ` · ${i.packLabel}` : ''}
                    </span>
                  </span>
                </span>
              </td>
              <td className="px-3 py-2.5 whitespace-nowrap">{i.expectedQty === null ? '—' : fmt(i.expectedQty)}</td>
              <td className="px-3 py-2.5 whitespace-nowrap">{fmt(i.countedQty)}</td>
              <td className="px-3 py-2.5 whitespace-nowrap">
                {fmt(i.acceptedQty)}
                {i.damagedQty ? <span className="block text-[0.74rem] text-[#b42318]">{fmt(i.damagedQty)} damaged</span> : null}
              </td>
              <td className={cn('px-3 py-2.5 whitespace-nowrap', v !== null && v < 0 && 'font-semibold text-[#b42318]')}>{v === null ? '—' : v === 0 ? '0' : `${v > 0 ? '+' : ''}${v}`}</td>
              <td className="px-3 py-2.5 whitespace-nowrap">
                {i.batchNo ?? '—'}
                <span className="block text-[0.74rem] text-ink-2">{i.expiryDate ? `Exp ${dateOnly(i.expiryDate)}` : ''}</span>
              </td>
            </tr>
          );
        })}
        {!d.lines.length ? (
          <tr>
            <td colSpan={6} className="px-3 py-6 text-center text-ink-2">
              Nothing counted yet.
            </td>
          </tr>
        ) : null}
      </GridTable>
    </Box>
  );
  const docs = (
    <Box title={`Documents (${d.documents.length})`}>
      {d.documents.length ? (
        <ul className="divide-y divide-line">
          {d.documents.map(f => (
            <li key={f.id} className="flex min-w-0 items-center gap-3 py-2.5 text-[0.86rem]">
              <FileText size={15} className="shrink-0 text-ink-3" />
              <span className="min-w-0 flex-1">
                <span className="block truncate" title={f.fileName ?? f.label}>
                  {f.label}
                  {f.refNo ? ` · ${f.refNo}` : ''}
                </span>
                <span className="block truncate text-[0.74rem] text-ink-2">{f.fileName ?? 'No file'}</span>
              </span>
              <Chip tone={f.expired ? 'red' : f.status === 'VERIFIED' ? 'green' : 'amber'}>{f.expired ? 'Expired' : f.status.toLowerCase()}</Chip>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No gate documents" body={d.shipmentId ? 'Nothing was uploaded at the gate.' : 'This receiving did not pass the gate flow.'} />
      )}
    </Box>
  );
  const grnInfo = (
    <dl className="space-y-1.5">
      <Row k="GRN No." v={d.grn.nos.join(', ') || '—'} strong />
      <Row k="GRN Date" v={dateTime(d.grn.postedAt)} />
      <Row k="Posted By" v={d.grn.postedBy?.name ?? '—'} />
      <Row k="GRN Status" v={d.grn.status ? <Chip tone={GRN_TONE[d.grn.status]}>{GRN_LABEL[d.grn.status]}</Chip> : '—'} />
    </dl>
  );

  return (
    <div className="rise space-y-4">
      <div className="min-w-0">
        <FlowCrumbs items={[{label: 'Inbound Operations', href: '/inbound/dashboard'}, {label: 'GRN & Consignments', href: '/inbound/consignments'}, {label: 'Consignment Detail'}]} />
        <h1 className="mt-2 text-[clamp(1.7rem,3vw,2.2rem)] leading-tight font-bold tracking-tight">Consignment Details</h1>
        <p className="mt-1 text-ink-2">Track the complete inbound journey, verify received quantities and generate GRN.</p>
      </div>

      <section className="min-w-0 rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <AssetImage name="truckPhoto" sizes="160px" className="hidden h-[86px] w-40 -scale-x-100 rounded-xl border border-line object-cover sm:block" />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2">
              <b className="text-[1.2rem] break-all">Consignment {d.rcvNo}</b> <Chip tone={posted ? 'green' : 'amber'}>{d.statusLabel}</Chip>
            </p>
            <p className="mt-1 text-[0.86rem] break-words text-ink-2">
              PO: {d.poNo ?? '—'} · Challan: {d.challan.no ?? '—'} · Arrival: {dateTime(d.dock.arrivedAt ?? d.createdAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={download} disabled={!posted || pdfBusy} title={!posted ? 'Available once the GRN is posted' : undefined} className={btn}>
              <Download size={14} /> {pdfBusy ? 'Preparing…' : 'Download GRN'}
            </button>
            <button onClick={() => window.print()} className={btn}>
              <Printer size={14} /> Print
            </button>
          </div>
        </div>
        <ol className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4 sm:grid-cols-3 xl:grid-cols-5">
          {d.steps.map((s, i) => {
            const done = doneAll || (stepIdx >= 0 && i < stepIdx);
            const current = !doneAll && i === stepIdx;
            return (
              <li key={s} className={cn('min-w-0 rounded-xl border px-3 py-2 text-center', done ? 'border-green/25 bg-green-soft' : current ? 'border-[#fdba8c] bg-[#fffaf6] dark:bg-orange-soft/20' : 'border-line')}>
                <p className={cn('flex items-center justify-center gap-1 text-[0.9rem] font-semibold', done ? 'text-[#0f6b4f] dark:text-green' : current ? 'text-[#c2410c] dark:text-orange' : 'text-ink-2')}>
                  {done ? <Check size={13} strokeWidth={3} /> : null} {STEP_LABEL[s] ?? s}
                </p>
                <p className="truncate text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{done ? 'Done' : current ? 'Current' : 'Pending'}</p>
              </li>
            );
          })}
        </ol>
        <LineTabs className="mt-4" tabs={TABS} value={tab} onChange={setTab} />
      </section>

      {tab === 'overview' ? (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Box title="Supplier Details">
              <p className="font-semibold break-words">{d.vendor?.name ?? '—'}</p>
              <p className="mt-1 text-[0.84rem] text-ink-2">PO {d.poNo ?? '—'}</p>
              <p className="mt-1 text-[0.84rem] text-ink-2">{d.mode === 'BLIND' ? 'Blind count' : 'Standard count'}</p>
            </Box>
            <Box title="Vehicle Details">
              <dl className="space-y-1.5">
                <Row k="Vehicle No." v={d.gateEntry?.vehicleRegNo ?? '—'} />
                <Row k="Driver" v={d.driver?.name ?? '—'} />
                <Row k="Contact" v={d.driver?.phoneMasked ?? '—'} />
              </dl>
            </Box>
            <Box title="Dock & Scheduling">
              <dl className="space-y-1.5">
                <Row k="Dock" v={d.dock.code ? <Chip tone="blue">{d.dock.code}</Chip> : '—'} />
                <Row k="Dock In" v={dateTime(d.dock.dockInAt)} />
                <Row k="Dock Out" v={dateTime(d.dock.dockOutAt)} />
              </dl>
            </Box>
            <Box title="GRN Information" className="bg-[#f6fbf8] dark:bg-surface">
              {grnInfo}
            </Box>
          </div>
          <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
            {items}
            {docs}
          </div>
        </>
      ) : tab === 'items' ? (
        items
      ) : tab === 'docs' ? (
        docs
      ) : tab === 'qc' ? (
        <Box title="QC Details" right={d.qcStatus ? <Chip tone={QC_TONE[d.qcStatus]} check={d.qcStatus === 'PASSED'}>QC {QC_LABEL[d.qcStatus]}</Chip> : <Chip tone="grey">Not inspected</Chip>}>
          {d.inspection ? (
            <>
              <dl className="mb-3 grid max-w-[560px] gap-1.5">
                <Row k="Inspection No." v={d.inspection.inspectionNo ?? '—'} />
                <Row k="Inspected By" v={d.inspection.by?.name ?? '—'} />
                <Row k="Inspected At" v={dateTime(d.inspection.at)} />
                <Row k="Remarks" v={d.inspection.remarks || '—'} />
              </dl>
              <GridTable head={['Check', 'Result']} min={360}>
                {(d.inspection.checks ?? []).map(c => (
                  <tr key={c.code}>
                    <td className="px-3 py-2.5">
                      {CHECK_LABEL[c.code] ?? c.code}
                      {c.note ? <span className="block text-[0.76rem] break-words text-ink-2">{c.note}</span> : null}
                    </td>
                    <td className="px-3 py-2.5">
                      <Chip tone={c.passed ? 'green' : 'red'} check={c.passed}>
                        {c.passed ? 'Passed' : 'Failed'}
                      </Chip>
                    </td>
                  </tr>
                ))}
                {!d.inspection.checks?.length ? (
                  <tr>
                    <td colSpan={2} className="px-3 py-6 text-center text-ink-2">
                      No checks saved.
                    </td>
                  </tr>
                ) : null}
              </GridTable>
            </>
          ) : (
            <EmptyState title="Not inspected yet" body="QC results appear after the inspection is saved." />
          )}
        </Box>
      ) : tab === 'grn' ? (
        <Box
          title="GRN Details"
          right={
            <Link href={posted ? `/inbound/grn/${d.id}` : `/inbound/grn/create?id=${encodeURIComponent(d.id)}`} className="text-[0.86rem] font-semibold text-[#c2410c] dark:text-orange">
              {posted ? 'Open GRN →' : 'Go to Create GRN →'}
            </Link>
          }>
          <div className="grid max-w-[560px] gap-2">
            {grnInfo}
            <dl>
              <Row k="Accepted" v={`${fmt(d.lines.reduce((t, i) => t + i.acceptedQty, 0))} units`} />
              <Row k="CNs" v={d.cns.map(c => `${c.cnNo}${c.voided ? ' (void)' : ''}`).join(', ') || '—'} />
            </dl>
          </div>
        </Box>
      ) : (
        <ActivityLog id={d.id} />
      )}
    </div>
  );
}
