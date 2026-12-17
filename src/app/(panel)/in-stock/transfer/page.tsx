'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {ArrowLeftRight, Plus, ScanLine} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, PickWarehouse, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {InvBtn, InvHeader, InvTable, InvTabs, Td} from '@/components/inventory/InvKit';
import {MoveFlow} from '@/components/storage/MoveFlow';
import {TransferModal} from '@/components/storage/StorageParts';
import {Pager} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {binTransferRepository as BT} from '@/repositories/binTransfer.repository';
import {storageRepository} from '@/repositories/storage.repository';
import {useCan} from '@/store/shell';

type View = 'OPEN_ALL' | 'DONE' | 'CANCELLED';
const VIEWS: [View, string][] = [
  ['OPEN_ALL', 'Open'],
  ['DONE', 'Completed'],
  ['CANCELLED', 'Cancelled'],
];
const card = 'rounded-[18px] border border-line bg-surface p-5 shadow-card';

/**
 * 03.18 Bin Transfer & Location Move on the shared bin-transfer routes (same repository as 02D Storage):
 * create (one or several batches of one source bin), scan source → scan destination → confirm, cancel, log.
 * ?bin=<binId> opens a new transfer from that bin; ?task=<id> selects a transfer.
 */
function TransferView() {
  const router = useRouter();
  const sp = useSearchParams();
  const taskId = sp.get('task');
  const binParam = sp.get('bin') ?? undefined;
  const can = useCan();
  const {warehouseId, period} = useDashScope();
  const [view, setView] = useState<View>('OPEN_ALL');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [tick, setTick] = useState(0);
  const [create, setCreate] = useState(!!binParam);
  useEffect(() => setPage(1), [warehouseId, view, period.from, period.to]);
  const dated = view !== 'OPEN_ALL';
  const list = useLoad(sig => BT.list({warehouseId, status: view, ...(dated ? {from: period.from, to: period.to} : {}), page, limit}, {signal: sig}), [warehouseId, view, page, limit, period.from, period.to, tick]);
  const rows = list.data?.items ?? [];
  const selected = taskId ?? rows[0]?.id ?? null;
  const detail = useLoad(sig => (selected ? BT.get(selected, {signal: sig}) : Promise.resolve(null)), [selected, tick]);
  const grid = useLoad(sig => (create && warehouseId ? storageRepository.grid({warehouseId}, {signal: sig}) : Promise.resolve(null)), [create, warehouseId]);
  const reload = () => setTick(t => t + 1);
  const canMove = can('floor.move');

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: '03.18 Bin Transfer & Location Move'}]}
        title="Bin Transfer & Location Move"
        subtitle="Move stock from one bin or location to another with real-time inventory update."
        icon={<ArrowLeftRight size={22} />}
        actions={
          canMove ? (
            <InvBtn variant="orange" onClick={() => setCreate(true)} disabled={!warehouseId}>
              <Plus size={16} /> New transfer
            </InvBtn>
          ) : null
        }
      />
      <InvTabs />
      {!warehouseId ? (
        <div className={cn(card, 'flex flex-wrap items-center gap-3')}>
          <p className="flex-1 text-[0.9rem] text-ink-2">Bin transfers run inside one warehouse. Pick it to start a transfer.</p>
          <PickWarehouse what="bin transfers" />
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] [&>*]:min-w-0">
        <section className={card}>
          <h2 className="mb-3 flex items-center gap-2 text-[1.05rem] font-semibold">
            <ScanLine size={17} className="text-brand" /> Transfer Item
          </h2>
          {selected ? (
            <Block s={detail} h="h-80">
              {t => (t ? <MoveFlow kind="BIN_TRANSFER" t={t} canMove={canMove} reload={reload} /> : null)}
            </Block>
          ) : (
            <p className="py-12 text-center text-ink-3">{canMove ? 'Start a new transfer, or pick one from the log.' : 'Pick a transfer from the log.'}</p>
          )}
        </section>
        <section className={card}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="flex-1 text-[1.05rem] font-semibold">Transfer Log{list.data?.meta.total !== undefined ? ` (${nf(list.data.meta.total)})` : ''}</h2>
            <div className="flex gap-1 rounded-lg bg-surface-2 p-1">
              {VIEWS.map(([v, t]) => (
                <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} className={cn('h-8 rounded-md px-3 text-[0.84rem] font-semibold', view === v ? 'bg-surface shadow-card' : 'text-ink-2')}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          {dated ? <p className="mb-2 text-[0.78rem] text-ink-3">Uses the date range in the header (at most 92 days).</p> : null}
          <Block s={list} h="h-60">
            {d => (
              <>
                <InvTable head={['Transfer No.', 'Item / Batch', 'From → To', 'Qty', 'Status', 'Created']}>
                  {d.items.map(t => (
                    <tr key={t.id} onClick={() => router.replace(`/in-stock/transfer?task=${t.id}`)} className={cn('cursor-pointer', t.id === selected ? 'bg-orange-soft/40' : 'hover:bg-surface-2')}>
                      <Td className="font-mono text-[0.84rem] font-semibold">{t.taskNo}</Td>
                      <Td>
                        {t.product.name ?? '—'}
                        <span className="block text-[0.76rem] text-ink-3">{t.batch.batchNo ?? '—'}</span>
                      </Td>
                      <Td className="font-mono text-[0.84rem]">
                        {t.sourceBin?.code ?? '—'} → {t.destBin?.code ?? '—'}
                      </Td>
                      <Td className="font-semibold">{nf(t.qty)}</Td>
                      <Td>{label(t.status)}</Td>
                      <Td className="text-[0.82rem]">{timeText(t.createdAt)}</Td>
                    </tr>
                  ))}
                  {!d.items.length ? (
                    <tr>
                      <Td className="py-10 text-center text-ink-3">No transfers.</Td>
                    </tr>
                  ) : null}
                </InvTable>
                <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={setLimit} rowsShown={d.items.length} />
              </>
            )}
          </Block>
        </section>
      </div>
      {create && canMove && grid.data ? (
        <TransferModal
          grid={grid.data}
          initialBinId={binParam}
          onClose={() => {
            setCreate(false);
            if (binParam) router.replace('/in-stock/transfer');
          }}
          onDone={reload}
        />
      ) : null}
    </div>
  );
}

export default function BinTransferPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TransferView />
    </Suspense>
  );
}
