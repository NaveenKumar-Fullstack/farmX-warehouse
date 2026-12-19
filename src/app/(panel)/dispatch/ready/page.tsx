'use client';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {ArrowRight, Box, CheckCircle2, ClipboardCheck, FileCheck2, MapPin, RotateCcw, Truck, X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, nf, pctText} from '@/components/dashboard/useDash';
import {DHeader, DR, FlowStepper} from '@/components/dispatch/DispatchKit';
import {OrderDetailsModal} from '@/components/dispatch/OrderDetailsModal';
import {BOARD_EMPTY, BOARD_TABS, BoardTable} from '@/components/dispatch/plan/Board';
import {ctl, kg, SearchBox, Segments, useWh} from '@/components/dispatch/plan/PlanKit';
import {PCard, pbtn} from '@/components/pickpack/PickKit';
import {ApiErrorState, EmptyState, Pager, Skeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {dispatchOpsRepository as repo, type BoardRow, type BoardTab, type ShipmentPriority} from '@/repositories/dispatch-ops.repository';
import {CHANNELS} from '@/repositories/fulfilment-flow.types';
import {useCan} from '@/store/shell';

const CHANNEL_LABEL: Record<(typeof CHANNELS)[number], string> = {APP: 'App', WEB: 'Web', ASSISTED: 'Assisted'};
/** POST /dispatch/trips takes up to 100 shipments. */
const MAX = 100;

export default function ReadyForDispatchPage() {
  const warehouseId = useWh();
  return <Ready key={warehouseId ?? 'all'} warehouseId={warehouseId} />;
}

function Ready({warehouseId}: {warehouseId?: string}) {
  const router = useRouter();
  const can = useCan();
  const [tab, setTab] = useState<BoardTab>('ready');
  const [q, setQ] = useState('');
  const [zone, setZone] = useState('');
  const [priority, setPriority] = useState<ShipmentPriority | ''>('');
  const [channel, setChannel] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [picked, setPicked] = useState<Map<string, BoardRow>>(new Map());
  const [open, setOpen] = useState<string | null>(null);
  const filter = {warehouseId, zone, priority: priority || undefined, channel};
  const list = useLoad(s => repo.board(tab, {...filter, q}, {page, limit}, s), [warehouseId, tab, q, zone, priority, channel, page, limit]);
  const kpis = useLoad(s => repo.kpis(filter, s), [warehouseId, zone, priority, channel]);

  const go = (f: () => void) => {
    f();
    setPage(1);
  };
  const rows = [...picked.values()];
  const site = rows[0]?.warehouseId;
  const block = (r: BoardRow) => (r.holdActive ? 'The order is on hold' : site && r.warehouseId !== site ? 'Belongs to another warehouse than the shipments already selected' : rows.length >= MAX ? `Up to ${MAX} shipments on one trip` : null);
  const toggle = (r: BoardRow) =>
    setPicked(m => {
      const next = new Map(m);
      if (!next.delete(r.shipmentId)) next.set(r.shipmentId, r);
      return next;
    });
  const canPlan = can('logistics.dispatch_assign');
  const filtered = !!(q || zone || priority || channel);

  return (
    <div className="space-y-5">
      <DHeader
        crumbs={[{label: 'Dispatch & Delivery', href: DR.dashboard}, {label: 'Ready for Dispatch'}]}
        title="Ready for Dispatch"
        subtitle="Choose packed shipments and put them on a vehicle."
        right={
          <div className="no-scrollbar max-w-full overflow-x-auto">
            <FlowStepper active={0} />
          </div>
        }
      />
      <Block s={kpis} h="h-24">
        {k => (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {t: 'Ready to dispatch', v: nf(k.readyToDispatch), sub: `${k.redelivery} re-deliveries`, icon: <Box size={18} />, cls: 'bg-orange-soft text-brand'},
              {t: 'Already planned', v: pctText(k.planCoveragePct), sub: `${k.vehiclesScheduled} trips waiting to leave`, icon: <ClipboardCheck size={18} />, cls: 'bg-purple-soft text-purple'},
              {t: 'In transit', v: nf(k.shipmentsInTransit), sub: `${k.tripsInTransit} trips on the road`, icon: <MapPin size={18} />, cls: 'bg-blue-soft text-blue'},
              {t: 'Delivered today', v: nf(k.delivered), sub: `${k.delta.previous.delivered} yesterday`, icon: <CheckCircle2 size={18} />, cls: 'bg-green-soft text-green'},
            ].map(c => (
              <div key={c.t} className="flex min-w-0 items-center gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
                <span className={cn('hidden size-11 shrink-0 place-items-center rounded-xl sm:grid', c.cls)}>{c.icon}</span>
                <div className="min-w-0">
                  <p className="text-[0.8rem] text-ink-2">{c.t}</p>
                  <p className="text-[1.35rem] leading-tight font-bold">{c.v}</p>
                  <p className="text-[0.74rem] text-ink-3">{c.sub}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Block>

      <PCard>
        <div className="flex flex-wrap items-center gap-3">
          <Segments name="Dispatch board" tabs={BOARD_TABS} value={tab} onChange={t => go(() => setTab(t))} />
          <SearchBox key={`q-${q}`} value={q} onChange={v => go(() => setQ(v))} placeholder="Order, shipment or customer" className="w-full md:ml-auto md:w-72" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <SearchBox key={`z-${zone}`} value={zone} onChange={v => go(() => setZone(v))} placeholder="District" className="w-full sm:w-48" />
          <select aria-label="Priority" value={priority} onChange={e => go(() => setPriority(e.target.value as ShipmentPriority | ''))} className={cn(ctl, 'sm:w-44')}>
            <option value="">All priorities</option>
            <option value="PRIORITY">Priority</option>
            <option value="STANDARD">Standard</option>
          </select>
          <select aria-label="Channel" value={channel} onChange={e => go(() => setChannel(e.target.value))} className={cn(ctl, 'sm:w-44')}>
            <option value="">All channels</option>
            {CHANNELS.map(c => (
              <option key={c} value={c}>
                {CHANNEL_LABEL[c]}
              </option>
            ))}
          </select>
          {filtered ? (
            <button
              type="button"
              onClick={() =>
                go(() => {
                  setQ('');
                  setZone('');
                  setPriority('');
                  setChannel('');
                })
              }
              className="inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-brand hover:underline">
              <RotateCcw size={14} /> Clear filters
            </button>
          ) : null}
        </div>

        <div className="mt-4">
          {list.status === 'error' ? (
            <ApiErrorState error={list.error} onRetry={list.retry} className="shadow-none" />
          ) : !list.data ? (
            <Skeleton className="h-72" />
          ) : list.data.items.length === 0 ? (
            <EmptyState title={filtered ? 'Nothing matches these filters' : 'No shipments here'} body={filtered ? 'Change or clear the filters. The district must be the full name.' : BOARD_EMPTY[tab]} />
          ) : (
            <>
              <BoardTable rows={list.data.items} tab={tab} onOpen={setOpen} dim={list.status === 'loading'} pick={tab === 'ready' && canPlan ? {ids: new Set(picked.keys()), toggle, block} : undefined} />
              <Pager meta={list.data.meta} page={page} limit={limit} onPage={setPage} onLimit={n => go(() => setLimit(n))} loading={list.status === 'loading'} rowsShown={list.data.items.length} />
            </>
          )}
        </div>
      </PCard>

      <PCard title="Document readiness" icon={<FileCheck2 size={17} />} sub="Over the ready and planned shipments of the current filters.">
        <Block s={kpis} h="h-20">
          {k => (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {k.documents.map(d => (
                <div key={d.key} className="min-w-0 rounded-xl border border-line p-3.5">
                  <p className="truncate text-[0.82rem] text-ink-2">{d.label}</p>
                  <p className="mt-0.5 text-[1.1rem] font-bold">
                    {d.done} <span className="text-[0.84rem] font-normal text-ink-3">of {d.total}</span>
                  </p>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--track)]">
                    <span className="block h-full rounded-full bg-green" style={{width: `${d.total ? Math.min(100, (d.done / d.total) * 100) : 0}%`}} />
                  </span>
                </div>
              ))}
            </div>
          )}
        </Block>
      </PCard>

      {rows.length ? (
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-brand/40 bg-surface p-3 pl-5 shadow-[0_18px_40px_-18px_rgba(0,0,0,.35)]">
          <Truck size={18} className="shrink-0 text-brand" />
          <p className="min-w-0 flex-1 text-[0.9rem]">
            <b>{rows.length}</b> selected · {kg(rows.reduce((n, r) => n + r.weightKg, 0))} · {rows.reduce((n, r) => n + r.packages, 0)} boxes
          </p>
          <button type="button" onClick={() => setPicked(new Map())} className={pbtn('white', 'h-10 px-4')}>
            <X size={15} /> Clear
          </button>
          <button type="button" onClick={() => router.push(`${DR.assign}?shipments=${rows.map(r => r.shipmentId).join(',')}`)} className={pbtn('orange', 'h-10 px-4')}>
            Assign vehicle <ArrowRight size={16} />
          </button>
        </div>
      ) : null}
      <OrderDetailsModal shipmentId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
