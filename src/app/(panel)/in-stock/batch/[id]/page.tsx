'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {Suspense, useState, type ReactNode} from 'react';
import {ArrowLeftRight, Box, Building2, CalendarDays, CheckCircle2, ChevronRight, Clock3, Copy, FileText, MapPin, Package, QrCode, ShieldCheck, Truck, UserCog} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {InvBtn, InvCrumbs, InvTable, Pill, Td} from '@/components/inventory/InvKit';
import {HoldModal, MoveModal, OwnerModal, RelabelModal, ReleaseModal, ReviewModal, StatusModal, usePositions} from '@/components/stock/BatchActions';
import {MovementDetails, MovementTable} from '@/components/stock/Movements';
import {PageNav} from '@/components/stock/PageNav';
import {productHref} from '@/components/stock/StockShell';
import {UnitDialog} from '@/components/stock/UnitDialog';
import {Button, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {batchRepository as B, resolveBatch, type ChainStep} from '@/repositories/inventory-batch.repository';
import type {UnitRow} from '@/repositories/stock.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

const STEP: Record<ChainStep, {label: string; icon: ReactNode}> = {
  ASN: {label: 'ASN', icon: <FileText size={18} />},
  GATE_ENTRY: {label: 'Gate entry', icon: <Truck size={18} />},
  RECEIVING: {label: 'Receiving', icon: <Package size={18} />},
  INSPECTION: {label: 'Inspection', icon: <ShieldCheck size={18} />},
  CN: {label: 'Consignment note', icon: <FileText size={18} />},
  GRN: {label: 'GRN posted', icon: <CheckCircle2 size={18} />},
  LABELS: {label: 'QR labels', icon: <QrCode size={18} />},
  PUTAWAY: {label: 'Put-away', icon: <MapPin size={18} />},
  RELEASE: {label: 'Quality release', icon: <ShieldCheck size={18} />},
  ALLOCATION: {label: 'Allocated', icon: <Box size={18} />},
  ISSUE: {label: 'Issued', icon: <ArrowLeftRight size={18} />},
};
const Q_TONE: Record<string, StatusTone> = {RELEASED: 'green', PARTIALLY_HOLD: 'amber', ON_HOLD: 'red', EMPTY: 'grey'};
const Card = ({children, className}: {children: ReactNode; className?: string}) => <section className={cn('rounded-[18px] border border-line bg-surface p-5 shadow-card', className)}>{children}</section>;
const IconDot = ({children}: {children: ReactNode}) => <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange-soft text-brand">{children}</span>;

type Dialog = 'hold' | 'release' | 'review' | 'status' | 'move' | 'owner' | 'relabel' | null;

/** 03.05 Batch Traceability Details. The segment is a batchId; a batch number (old links from Quality / Reports) resolves through the batch list. */
function BatchPage() {
  const {id} = useParams<{id: string}>();
  const raw = decodeURIComponent(id);
  const {warehouseId} = useDashScope();
  const r = useLoad(sig => resolveBatch(raw, warehouseId, {signal: sig}), [raw, warehouseId]);
  return (
    <Block s={r} h="h-96">
      {bid => (bid ? <Detail batchId={bid} /> : <p className="rounded-xl bg-muted px-4 py-10 text-center text-ink-3">No batch found for “{raw}”.</p>)}
    </Block>
  );
}

function Detail({batchId}: {batchId: string}) {
  const {warehouseId} = useDashScope();
  const can = useCan();
  const [tick, setTick] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [detail, setDetail] = useState<string | null>(null);
  const [unit, setUnit] = useState<string | null>(null);
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const head = useLoad(sig => B.header(batchId, warehouseId, {signal: sig}), [batchId, warehouseId, tick]);
  const kpis = useLoad(sig => B.batchKpis(batchId, warehouseId, {signal: sig}), [batchId, warehouseId, tick]);
  const trace = useLoad(sig => B.traceability(batchId, warehouseId, {signal: sig}), [batchId, warehouseId, tick]);
  const quality = useLoad(sig => B.quality(batchId, warehouseId, {signal: sig}), [batchId, warehouseId, tick]);
  const moves = useLoad(sig => B.movements(batchId, warehouseId, page, limit, {signal: sig}), [batchId, warehouseId, page, limit, tick]);
  const units = useLoad(
    async sig => {
      const all: UnitRow[] = [];
      let next: string | undefined;
      for (const c of cursors) {
        const p = await B.units(batchId, {warehouseId}, c, {signal: sig});
        all.push(...p.items);
        next = p.meta.nextCursor ?? undefined;
      }
      return {items: all, next};
    },
    [batchId, warehouseId, cursors, tick],
  );
  const h = head.data;
  // Position- and warehouse-level writes need one warehouse: the header pick, else the batch's only warehouse.
  const whId = warehouseId ?? (h && h.warehouses.length === 1 ? h.warehouses[0]!.id : undefined);
  const positions = usePositions(h?.batchNo ?? '', whId ?? '', tick);
  const pos = h && whId ? (positions.data ?? []) : [];
  const check = useLoad(sig => (whId && can('quality.hold_release') ? B.releaseCheck({warehouseId: whId, batchId}, {signal: sig}) : Promise.resolve(null)), [whId, batchId, tick]);
  const gen = useWrite();
  const done = () => (setDialog(null), setTick(t => t + 1));
  const canRelease = can('quality.hold_release') || can('quality.release_local');
  const copy = (t: string) => void navigator.clipboard?.writeText(t).then(() => toast.success('Copied', t));
  const generate = async () => {
    if (!whId) return;
    const r = await gen.run(key => B.generateUnits(batchId, whId, key), {success: 'Unit QR labels generated'});
    if (r) setTick(t => t + 1);
  };
  const actions = h
    ? [
        can('quality.hold_create') && whId ? {id: 'hold' as const, label: 'Quality hold'} : null,
        can('quality.hold_create') && whId ? {id: 'review' as const, label: 'Keep on hold (review)'} : null,
        canRelease && whId ? {id: 'release' as const, label: 'Release'} : null,
        pos.length ? {id: 'status' as const, label: 'Change status'} : null,
        can('inventory.receive') && pos.some(p => p.available > 0) ? {id: 'move' as const, label: 'Move to bin'} : null,
        can('inventory.adjust') && pos.length ? {id: 'owner' as const, label: 'Fix owner'} : null,
        h.isOpening && can('inventory.receive') && pos.some(p => p.available > 0) ? {id: 'relabel' as const, label: 'Relabel opening stock'} : null,
      ].filter(Boolean)
    : [];

  if (head.status === 'error' && !h) return <Block s={head}>{() => null}</Block>;
  if (!h) return <PageSkeleton />;
  const k = kpis.data;

  return (
    <div className="rise space-y-5">
      <InvCrumbs items={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Batch & Location', href: '/in-stock/batch'}, {label: 'Batch Traceability Details'}]} />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Batch Traceability Details</h1>
        {h.serialized && can('inventory.receive') && whId ? (
          <InvBtn onClick={generate} disabled={gen.busy}>
            <QrCode size={16} /> Generate unit QR
          </InvBtn>
        ) : null}
        {actions.map(a => (
          <InvBtn key={a!.id} variant={a!.id === 'release' ? 'orange' : undefined} onClick={() => setDialog(a!.id)}>
            {a!.id === 'owner' ? <UserCog size={16} /> : null}
            {a!.label}
          </InvBtn>
        ))}
      </div>
      {!whId && h.warehouses.length > 1 ? <p className="rounded-xl bg-amber-soft px-4 py-2.5 text-[0.86rem] text-amber">This batch is in {h.warehouses.length} warehouses. Pick one in the header to hold, release, move or fix stock.</p> : null}

      <Card className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="flex gap-4">
          {h.product?.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={h.product.imageUrl} alt="" className="size-[136px] shrink-0 rounded-2xl border border-line object-cover shadow-card" />
          ) : (
            <span className="grid size-[136px] shrink-0 place-items-center rounded-2xl border border-line bg-[linear-gradient(160deg,#e9f7ee,#cdebd6)] text-brand shadow-card">
              <Package size={44} />
            </span>
          )}
          <div className="min-w-0">
            <Pill tone={Q_TONE[h.quality.status] ?? 'grey'}>{h.quality.label}</Pill>
            <h2 className="mt-3 text-[1.15rem] leading-snug font-bold">{h.product ? <Link href={productHref(h.product.variantId)} className="hover:text-brand">{h.product.name}</Link> : h.title}</h2>
            {h.product ? (
              <p className="mt-1 flex items-center gap-1.5 font-mono text-[0.84rem] text-ink-2">
                {h.product.sku}
                <button type="button" aria-label="Copy SKU" onClick={() => copy(h.product!.sku)} className="text-ink-3 hover:text-brand">
                  <Copy size={13} />
                </button>
              </p>
            ) : null}
            <p className="mt-2 text-[0.86rem] text-ink-2">
              {h.ownership}
              {h.vendor ? ` · ${h.vendor.name}` : ''}
            </p>
          </div>
        </div>
        <dl className="space-y-2.5 text-[0.88rem]">
          {(
            [
              [<Box key="i" size={15} />, 'Batch No.', h.batchNo],
              [<FileText key="i" size={15} />, 'CN / GRN', `${h.consignmentNo ?? '—'} / ${h.grnNo ?? (h.unposted ? 'pending' : '—')}`],
              [<Building2 key="i" size={15} />, 'Manufacturer', h.manufacturer ?? '—'],
              [<CalendarDays key="i" size={15} />, 'Mfg. / Expiry', `${h.mfgDate ?? '—'} / ${h.expiryDate ?? (h.isOpening ? 'Opening stock' : '—')}`],
              [<Clock3 key="i" size={15} />, 'Shelf life left', h.monthsLeft === null ? '—' : h.monthsLeft < 0 ? 'Expired' : `${h.monthsLeft} months`],
            ] as const
          ).map(([icon, kk, v]) => (
            <div key={kk} className="flex items-center gap-2.5">
              <span className="text-ink-3">{icon}</span>
              <dt className="w-32 text-ink-2">{kk}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ['On hand', k?.onHand],
              ['Available', k?.available],
              ['Reserved', k?.reserved],
              ['On hold / QC', k?.onHold],
            ] as const
          ).map(([kk, v]) => (
            <div key={kk} className="rounded-xl bg-surface-2 p-3">
              <p className="text-[0.78rem] text-ink-2">{kk}</p>
              <p className="text-[1.35rem] font-bold">{kpis.status === 'loading' ? '…' : nf(v)}</p>
              <p className="text-[0.72rem] text-ink-3">{h.uom}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-[1.02rem] font-semibold">Batch Traceability Journey</h2>
        <Block s={trace} h="h-28">
          {t => (
            <ol className="thin-scroll flex gap-2 overflow-x-auto pb-2">
              {t.chain.map((s, i) => (
                <li key={s.step} className="flex shrink-0 items-start gap-2">
                  <div className={cn('w-[128px] text-center', !s.at && 'opacity-45')}>
                    <span className="mx-auto grid size-11 place-items-center rounded-full bg-orange-soft text-brand">{STEP[s.step]?.icon ?? <Box size={18} />}</span>
                    <p className="mt-2 text-[0.82rem] font-semibold">{STEP[s.step]?.label ?? label(s.step)}</p>
                    <p className="font-mono text-[0.72rem] text-ink-2">{s.docNo ?? '—'}</p>
                    <p className="text-[0.72rem] text-ink-3">{s.at ? timeText(s.at) : 'Not yet'}</p>
                    {s.actor?.name ? <p className="text-[0.7rem] text-ink-3">{s.actor.name}</p> : null}
                  </div>
                  {i < t.chain.length - 1 ? <ChevronRight size={16} className="mt-3.5 text-ink-3" /> : null}
                </li>
              ))}
            </ol>
          )}
        </Block>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-[1.02rem] font-semibold">
            <ArrowLeftRight size={17} className="text-brand" /> Movement history
          </h2>
          <Block s={moves} h="h-40">
            {d => (
              <>
                <MovementTable rows={d.items} onDetails={m => setDetail(m.id)} />
                <PageNav meta={d.meta} page={page} limit={limit} rows={d.items.length} onPage={setPage} onLimit={setLimit} />
              </>
            )}
          </Block>
        </Card>
        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-[1.02rem] font-semibold">
            <ShieldCheck size={17} className="text-brand" /> Quality &amp; documents
          </h2>
          <Block s={quality} h="h-32">
            {qd => (
              <div className="space-y-2 text-[0.86rem]">
                {(
                  [
                    ['COA ref.', qd.coaRef ?? '—'],
                    ['Certificate', qd.certificateLabel],
                    ['Review', qd.qualityReview],
                    ['Quality', label(qd.qualityStatus)],
                  ] as const
                ).map(([kk, v]) => (
                  <div key={kk} className="flex justify-between gap-3 border-b border-line pb-1.5">
                    <span className="text-ink-2">{kk}</span>
                    <span className="text-right font-semibold">{v}</span>
                  </div>
                ))}
                {qd.qualityNote ? <p className="text-ink-2">{qd.qualityNote}</p> : null}
                <p className="text-[0.8rem] text-ink-3">{qd.note}</p>
                {qd.documentUrl ? (
                  <a href={qd.documentUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-brand">
                    <FileText size={14} /> Open COA
                  </a>
                ) : null}
              </div>
            )}
          </Block>
          {h.documents.length ? (
            <ul className="mt-3 space-y-1.5 text-[0.84rem]">
              {h.documents.map((d, i) => (
                <li key={i} className="flex items-center gap-2">
                  <IconDot>
                    <FileText size={14} />
                  </IconDot>
                  <span className="flex-1">
                    {label(d.type)} <span className="font-mono text-ink-3">{d.ref ?? ''}</span>
                  </span>
                  {d.url ? (
                    <a href={d.url} target="_blank" rel="noreferrer" className="font-semibold text-brand">
                      Open
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {check.data ? (
            <div className={cn('mt-3 rounded-xl px-3 py-2.5 text-[0.82rem]', check.data.canRelease ? 'bg-green-soft text-[#166534] dark:text-green' : 'bg-amber-soft text-amber')}>
              <p className="font-semibold">Release check: {check.data.decision}</p>
              <p>
                Releasable {nf(check.data.releasableQty)} · QC hold {nf(check.data.qcHold)}
                {check.data.needsGlobalRelease ? ' · needs central QA release' : ''}
              </p>
              {check.data.blockers.map(b => (
                <p key={b}>• {b}</p>
              ))}
            </div>
          ) : null}
        </Card>
        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-[1.02rem] font-semibold">
            <MapPin size={17} className="text-brand" /> Storage
          </h2>
          <ul className="space-y-2 text-[0.86rem]">
            {h.bins.map(b => (
              <li key={b.id ?? 'none'} className="flex items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2">
                {b.id ? (
                  <Link href={`/storage/bin/${b.id}`} className="font-mono font-semibold hover:text-brand">
                    {b.code}
                  </Link>
                ) : (
                  <span className="text-ink-2">Not in a bin</span>
                )}
                <span className="font-semibold">
                  {nf(b.qty)} {h.uom}
                </span>
              </li>
            ))}
            {!h.bins.length ? <li className="text-ink-3">No stock in any bin.</li> : null}
          </ul>
          {trace.data?.outbound.length ? (
            <>
              <h3 className="mt-4 mb-2 text-[0.88rem] font-semibold">Outbound</h3>
              <ul className="space-y-1 text-[0.8rem] text-ink-2">
                {trace.data.outbound.slice(0, 6).map((o, i) => (
                  <li key={i}>
                    {o.label} · {nf(o.qty)} · {o.refNo ?? '—'} · {timeText(o.at)}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 flex items-center gap-2 text-[1.02rem] font-semibold">
          <QrCode size={17} className="text-brand" /> Unit QR records
        </h2>
        <Block s={units} h="h-32">
          {d => (
            <>
              <InvTable head={['QR identity', 'Seq.', 'Bin', 'Status', 'Owner', 'Last event', '']}>
                {d.items.map(u => (
                  <tr key={u.qrCode}>
                    <Td className="font-mono text-[0.84rem]">{u.qrCode}</Td>
                    <Td>{u.seq}</Td>
                    <Td>{u.bin?.code ?? '—'}</Td>
                    <Td>{u.statusLabel}</Td>
                    <Td>{label(u.ownerType)}</Td>
                    <Td className="text-[0.84rem]">{timeText(u.lastEventAt)}</Td>
                    <Td>
                      <button type="button" onClick={() => setUnit(u.qrCode)} className="font-semibold text-brand hover:underline">
                        View unit
                      </button>
                    </Td>
                  </tr>
                ))}
                {!d.items.length ? (
                  <tr>
                    <Td className="py-8 text-center text-ink-3">{h.serialized ? 'No unit QR labels yet.' : 'This batch is not serialized (no unit QR labels).'}</Td>
                  </tr>
                ) : null}
              </InvTable>
              {d.next ? (
                <div className="flex justify-center pt-4">
                  <Button variant="soft" onClick={() => setCursors(c => [...c, d.next])}>
                    Load more
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </Block>
      </Card>

      {dialog === 'hold' && whId ? <HoldModal warehouseId={whId} batchId={batchId} onClose={() => setDialog(null)} onDone={done} /> : null}
      {dialog === 'review' && whId ? <ReviewModal warehouseId={whId} batchId={batchId} onClose={() => setDialog(null)} onDone={done} /> : null}
      {dialog === 'release' && whId && check.data ? <ReleaseModal warehouseId={whId} batchId={batchId} check={check.data} onClose={() => setDialog(null)} onDone={done} /> : null}
      {dialog === 'release' && whId && !check.data && check.status !== 'loading' ? (
        <ReleaseModal
          warehouseId={whId}
          batchId={batchId}
          check={{batch: {id: batchId, batchNo: h.batchNo, expiryDate: h.expiryDate, qualityState: '', certificateStatus: '', qualityBlocked: false}, inspection: null, coa: {status: ''}, decision: '', qcHold: k?.qcHold ?? 0, pendingGrnQty: h.unposted, releasableQty: k?.qcHold ?? 0, canRelease: true, needsGlobalRelease: false, blockers: []}}
          onClose={() => setDialog(null)}
          onDone={done}
        />
      ) : null}
      {dialog === 'status' && pos.length ? <StatusModal positions={pos} onClose={() => setDialog(null)} onDone={done} /> : null}
      {dialog === 'move' && whId && pos.length ? <MoveModal positions={pos} warehouseId={whId} onClose={() => setDialog(null)} onDone={done} /> : null}
      {dialog === 'owner' && pos.length ? <OwnerModal positions={pos} onClose={() => setDialog(null)} onDone={done} /> : null}
      {dialog === 'relabel' && whId && pos.length ? <RelabelModal positions={pos} warehouseId={whId} onClose={() => setDialog(null)} onDone={done} /> : null}
      <MovementDetails id={detail} onClose={() => setDetail(null)} />
      <UnitDialog code={unit} onClose={() => setUnit(null)} />
    </div>
  );
}

export default function BatchTraceabilityPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BatchPage />
    </Suspense>
  );
}
