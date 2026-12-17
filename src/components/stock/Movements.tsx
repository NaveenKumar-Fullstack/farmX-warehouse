'use client';
import Link from 'next/link';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText} from '@/components/dashboard/useDash';
import {Modal} from '@/components/ui/Modal';
import {Button} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {movementRepository, type Movement} from '@/repositories/inventory-batch.repository';
import {productHref, recordHref} from './StockShell';

/** Where a movement's reference document lives in the panel (refLink.type → page). */
export function refHref(r: Movement['refLink']): string | null {
  if (!r) return null;
  const q = encodeURIComponent(r.no ?? r.id);
  const map: Record<string, string> = {
    RECEIPT: `/inbound/grn-queue?q=${q}`,
    GRN: `/inbound/grn-queue?q=${q}`,
    PUTAWAY: `/put-away?task=${encodeURIComponent(r.id)}`,
    BIN_TRANSFER: '/in-stock/transfer',
    REPLENISHMENT: '/storage/replenishment',
    ADJUSTMENT: '/in-stock/adjustment',
  };
  return map[r.type] ?? null;
}

const qtyText = (m: Pick<Movement, 'quantity' | 'signed'>) => (m.signed && m.quantity > 0 ? `+${nf(m.quantity)}` : nf(m.quantity));

/** Movement ledger table (Stock Movement page, Product Stock Details, batch history). */
export function MovementTable({rows, onDetails}: {rows: Movement[]; onDetails: (m: Movement) => void}) {
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full min-w-[980px] text-left text-[0.9rem]">
        <thead className="bg-surface-2 text-[0.84rem] font-semibold">
          <tr>
            {['Date & time', 'Movement', 'SKU', 'Batch', 'From', 'To', 'Quantity', 'Reference', 'Action'].map(h => (
              <th key={h} className="px-3 py-3 first:pl-7 last:pr-7">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(m => {
            const href = refHref(m.refLink);
            return (
              <tr key={m.id} className="hover:bg-surface-2">
                <td className="px-3 py-3.5 pl-7 whitespace-nowrap">{timeText(m.at)}</td>
                <td className="px-3 py-3.5">{m.movement || label(m.type)}</td>
                <td className="px-3 py-3.5 font-mono text-[0.82rem]">{m.sku ?? '—'}</td>
                <td className="px-3 py-3.5 font-mono text-[0.82rem]">{m.batchNo ?? '—'}</td>
                <td className="px-3 py-3.5 text-[0.84rem]">{m.source.label ?? '—'}</td>
                <td className="px-3 py-3.5 text-[0.84rem]">{m.destination.label ?? '—'}</td>
                <td className={cn('px-3 py-3.5 font-semibold', m.signed ? (m.quantity < 0 ? 'text-red' : 'text-[#0f8a5f] dark:text-green') : undefined)}>{qtyText(m)}</td>
                <td className="px-3 py-3.5 font-mono text-[0.82rem]">
                  {href ? (
                    <Link href={href} className="text-brand hover:underline">
                      {m.refNo ?? m.reference ?? m.refLink?.no}
                    </Link>
                  ) : (
                    (m.refNo ?? m.reference ?? '—')
                  )}
                </td>
                <td className="px-3 py-3.5 pr-7">
                  <button onClick={() => onDetails(m)} className="font-medium text-[#0f8a5f] hover:underline dark:text-green">
                    Details
                  </button>
                </td>
              </tr>
            );
          })}
          {!rows.length ? (
            <tr>
              <td colSpan={9} className="py-10 text-center text-ink-2">
                No movements match your selection.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

/** Movement details (GET stock/movements/{id}). */
export function MovementDetails({id, onClose}: {id: string | null; onClose: () => void}) {
  return (
    <Modal open={!!id} onClose={onClose} label="Movement details" className="max-w-lg p-6">
      {id ? <MovementBody id={id} onClose={onClose} /> : null}
    </Modal>
  );
}

function MovementBody({id, onClose}: {id: string; onClose: () => void}) {
  const res = useLoad(sig => movementRepository.get(id, {signal: sig}), [id]);
  return (
    <Block s={res} h="h-64">
      {m => {
        const href = refHref(m.refLink);
        return (
          <>
            <p className="text-[1.15rem] font-semibold">
              {m.movement || label(m.type)} · <span className={m.signed && m.quantity < 0 ? 'text-red' : 'text-green'}>{qtyText(m)}</span> packs
            </p>
            <dl className="mt-4 space-y-2.5 text-[0.9rem]">
              {(
                [
                  ['Date & time', timeText(m.at)],
                  ['Product', m.product ? `${m.product} (${m.sku ?? '—'})` : (m.sku ?? '—')],
                  ['Batch', m.batchNo ?? '—'],
                  ['Warehouse', m.warehouse.name ?? m.warehouse.code ?? '—'],
                  ['From', m.source.label ?? '—'],
                  ['To', m.destination.label ?? '—'],
                  ['Status', m.fromStatus || m.toStatus ? `${label(m.fromStatus) || '—'} → ${label(m.toStatus) || '—'}` : '—'],
                  ['Sellable change', nf(m.sellableDelta)],
                  ['Damaged change', nf(m.damagedDelta)],
                  ['Owner', label(m.ownerType)],
                  ['Reason', m.reason ?? '—'],
                  ['Reference', m.refNo ?? m.reference ?? '—'],
                  ['Recorded by', m.actor.name ?? m.actorName ?? '—'],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-line pb-2">
                  <dt className="text-ink-2">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              {m.variantId ? (
                <Button variant="outline" href={productHref(m.variantId)}>
                  Open product
                </Button>
              ) : null}
              {href ? (
                <Button variant="outline" href={href}>
                  Open document
                </Button>
              ) : null}
              {m.batchId ? <Button href={recordHref(m.batchId)}>Open batch</Button> : null}
            </div>
          </>
        );
      }}
    </Block>
  );
}
