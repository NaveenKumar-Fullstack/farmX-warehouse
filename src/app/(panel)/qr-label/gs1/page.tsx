'use client';
import {useEffect, useMemo, useState} from 'react';
import {Barcode, MoreHorizontal, PackagePlus} from 'lucide-react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {ConfirmDialog} from '@/components/gate/GateDialogs';
import {MiniPager, SampleFooter} from '@/components/inbound/InboundParts';
import {QR_FOOTER, QrHeader, QrTabs, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {useClickAway} from '@/components/ui/Dropdown';
import {Badge, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {Gs1Mapping} from '@/mocks/qr.mock';
import {qrRepository} from '@/repositories/qr.repository';
import {toast} from '@/store';

const PAGE = 6;
const dmy = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});
const blank = {barcode: '', gs1: '', sku: '', batch: '', validFrom: new Date().toISOString().slice(0, 10)};

/** Bar glyph derived from the digits (visual cue only; the number beside it is the value). */
function Bars({code}: {code: string}) {
  return (
    <svg viewBox="0 0 58 22" className="h-6 w-14 shrink-0 text-ink" aria-hidden>
      {code.split('').map((ch, i) => {
        const w = (Number(ch) % 3) + 1;
        return <rect key={i} x={i * 4.3} y={0} width={w} height={22} fill="currentColor" />;
      })}
    </svg>
  );
}

function RowMenu({m, onDeactivate, onCopy}: {m: Gs1Mapping; onDeactivate: () => void; onCopy: () => void}) {
  const [open, setOpen] = useState(false);
  const ref = useClickAway<HTMLDivElement>(open, () => setOpen(false));
  return (
    <div ref={ref} className="relative inline-block">
      <button onClick={() => setOpen(o => !o)} aria-label={`Actions for ${m.barcode}`} aria-expanded={open} className="grid size-8 place-items-center rounded-md text-ink-2 hover:bg-muted hover:text-ink">
        <MoreHorizontal size={18} />
      </button>
      {open ? (
        <div className="pop-in absolute right-0 z-20 mt-1 w-44 rounded-xl border border-line bg-surface p-1 text-left shadow-pop">
          <button onClick={() => (setOpen(false), onCopy())} className="w-full rounded-lg px-3 py-2 text-[0.86rem] hover:bg-muted">
            Copy GS1 code
          </button>
          {m.status === 'Active' ? (
            <button onClick={() => (setOpen(false), onDeactivate())} className="w-full rounded-lg px-3 py-2 text-[0.86rem] text-red hover:bg-red-soft">
              Deactivate mapping
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Figma W7.08 "Vendor Barcode / GS1 Mapping". */
export default function Gs1Page() {
  const res = useResource(qrRepository.gs1);
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<typeof blank | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [off, setOff] = useState<Gs1Mapping | null>(null);
  const items = useMemo(() => res.data?.items ?? [], [res.data]);
  const rows = items.filter(m => (tab === 'active' ? m.status === 'Active' : m.status === 'Inactive'));
  useEffect(() => setPage(1), [tab]);

  if (res.status === 'error' && !res.data) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const active = items.filter(m => m.status === 'Active').length;

  const add = async () => {
    if (!form) return;
    setBusy(true);
    setErr('');
    try {
      const m = await qrRepository.addGs1(form);
      setForm(null);
      setTab('active');
      res.retry();
      toast.success('Mapping added', `${m.barcode} → ${m.sku} · ${m.batch}`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rise space-y-5">
      <QrHeader icon={Barcode} title="Vendor Barcode / GS1 Mapping" crumb="Barcode / GS1 Mapping" subtitle="Map vendor barcodes and GS1 codes to FarmX SKU, batch and QR.">
        <button onClick={() => (setForm({...blank, sku: res.data!.skus[0]!.sku}), setErr(''))} className={qrPrimary}>
          <PackagePlus size={16} /> Add Mapping
        </button>
      </QrHeader>

      <section className={cn(qrCard, 'space-y-4 p-4')}>
        <QrTabs
          tabs={[
            {id: 'active', label: 'Active Mappings', count: active},
            {id: 'history', label: 'History'},
          ]}
          value={tab}
          onChange={setTab}
        />
        <div className="overflow-hidden rounded-xl border border-line">
          {shown.length ? (
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-[0.88rem]">
                <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                  <tr>
                    <th className="px-4 py-3.5">Vendor Barcode</th>
                    <th className="px-3 py-3.5">GS1 Code</th>
                    <th className="px-3 py-3.5">FarmX SKU</th>
                    <th className="px-3 py-3.5">Product</th>
                    <th className="px-3 py-3.5">Batch</th>
                    <th className="px-3 py-3.5">{tab === 'active' ? 'Valid From' : 'Valid Period'}</th>
                    <th className="px-3 py-3.5">Status</th>
                    <th className="px-3 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shown.map(m => (
                    <tr key={m.id} className="hover:bg-surface-2">
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-3 font-mono text-[0.8rem]">
                          <Bars code={m.barcode} /> {m.barcode}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-mono">{m.gs1}</td>
                      <td className="px-3 py-3 font-mono">{m.sku}</td>
                      <td className="px-3 py-3 font-semibold">{m.product}</td>
                      <td className="px-3 py-3 font-mono">{m.batch}</td>
                      <td className="px-3 py-3">{tab === 'active' ? dmy(m.validFrom) : `${dmy(m.validFrom)} – ${m.endedOn ? dmy(m.endedOn) : ''}`}</td>
                      <td className="px-3 py-3">
                        <Badge tone={m.status === 'Active' ? 'green' : 'grey'}>{m.status}</Badge>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <RowMenu
                          m={m}
                          onDeactivate={() => setOff(m)}
                          onCopy={() =>
                            navigator.clipboard?.writeText(m.gs1).then(
                              () => toast.success('GS1 code copied', m.gs1),
                              () => toast.error('Copy failed', 'Clipboard is not available here.'),
                            )
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title={tab === 'active' ? 'No active mappings' : 'No past mappings'} body={tab === 'active' ? 'Add a vendor barcode to map it to a FarmX SKU.' : 'Deactivated mappings appear here.'} />
          )}
        </div>
        {rows.length > PAGE ? (
          <div className="flex items-center justify-between gap-3 text-[0.86rem] text-ink-2">
            <span>
              Showing {(page - 1) * PAGE + 1}–{Math.min(page * PAGE, rows.length)} of {rows.length}
            </span>
            <MiniPager page={page} pages={pages} onPage={setPage} />
          </div>
        ) : null}
      </section>
      <SampleFooter text={QR_FOOTER} />

      <FieldModal open={!!form} title="Add barcode mapping" sub="Link a vendor barcode and GS1 code to a FarmX SKU and batch." primary="Save mapping" onPrimary={add} onClose={() => setForm(null)} busy={busy} error={err}>
        {form ? (
          <>
            <FlowField label="Vendor barcode" required>
              <input value={form.barcode} onChange={e => setForm({...form, barcode: e.target.value.replace(/\D/g, '').slice(0, 14)})} inputMode="numeric" placeholder="8901234567890" aria-label="Vendor barcode" className={cn(fieldCls, 'font-mono')} />
            </FlowField>
            <FlowField label="GS1 code (GTIN-14)" required>
              <input value={form.gs1} onChange={e => setForm({...form, gs1: e.target.value.replace(/\D/g, '').slice(0, 14)})} inputMode="numeric" placeholder="08901234567897" aria-label="GS1 code" className={cn(fieldCls, 'font-mono')} />
            </FlowField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FlowField label="FarmX SKU" required>
                <select value={form.sku} onChange={e => setForm({...form, sku: e.target.value})} aria-label="FarmX SKU" className={fieldCls}>
                  {res.data.skus.map(s => (
                    <option key={s.sku} value={s.sku}>
                      {s.sku} · {s.product}
                    </option>
                  ))}
                </select>
              </FlowField>
              <FlowField label="Batch" required>
                <input value={form.batch} onChange={e => setForm({...form, batch: e.target.value.toUpperCase().slice(0, 16)})} placeholder="B2408" aria-label="Batch" className={cn(fieldCls, 'font-mono')} />
              </FlowField>
            </div>
            <FlowField label="Valid from">
              <input type="date" value={form.validFrom} onChange={e => setForm({...form, validFrom: e.target.value})} aria-label="Valid from" className={fieldCls} />
            </FlowField>
          </>
        ) : null}
      </FieldModal>
      <ConfirmDialog
        open={!!off}
        busy={busy}
        title={`Deactivate ${off?.barcode ?? ''}?`}
        body={`Scans of this barcode will no longer resolve to ${off?.sku ?? ''} · ${off?.batch ?? ''}. The mapping moves to History.`}
        onCancel={() => setOff(null)}
        onConfirm={async () => {
          if (!off) return;
          setBusy(true);
          try {
            await qrRepository.deactivateGs1(off.id);
            toast.success('Mapping deactivated', off.barcode);
            setOff(null);
            res.retry();
          } catch (e) {
            toast.error('Not deactivated', (e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
