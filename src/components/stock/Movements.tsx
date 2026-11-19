'use client';
import {Modal} from '@/components/ui/Modal';
import {Button} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import type {StockMovement} from '@/types';
import {recordHref} from './StockShell';

/** Movement table, also used on Product Stock Details. */
export function MovementTable({rows, onDetails}: {rows: StockMovement[]; onDetails: (m: StockMovement) => void}) {
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full min-w-[900px] text-left text-[0.9rem]">
        <thead className="bg-surface-2 text-[0.84rem] font-semibold">
          <tr>
            <th className="px-3 py-3 pl-7">Date &amp; time</th>
            <th className="px-3 py-3">Movement</th>
            <th className="px-3 py-3">SKU</th>
            <th className="px-3 py-3">Batch</th>
            <th className="px-3 py-3">Warehouse</th>
            <th className="px-3 py-3">Quantity</th>
            <th className="px-3 py-3">Reference</th>
            <th className="px-3 py-3 pr-7">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(m => (
            <tr key={m.id} className="hover:bg-surface-2">
              <td className="px-3 py-3.5 pl-7 whitespace-nowrap">{m.at}</td>
              <td className="px-3 py-3.5">{m.type}</td>
              <td className="px-3 py-3.5">{m.sku}</td>
              <td className="px-3 py-3.5">{m.batch}</td>
              <td className="px-3 py-3.5">{m.warehouse}</td>
              <td className={cn('px-3 py-3.5 font-semibold', m.qty < 0 ? 'text-red' : 'text-[#0f8a5f] dark:text-green')}>
                {m.qty > 0 ? '+' : ''}
                {fmt(m.qty)}
              </td>
              <td className="px-3 py-3.5">{m.ref}</td>
              <td className="px-3 py-3.5 pr-7">
                <button onClick={() => onDetails(m)} className="font-medium text-[#0f8a5f] hover:underline dark:text-green">
                  Details
                </button>
              </td>
            </tr>
          ))}
          {!rows.length ? (
            <tr>
              <td colSpan={8} className="py-10 text-center text-ink-2">
                No movements match your selection.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

export function MovementDetails({m, onClose}: {m: StockMovement | null; onClose: () => void}) {
  return (
    <Modal open={!!m} onClose={onClose} label="Movement details" className="max-w-md p-6">
      {m ? (
        <>
          <p className="text-[1.15rem] font-semibold">
            {m.type} · <span className={m.qty < 0 ? 'text-red' : 'text-green'}>{m.qty > 0 ? `+${m.qty}` : m.qty}</span> packs
          </p>
          <dl className="mt-4 space-y-2.5 text-[0.9rem]">
            {(
              [
                ['Date & time', m.at],
                ['Product', `${m.product} (${m.sku})`],
                ['Batch', m.batch],
                ['Warehouse', m.warehouse],
                ['Reference', m.ref],
                ['Recorded by', m.by],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-line pb-2">
                <dt className="text-ink-2">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button href={recordHref(m.recordId)}>Open batch</Button>
          </div>
        </>
      ) : null}
    </Modal>
  );
}
