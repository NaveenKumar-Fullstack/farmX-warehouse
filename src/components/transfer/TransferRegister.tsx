'use client';
import {useState, type ReactNode} from 'react';
import {Search} from 'lucide-react';
import {HistoryTable, StatusTabs, TimelineLoader, useTransfers, useTrScope, whText} from '@/components/transfer/TransferFlow';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {TRANSFER_TYPES, type TransferRow, type TransferStatus} from '@/repositories/transfer.repository';

const sel = 'h-8 rounded-lg border border-line bg-surface px-2 text-[0.76rem] outline-none focus:border-brand';

/** W12.05 / W12.07 register: status tabs, direction, type and TR search go to the server; keyset Load more; row → timeline. */
export function TransferRegister({tabs, empty, action, extra}: {tabs: readonly {key: TransferStatus; label: string}[]; empty: string; action?: (t: TransferRow, reload: () => void) => ReactNode; extra?: (t: TransferRow) => ReactNode}) {
  const {warehouseId} = useTrScope();
  const [status, setStatus] = useState<TransferStatus | ''>(tabs[0]!.key);
  const [direction, setDirection] = useState<'' | 'in' | 'out'>('');
  const [type, setType] = useState('');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<TransferRow | null>(null);
  const list = useTransfers({warehouseId, status: status || undefined, direction: direction || undefined, type: type || undefined, q: q || undefined});
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <StatusTabs tabs={tabs} value={status} onChange={setStatus} />
        <span className="flex-1" />
        {warehouseId ? (
          <select aria-label="Direction" value={direction} onChange={e => setDirection(e.target.value as typeof direction)} className={sel}>
            <option value="">In & out</option>
            <option value="in">Inbound</option>
            <option value="out">Outbound</option>
          </select>
        ) : null}
        <select aria-label="Type" value={type} onChange={e => setType(e.target.value)} className={sel}>
          <option value="">All types</option>
          {TRANSFER_TYPES.map(t => (
            <option key={t} value={t}>
              {t.charAt(0) + t.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
        <form onSubmit={e => (e.preventDefault(), setQ(text.trim()))} className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2">
          <Search size={13} className="text-ink-3" />
          <input value={text} maxLength={20} onChange={e => setText(e.target.value)} placeholder="TR number" aria-label="Search transfer number" className="h-8 w-28 bg-transparent text-[0.78rem] outline-none" />
        </form>
      </div>
      {list.status === 'error' && !list.items.length ? (
        <ApiErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <HistoryTable rows={list.items} empty={list.status === 'loading' ? 'Loading…' : empty} onOpen={setOpen} action={action ? t => action(t, list.reload) : undefined} />
      )}
      <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
      <Modal open={!!open} onClose={() => setOpen(null)} label="Transfer timeline" className="max-w-[760px]">
        <div className="thin-scroll max-h-[90vh] overflow-y-auto p-6">
          <h2 className="mb-1 text-[1.2rem] font-semibold">{open?.trNo} timeline</h2>
          <p className="mb-4 text-[0.8rem] text-ink-2">
            {whText(open?.source)} → {whText(open?.destination)}
          </p>
          {open && extra ? <div className="mb-4">{extra(open)}</div> : null}
          {open ? <TimelineLoader id={open.id} /> : null}
        </div>
      </Modal>
    </>
  );
}
