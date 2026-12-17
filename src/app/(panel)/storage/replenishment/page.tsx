'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {Plus} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, PickWarehouse, label, nf, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {MoveFlow} from '@/components/storage/MoveFlow';
import {StorageHeader, primaryBtn, storageCard} from '@/components/storage/StorageParts';
import {Pager} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {replenishmentRepository as R, type MoveTask} from '@/repositories/binTransfer.repository';
import {gridBins, storageRepository} from '@/repositories/storage.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

type View = 'OPEN_ALL' | 'DONE' | 'CANCELLED';

/** W8.10 "Replenishment Move" on replenishment/tasks (02.103–02.107): pick face ← reserve, RP-. */
function ReplenishmentView() {
  const router = useRouter();
  const taskId = useSearchParams().get('task');
  const {warehouseId} = useDashScope();
  const can = useCan();
  const [view, setView] = useState<View>('OPEN_ALL');
  const [rows, setRows] = useState<MoveTask[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [tick, setTick] = useState(0);
  const [create, setCreate] = useState(false);
  const list = useLoad(
    async sig => {
      const p = await R.list({warehouseId, status: view}, undefined, {signal: sig});
      setRows(p.items);
      setCursor(p.meta.nextCursor ?? null);
      return p;
    },
    [warehouseId, view, tick],
  );
  const loadMore = async () => {
    if (!cursor) return;
    setMore(true);
    try {
      const p = await R.list({warehouseId, status: view}, cursor);
      setRows(r => [...r, ...p.items]);
      setCursor(p.meta.nextCursor ?? null);
    } catch (e) {
      toast.error('Could not load more', errorMessage(e));
    } finally {
      setMore(false);
    }
  };
  const selected = taskId ?? rows[0]?.id ?? null;
  const detail = useLoad(sig => (selected ? R.get(selected, {signal: sig}) : Promise.resolve(null)), [selected, tick]);
  const reload = () => setTick(t => t + 1);

  return (
    <div className="space-y-5">
      <StorageHeader
        page="Replenishment Move"
        title="Replenishment Move"
        sub="Refill pick faces from reserve stock (FEFO source). Tasks are also raised when a pick face drops below its minimum."
        code="W8.10"
        action={
          can('floor.move') && warehouseId ? (
            <button onClick={() => setCreate(true)} className={primaryBtn}>
              <Plus size={16} /> New replenishment
            </button>
          ) : null
        }
      />
      <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)] [&>*]:min-w-0">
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
          <Block s={list} h="h-60" className="mt-3">
            {() => (
              <ul className="mt-3 divide-y divide-line">
                {rows.map(t => (
                  <li key={t.id}>
                    <button onClick={() => router.replace(`/storage/replenishment?task=${t.id}`)} className={cn('w-full px-2 py-3 text-left', t.id === selected ? 'bg-orange-soft/40' : 'hover:bg-surface-2')}>
                      <span className="flex items-center gap-2">
                        <b className="font-mono text-[0.86rem]">{t.taskNo}</b>
                        <span className="ml-auto text-[0.76rem] text-ink-2">{label(t.status)}</span>
                      </span>
                      <span className="block text-[0.84rem]">{t.product.name ?? '—'}</span>
                      <span className="text-[0.78rem] text-ink-2">
                        {t.sourceBin?.code ?? '—'} → {t.destBin?.code ?? '—'} · {nf(t.qty)}
                      </span>
                    </button>
                  </li>
                ))}
                {!rows.length ? <li className="py-8 text-center text-ink-3">{view === 'OPEN_ALL' ? 'No open replenishment tasks — every pick face is above its minimum.' : 'Nothing here.'}</li> : null}
              </ul>
            )}
          </Block>
          <Pager meta={{nextCursor: cursor}} page={1} limit={20} onLoadMore={loadMore} loading={more} rowsShown={rows.length} />
        </section>
        <div>
          {selected ? (
            <Block s={detail} h="h-80">
              {t => (t ? <MoveFlow kind="REPLENISH" t={t} canMove={can('floor.move')} reload={reload} /> : null)}
            </Block>
          ) : (
            <p className={cn(storageCard, 'py-12 text-center text-ink-3')}>Pick a task.</p>
          )}
        </div>
      </div>
      {!warehouseId ? <PickWarehouse what="Creating replenishment tasks" /> : null}
      {create && warehouseId ? <CreateReplenish warehouseId={warehouseId} onClose={() => setCreate(false)} onDone={id => (setCreate(false), reload(), router.replace(`/storage/replenishment?task=${id}`))} /> : null}
    </div>
  );
}

function CreateReplenish({warehouseId, onClose, onDone}: {warehouseId: string; onClose: () => void; onDone: (id: string) => void}) {
  const grid = useLoad(sig => storageRepository.grid({warehouseId}, {signal: sig}), [warehouseId]);
  const [dest, setDest] = useState('');
  const [qty, setQty] = useState('');
  const write = useWrite();
  const faces = grid.data ? gridBins(grid.data).filter(b => b.binType === 'PICK_FACE' || b.binType === 'PICK') : [];
  const bins = faces.length ? faces : grid.data ? gridBins(grid.data) : [];
  const save = async () => {
    if (!dest) return;
    const r = await write.run(key => R.create({warehouseId, destBinId: dest, ...(qty ? {qty: Number(qty)} : {})}, key));
    if (r) {
      toast.success(`${r.taskNo} created`, `${nf(r.qty)} from ${r.sourceBin?.code ?? 'reserve'} to ${r.destBin?.code ?? 'pick face'}`);
      onDone(r.id);
    }
  };
  return (
    <FieldModal open title="New replenishment" sub="Source = FEFO reserve bin; quantity defaults to max − current. One open task per bin and SKU." primary="Create task" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')} disabled={!dest}>
      <FlowField label="Pick face (destination)" required>
        <select value={dest} onChange={e => setDest(e.target.value)} className={fieldCls} aria-label="Destination bin">
          <option value="">{grid.status === 'loading' ? 'Loading bins…' : 'Select bin'}</option>
          {bins.map(b => (
            <option key={b.id} value={b.id}>
              {b.code} · {b.zone.name} · {nf(b.usedUnits)}/{nf(b.maxUnits)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Quantity (optional)">
        <input value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="max − current" aria-label="Quantity" className={fieldCls} />
      </FlowField>
    </FieldModal>
  );
}

export default function ReplenishmentPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReplenishmentView />
    </Suspense>
  );
}
