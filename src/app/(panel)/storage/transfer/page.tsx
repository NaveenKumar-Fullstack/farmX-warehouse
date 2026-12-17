'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {Plus} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {MoveFlow} from '@/components/storage/MoveFlow';
import {StorageHeader, TransferModal, primaryBtn, storageCard} from '@/components/storage/StorageParts';
import {Pager} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {binTransferRepository as B} from '@/repositories/binTransfer.repository';
import {storageRepository} from '@/repositories/storage.repository';
import {useCan} from '@/store/shell';

type View = 'OPEN_ALL' | 'DONE' | 'CANCELLED';

/** W8.11 "Bin-to-bin Transfer" on bin-transfers (02.108–02.113): scan source, scan destination, confirm (BT-). */
function TransferView() {
  const router = useRouter();
  const taskId = useSearchParams().get('task');
  const {warehouseId, period} = useDashScope();
  const can = useCan();
  const [view, setView] = useState<View>('OPEN_ALL');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [tick, setTick] = useState(0);
  const [create, setCreate] = useState(false);
  useEffect(() => setPage(1), [warehouseId, view, period.from, period.to]);
  const dated = view !== 'OPEN_ALL';
  const list = useLoad(sig => B.list({warehouseId, status: view, ...(dated ? {from: period.from, to: period.to} : {}), page, limit}, {signal: sig}), [warehouseId, view, page, limit, period.from, period.to, tick]);
  const rows = list.data?.items ?? [];
  const selected = taskId ?? rows[0]?.id ?? null;
  const detail = useLoad(sig => (selected ? B.get(selected, {signal: sig}) : Promise.resolve(null)), [selected, tick]);
  const grid = useLoad(sig => (create && warehouseId ? storageRepository.grid({warehouseId}, {signal: sig}) : Promise.resolve(null)), [create, warehouseId]);
  const reload = () => setTick(t => t + 1);

  return (
    <div className="space-y-5">
      <StorageHeader
        page="Bin Transfer"
        title="Bin-to-bin Transfer"
        sub="Move released stock between compatible bins with an audit reference."
        code="W8.11"
        action={
          can('floor.move') && warehouseId ? (
            <button onClick={() => setCreate(true)} className={primaryBtn}>
              <Plus size={16} /> New transfer
            </button>
          ) : null
        }
      />
      <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)] [&>*]:min-w-0">
        <section className={storageCard}>
          <div className="flex gap-1 rounded-lg bg-surface-2 p-1">
            {(
              [
                ['OPEN_ALL', 'Open'],
                ['DONE', 'Done'],
                ['CANCELLED', 'Cancelled'],
              ] as const
            ).map(([v, t]) => (
              <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={cn('h-9 flex-1 rounded-md text-[0.86rem] font-semibold', view === v ? 'bg-surface shadow-card' : 'text-ink-2')}>
                {t}
              </button>
            ))}
          </div>
          {dated ? <p className="mt-2 text-[0.78rem] text-ink-3">Uses the date range in the header (at most 92 days).</p> : null}
          <Block s={list} h="h-60" className="mt-3">
            {d => (
              <>
                <ul className="divide-y divide-line">
                  {d.items.map(t => (
                    <li key={t.id}>
                      <button onClick={() => router.replace(`/storage/transfer?task=${t.id}`)} className={cn('w-full px-2 py-3 text-left', t.id === selected ? 'bg-orange-soft/40' : 'hover:bg-surface-2')}>
                        <span className="flex items-center gap-2">
                          <b className="font-mono text-[0.86rem]">{t.taskNo}</b>
                          <span className="ml-auto text-[0.76rem] text-ink-2">{label(t.status)}</span>
                        </span>
                        <span className="block text-[0.84rem]">
                          {t.product.name ?? '—'} · {t.batch.batchNo ?? '—'}
                        </span>
                        <span className="text-[0.78rem] text-ink-2">
                          {t.sourceBin?.code ?? '—'} → {t.destBin?.code ?? '—'} · {nf(t.qty)} · {timeText(t.createdAt)}
                        </span>
                      </button>
                    </li>
                  ))}
                  {!d.items.length ? <li className="py-8 text-center text-ink-3">No transfers.</li> : null}
                </ul>
                <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={setLimit} rowsShown={d.items.length} />
              </>
            )}
          </Block>
        </section>
        <div>
          {selected ? (
            <Block s={detail} h="h-80">
              {t => (t ? <MoveFlow kind="BIN_TRANSFER" t={t} canMove={can('floor.move')} reload={reload} /> : null)}
            </Block>
          ) : (
            <p className={cn(storageCard, 'py-12 text-center text-ink-3')}>Pick a transfer, or start a new one.</p>
          )}
        </div>
      </div>
      {create && grid.data ? <TransferModal grid={grid.data} onClose={() => setCreate(false)} onDone={reload} /> : null}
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
