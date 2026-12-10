'use client';
import {useEffect, useRef, useState, type FormEvent, type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {AlertTriangle, ArrowRight, Box, Camera, Check, CircleCheck, Clock, Grid3x3, Info, Layers, MoreVertical, Package, ScanLine, Snowflake, Wine, X} from 'lucide-react';
import {PCard, PCheck, PickHeader, PickTabs, PP, PTag, Thumb, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {pickVerifyRepository as repo, type VerifyPayload, type VerifyState} from '@/repositories/pickpack-verify.repository';
import type {CartonId} from '@/mocks/pickpack-verify.mock';

export default function PickVerifyPage() {
  const res = useResource(repo.verify);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Pick Quantity Verification" title="Pick Quantity Verification" subtitle="Verify the correct SKU, QR code, manufacturer, batch and assigned pallet." noToday />
      <PickTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !res.data ? <PageSkeleton /> : <Verify data={res.data} />}
    </div>
  );
}

const CARTON_ICON: Record<string, ReactNode> = {carton: <Box size={26} />, crate: <Grid3x3 size={26} />, insulated: <Snowflake size={26} />};
const RECO: Record<string, {head: string; name: string; dims: string; capacity: string}> = {
  carton: {head: 'Carton', name: 'Medium Carton (M)', dims: 'L 40 cm × W 30 cm × H 30 cm', capacity: 'Capacity: up to 100 vials / 25 kg'},
  crate: {head: 'Crate', name: 'Plastic Crate (L)', dims: 'L 60 cm × W 40 cm × H 32 cm', capacity: 'Capacity: up to 40 kg (bulk / heavy)'},
  insulated: {head: 'Insulated Box', name: 'Insulated Box (M)', dims: 'L 40 cm × W 30 cm × H 28 cm', capacity: 'Capacity: up to 80 vials / 2–8°C for 48 h'},
};
const FLAG_ICON: Record<string, ReactNode> = {fragile: <Wine size={15} />, cold: <Snowflake size={15} />, standard: <Clock size={15} />};

type LastScan = {ok: true; sku: string; barcode: string} | {ok: false; code: string};

function Verify({data}: {data: VerifyPayload}) {
  const router = useRouter();
  const [st, setSt] = useState<VerifyState>(data.state);
  const [code, setCode] = useState('');
  const [last, setLast] = useState<LastScan>({ok: true, ...data.lastScan});
  const [menu, setMenu] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menu]);

  const items = data.items.map(i => ({...i, scanned: st.scanned[i.sku] ?? 0}));
  const carton = st.cartonId;
  const flags = data.flags.map((f, i) => ({...f, on: st.flags[i] ?? f.on}));
  const materials = data.materials.map((m, i) => ({...m, on: st.materials[i] ?? m.on}));
  const matched = items.filter(i => i.scanned === i.required).length;
  const mismatch = items.length - matched;
  const firstMismatch = items.find(i => i.scanned !== i.required);

  /** Updates local state and persists it (sessionStorage in mock mode). */
  const commit = (next: VerifyState) => {
    setSt(next);
    repo.saveVerify(next).catch((e: Error) => toast.error('Could not save', e.message));
  };
  const setCarton = (id: CartonId) => commit({...st, cartonId: id, confirmed: false});
  const toggleFlag = (i: number, v: boolean) => commit({...st, flags: flags.map((f, j) => (j === i ? v : f.on))});
  const toggleMaterial = (i: number, v: boolean) => commit({...st, materials: materials.map((m, j) => (j === i ? v : m.on))});
  const setScanned = (sku: string, n: number) => commit({...st, scanned: {...st.scanned, [sku]: n}, confirmed: false});

  const scan = async (raw: string) => {
    if (!raw.trim() || scanning) return;
    setScanning(true);
    try {
      const r = await repo.scan(raw, st);
      setSt(r.state);
      setLast({ok: true, sku: r.item.sku, barcode: r.item.barcode});
      if (!r.added) toast.error('Over-scan blocked', `${r.item.sku} already has ${r.item.required} ${r.item.unit} scanned.`);
    } catch (e) {
      setLast({ok: false, code: raw.trim()});
      toast.error('Barcode not recognised', (e as Error).message);
    } finally {
      setScanning(false);
    }
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void scan(code);
    setCode('');
  };

  const confirm = async () => {
    setBusy(true);
    try {
      setSt(await repo.saveVerify({...st, confirmed: true}));
      if (mismatch) toast.info('Items confirmed with mismatch', `${mismatch} line${mismatch > 1 ? 's' : ''} flagged for review.`);
      else toast.success('Items confirmed', `All ${items.length} lines verified for ${data.order}.`);
    } catch (e) {
      toast.error('Could not confirm items', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const rules = data.rules.map(r => (r.id === 'cold' ? {...r, ok: carton === 'insulated'} : r));
  const reco = RECO[carton] ?? RECO.carton;

  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {/* ---------- Item verification ---------- */}
        <PCard title="Item Verification (Scan & Match)" sub="Scan each item barcode to verify SKU and quantity.">
          <div className="-mt-1 mb-4 flex flex-wrap gap-2">
            <PTag tone="orange">Order: {data.order}</PTag>
            <PTag tone="grey" className="text-ink">
              Task: {data.task}
            </PTag>
          </div>

          {last.ok ? (
            <div className="flex items-center gap-3 rounded-2xl border border-green/30 bg-green-soft px-4 py-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#16a36a] text-white">
                <Check size={18} strokeWidth={3} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[0.88rem] font-semibold">Barcode Scanned &amp; Confirmed</p>
                <p className="text-[0.8rem] text-ink-2">
                  SKU {last.sku} <span className="mx-1 text-ink-3">|</span> Barcode {last.barcode}
                </p>
              </div>
              <PTag tone="green" check>
                Match
              </PTag>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-red/30 bg-red-soft px-4 py-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-red text-white">
                <X size={18} strokeWidth={3} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[0.88rem] font-semibold">Barcode Not Recognised</p>
                <p className="truncate text-[0.8rem] text-ink-2">Scanned {last.code} — not part of this order</p>
              </div>
              <PTag tone="red">No Match</PTag>
            </div>
          )}

          <form onSubmit={onSubmit} className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2 focus-within:border-brand">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">
              <ScanLine size={16} />
            </span>
            <input
              ref={inputRef}
              value={code}
              onChange={e => setCode(e.target.value)}
              aria-label="Scan item barcode"
              placeholder="Scan item barcode (SKU / EAN / QR)"
              className="h-9 min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none placeholder:text-ink-3"
            />
            <button
              type="button"
              aria-label="Simulate camera scan of the next pending item"
              title="Camera scan (scans next pending item)"
              onClick={() => {
                const next = items.find(i => i.scanned < i.required);
                if (next) void scan(next.barcode);
                else toast.info('Nothing pending', 'All items are fully scanned.');
                inputRef.current?.focus();
              }}
              className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-muted hover:text-brand">
              <Camera size={16} />
            </button>
          </form>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Kpi label="Items Verified" value={`${matched} / ${items.length}`} icon={<Package size={14} />} tone="orange" />
            <Kpi label="Matched" value={matched} icon={<Check size={14} strokeWidth={3} />} tone="green" />
            <Kpi label="Mismatch" value={mismatch} icon={<span className="text-[0.85rem] font-bold">!</span>} tone="orange" />
            <Kpi label="Total Qty" value={data.totalQty} icon={<Package size={14} />} tone="orange" />
          </div>

          <div className="mt-4 -mx-5 overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-[0.84rem]">
              <thead>
                <tr className="text-[0.78rem] font-semibold text-ink-2">
                  <th className="py-3 pr-2 pl-5 text-center font-semibold">#</th>
                  <th className="px-2 py-3 font-semibold">
                    Item (SKU &amp;
                    <br />
                    Description)
                  </th>
                  <th className="px-2 py-3 font-semibold">
                    Required
                    <br />
                    Qty
                  </th>
                  <th className="px-2 py-3 font-semibold">
                    Scanned
                    <br />
                    Qty
                  </th>
                  <th className="px-2 py-3 font-semibold">Status</th>
                  <th className="w-8 pr-5" />
                </tr>
              </thead>
              <tbody>
                {items.map((it, i) => {
                  const ok = it.scanned === it.required;
                  return (
                    <tr key={it.sku} className={cn('border-t border-line', !ok && 'bg-red-soft')}>
                      <td className="py-3.5 pr-2 pl-5 text-center font-medium">{i + 1}</td>
                      <td className="px-2 py-3.5">
                        <div className="flex items-center gap-3">
                          <Thumb emoji={it.emoji} size="sm" />
                          <div className="min-w-0">
                            <p className="font-bold">{it.sku}</p>
                            <p className="text-[0.78rem] text-ink-2">{it.name}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-3.5 whitespace-nowrap">
                        {it.required} {it.unit}
                      </td>
                      <td className={cn('px-2 py-3.5 whitespace-nowrap', !ok && 'font-semibold text-red')}>
                        {it.scanned} {it.unit}
                      </td>
                      <td className="px-2 py-3.5">
                        {ok ? (
                          <PTag tone="green" check>
                            Match
                          </PTag>
                        ) : (
                          <PTag tone="red">
                            <X size={11} strokeWidth={3} /> Mismatch
                          </PTag>
                        )}
                      </td>
                      <td className="relative pr-5">
                        <button
                          type="button"
                          aria-label={`Actions for ${it.sku}`}
                          onClick={e => {
                            e.stopPropagation();
                            setMenu(m => (m === it.sku ? null : it.sku));
                          }}
                          className="grid size-7 place-items-center rounded-md text-ink-3 hover:bg-muted hover:text-ink">
                          <MoreVertical size={15} />
                        </button>
                        {menu === it.sku ? (
                          <div className="absolute top-full right-4 z-20 w-44 overflow-hidden rounded-xl border border-line bg-surface py-1 text-[0.82rem] shadow-pop">
                            <button type="button" className="block w-full px-3 py-2 text-left hover:bg-muted" onClick={() => setScanned(it.sku, it.required)}>
                              Mark fully scanned
                            </button>
                            <button type="button" className="block w-full px-3 py-2 text-left hover:bg-muted" onClick={() => setScanned(it.sku, Math.max(0, it.scanned - 1))}>
                              Undo last scan
                            </button>
                            <button type="button" className="block w-full px-3 py-2 text-left text-red hover:bg-muted" onClick={() => setScanned(it.sku, 0)}>
                              Reset count
                            </button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {firstMismatch ? (
            <div role="status" className="mt-4 flex gap-3 rounded-2xl border border-brand/30 bg-orange-soft px-4 py-3.5 text-[0.84rem]">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-brand" />
              <div>
                <p className="font-semibold text-[#c2410c] dark:text-brand">
                  Quantity mismatch for {firstMismatch.sku}. Required: {firstMismatch.required} {firstMismatch.unit}, Scanned: {firstMismatch.scanned} {firstMismatch.unit}.
                </p>
                <p className="mt-1 text-brand">
                  {firstMismatch.scanned < firstMismatch.required
                    ? `Scan remaining ${firstMismatch.required - firstMismatch.scanned} ${firstMismatch.unit.toLowerCase()} or review picking.`
                    : 'Remove the extra units or review picking.'}
                  {mismatch > 1 ? ` (+${mismatch - 1} more line${mismatch > 2 ? 's' : ''} mismatched)` : ''}
                </p>
              </div>
            </div>
          ) : (
            <div role="status" className="mt-4 flex items-center gap-3 rounded-2xl border border-green/30 bg-green-soft px-4 py-3.5 text-[0.84rem] font-semibold text-[#128a5c] dark:text-green">
              <CircleCheck size={18} className="shrink-0" /> All {items.length} lines match the required quantity.
            </div>
          )}
        </PCard>

        {/* ---------- Carton / crate selection ---------- */}
        <PCard title="Carton / Crate Selection & Packaging" sub="Choose the correct packaging based on item type, quantity and handling rules.">
          <div role="radiogroup" aria-label="Carton type" className="grid grid-cols-3 gap-3">
            {data.cartons.map(c => {
              const on = carton === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setCarton(c.id)}
                  className={cn('relative flex flex-col items-center rounded-2xl border px-2 py-4 text-center transition', on ? 'border-brand bg-orange-soft/60 ring-1 ring-brand' : 'border-line bg-surface hover:border-brand/50')}>
                  {on ? (
                    <span className="absolute top-2 right-2 grid size-4 place-items-center rounded-full bg-brand text-white">
                      <Check size={10} strokeWidth={3.5} />
                    </span>
                  ) : null}
                  <span className="text-brand">{CARTON_ICON[c.id]}</span>
                  <span className="mt-2 text-[0.86rem] font-bold">{c.label}</span>
                  <span className="mt-0.5 text-[0.72rem] text-ink-3">{c.note}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-4">
              <div className="rounded-2xl border border-line p-4">
                <p className="flex items-start gap-2 text-[0.86rem] font-bold">
                  <CircleCheck size={15} className="mt-0.5 shrink-0 text-brand" /> Packaging Rules (Auto-Checked)
                </p>
                <ul className="mt-3 space-y-2.5">
                  {rules.map(r => (
                    <li key={r.label} className="flex items-start gap-2.5 text-[0.8rem] text-ink-2">
                      {r.ok ? (
                        <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-[#16a36a] text-white">
                          <Check size={10} strokeWidth={3.5} />
                        </span>
                      ) : (
                        <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-[#fff1c9] text-[0.66rem] font-bold text-[#d99a06]">!</span>
                      )}
                      {r.label}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-line p-4">
                <p className="flex items-center gap-2 text-[0.86rem] font-bold">
                  <AlertTriangle size={15} className="text-brand" /> Handling Flags
                </p>
                <div className="mt-3 space-y-2">
                  {flags.map((f, i) => (
                    <button
                      key={f.id}
                      type="button"
                      role="checkbox"
                      aria-checked={f.on}
                      onClick={() => toggleFlag(i, !f.on)}
                      className={cn('flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-[0.84rem] transition', f.on ? 'border-brand/40 bg-orange-soft font-semibold text-brand' : 'border-line text-ink-2 hover:border-brand/40')}>
                      {FLAG_ICON[f.id]}
                      <span className="flex-1">{f.label}</span>
                      <span className={cn('grid size-[18px] shrink-0 place-items-center rounded-[5px] border', f.on ? 'border-brand bg-brand text-white' : 'border-line-strong bg-surface')}>{f.on ? <Check size={12} strokeWidth={3} /> : null}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-line p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[0.86rem] font-bold">{reco.head}</p>
                  {carton === data.cartonId ? (
                    <PTag tone="green" check>
                      Recommended
                    </PTag>
                  ) : (
                    <PTag tone="grey">Alternative</PTag>
                  )}
                </div>
                <div className="mt-3 flex items-center gap-3 rounded-xl bg-muted/60 p-3">
                  <span className="text-[2.4rem] leading-none" aria-hidden>
                    {carton === 'crate' ? '🧺' : carton === 'insulated' ? '🧊' : '📦'}
                  </span>
                  <div className="min-w-0 text-[0.76rem] text-ink-2">
                    <p className="text-[0.84rem] font-bold text-ink">{reco.name}</p>
                    <p className="mt-0.5">{reco.dims}</p>
                    <p className="mt-0.5">
                      {reco.capacity} <Info size={11} className="inline text-ink-3" />
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-line p-4">
                <p className="flex items-start gap-2 text-[0.86rem] font-bold">
                  <Layers size={15} className="mt-0.5 shrink-0 text-brand" /> Packaging Material Checklist
                </p>
                <div className="mt-3 space-y-2.5">
                  {materials.map((m, i) => (
                    <PCheck key={m.label} checked={m.on} onChange={v => toggleMaterial(i, v)} className="text-[0.8rem] text-ink-2">
                      {m.label}
                    </PCheck>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </PCard>
      </div>

      {/* ---------- Packing summary ---------- */}
      <section className="rounded-[20px] border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.86rem] text-ink-2">
          <span className="flex items-center gap-2.5 font-bold text-ink">
            <span className="grid size-8 place-items-center rounded-full bg-orange-soft text-brand">
              <Package size={15} />
            </span>
            Packing Summary
          </span>
          <Sep />
          <span>
            Items: <b className="text-ink">{items.length}</b>
          </span>
          <Sep />
          <span>
            Verified: <b className="text-ink">{matched}</b>
          </span>
          <Sep />
          <span>
            Mismatch: <b className="text-ink">{mismatch}</b>
          </span>
          <Sep />
          <span>
            Total Qty: <b className="text-ink">{data.totalQty}</b>
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={confirm} disabled={busy} className={pbtn('white')}>
            {busy ? 'Confirming…' : st.confirmed ? 'Items Confirmed' : 'Confirm Items'} <Check size={15} />
          </button>
          <button type="button" onClick={() => router.push(PP.weight)} className={pbtn('orange')}>
            Continue to Weight Check <ArrowRight size={15} />
          </button>
        </div>
      </section>
    </>
  );
}

const Sep = () => <span className="hidden h-4 w-px bg-line-strong sm:block" />;

function Kpi({label, value, icon, tone}: {label: string; value: ReactNode; icon: ReactNode; tone: 'orange' | 'green'}) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-1 rounded-2xl border border-line p-2.5">
      <div className="min-w-0">
        <p className="text-[0.72rem] leading-tight text-ink-2">{label}</p>
        <p className="mt-1.5 text-[0.98rem] font-bold whitespace-nowrap">{value}</p>
      </div>
      <span className={cn('grid size-7 shrink-0 place-items-center rounded-lg', tone === 'green' ? 'bg-green-soft text-[#16a36a]' : 'bg-orange-soft text-brand')}>{icon}</span>
    </div>
  );
}
