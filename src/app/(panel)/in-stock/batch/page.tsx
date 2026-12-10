'use client';
import Link from 'next/link';
import {Fragment, useMemo, useState, type ReactNode} from 'react';
import {ArrowUpDown, Archive, Box, Building2, CalendarDays, ChevronRight, Clock3, Download, ExternalLink, Filter, MapPin, Package, Plus, QrCode, Search, ShieldCheck, ShoppingCart, Upload, X} from 'lucide-react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {FilterBox, InvBtn, InvHeader, InvKpi, InvTable, InvTabs, Pager, Pill, Td, iconTile} from '@/components/inventory/InvKit';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {inventoryBatchRepository, type BatchOverview, type BatchRow, type CoaStatus} from '@/repositories/inventory-batch.repository';
import {toast} from '@/store';

type View = 'list' | 'location' | 'expiry' | 'manufacturer';
const VIEWS: {id: View; label: string}[] = [
  {id: 'list', label: 'Batch List'},
  {id: 'location', label: 'Location View'},
  {id: 'expiry', label: 'Expiry View'},
  {id: 'manufacturer', label: 'Manufacturer View'},
];
const PER_PAGE = 5;
/** "Today" for the illustrative data set. */
const REF_DATE = new Date('2025-01-24T00:00:00Z').getTime();
const MONTH = 30.44 * 864e5;
const EXPIRY_OPTS = ['All Expiry', 'Within 12 months', '12–24 months', 'Beyond 24 months'] as const;
const COA_OPTS = ['All Status', 'Valid', 'Pending', 'Expired'] as const;

const TINT: Record<BatchRow['tint'], string> = {
  green: 'border-green/40 bg-green-soft text-green',
  blue: 'border-blue/40 bg-blue-soft text-blue',
  orange: 'border-brand/40 bg-orange-soft text-brand',
  purple: 'border-purple/40 bg-purple-soft text-purple',
  amber: 'border-amber/40 bg-amber-soft text-amber',
};

/** Small Figma product tile ("NPK / 19:19:19"). */
const ProductTile = ({r}: {r: BatchRow}) => (
  <span className={cn('grid h-10 w-8 shrink-0 place-content-center rounded-md border text-center leading-none', TINT[r.tint])}>
    <span className="text-[0.5rem] font-bold">{r.tag}</span>
    <span className="mt-0.5 text-[0.4rem] opacity-80">{r.tagSub}</span>
  </span>
);

const CoaPill = ({s}: {s: CoaStatus}) =>
  s === 'Valid' ? (
    <Pill tone="green" dot>
      Valid
    </Pill>
  ) : s === 'Pending' ? (
    <Pill tone="amber">
      <Clock3 size={12} /> Pending
    </Pill>
  ) : (
    <Pill tone="red" dot>
      Expired
    </Pill>
  );

const LocChip = ({children, accent}: {children: ReactNode; accent?: boolean}) => (
  <span className={cn('inline-flex rounded-md border px-2 py-1 text-[0.78rem] font-medium whitespace-nowrap', accent ? 'border-brand/50 bg-orange-soft text-brand' : 'border-line bg-surface text-ink')}>{children}</span>
);

function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Isometric "location in warehouse" sketch with the selected bin pinned. */
function IsoRack() {
  return (
    <svg viewBox="0 0 120 80" className="h-[70px] w-[105px]" aria-hidden>
      <path d="M20 40 60 20 100 40 60 60Z" fill="var(--surface-2)" stroke="var(--line-strong)" />
      <path d="M20 40v18l40 20V60Z" fill="var(--surface)" stroke="var(--line-strong)" />
      <path d="M100 40v18L60 78V60Z" fill="var(--surface-2)" stroke="var(--line-strong)" />
      {[0, 1, 2].map(i => (
        <path key={i} d={`M${66 + i * 10} ${62 - i * 5}v12`} stroke="var(--line-strong)" />
      ))}
      <path d="M28 44 40 38 52 44 40 50Z" fill="#ffb37a" />
      <path d="M28 44v8l12 6v-8Z" fill="#ff7a2f" />
      <path d="M52 44v8l-12 6v-8Z" fill="#ff5a14" />
      <path d="M30 30 38 26 46 30 38 34Z" fill="#ffd2b0" />
      <path d="M30 30v6l8 4v-6Z" fill="#ff9a5c" />
      <path d="M46 30v6l-8 4v-6Z" fill="#ff7a2f" />
      <path d="M44 6a7 7 0 0 1 7 7c0 5.5-7 12-7 12s-7-6.5-7-12a7 7 0 0 1 7-7Z" fill="#ff5a14" />
      <circle cx="44" cy="13" r="2.6" fill="#fff" />
    </svg>
  );
}

function BatchLocationView({data}: {data: BatchOverview}) {
  const [extra, setExtra] = useState<BatchRow[]>([]);
  const [coaFix, setCoaFix] = useState<Record<string, CoaStatus>>({});
  const rows = useMemo(() => [...extra, ...data.batches].map(r => (coaFix[r.batch] ? {...r, coa: coaFix[r.batch]} : r)), [extra, data.batches, coaFix]);

  const [manu, setManu] = useState('Manufacturers');
  const [expiry, setExpiry] = useState<string>(EXPIRY_OPTS[0]);
  const [coa, setCoa] = useState<string>(COA_OPTS[0]);
  const [loc, setLoc] = useState('All Location');
  const [q, setQ] = useState('');
  const [view, setView] = useState<View>('list');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(rows[0]?.batch ?? '');
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [modal, setModal] = useState<'coa' | 'create' | 'view-coa' | null>(null);

  const manuOpts = useMemo(() => ['Manufacturers', ...new Set(rows.map(r => r.manufacturer))], [rows]);
  const locOpts = useMemo(() => ['All Location', ...[...new Set(rows.map(r => r.zone))].sort()], [rows]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const out = rows.filter(r => {
      if (manu !== 'Manufacturers' && r.manufacturer !== manu) return false;
      if (coa !== 'All Status' && r.coa !== coa) return false;
      if (loc !== 'All Location' && r.zone !== loc) return false;
      if (expiry !== 'All Expiry') {
        const m = (new Date(`${r.expiryIso}T00:00:00Z`).getTime() - REF_DATE) / MONTH;
        if (expiry === 'Within 12 months' && m > 12) return false;
        if (expiry === '12–24 months' && (m <= 12 || m > 24)) return false;
        if (expiry === 'Beyond 24 months' && m <= 24) return false;
      }
      return !s || [r.batch, r.item, r.sku, r.location].some(v => v.toLowerCase().includes(s));
    });
    const by = (f: (r: BatchRow) => string) => [...out].sort((a, c) => f(a).localeCompare(f(c)) || c.batch.localeCompare(a.batch));
    if (view === 'location') return by(r => r.location);
    if (view === 'expiry') return by(r => r.expiryIso);
    if (view === 'manufacturer') return by(r => r.manufacturer);
    return out;
  }, [rows, manu, coa, loc, expiry, q, view]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const cur = Math.min(page, pages);
  const pageRows = filtered.slice((cur - 1) * PER_PAGE, cur * PER_PAGE);
  const sel = rows.find(r => r.batch === selected) ?? filtered[0] ?? rows[0];
  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };
  const groupOf = (r: BatchRow) => (view === 'location' ? `Zone ${r.zone}` : view === 'manufacturer' ? r.manufacturer : view === 'expiry' ? `Expiring ${r.expiry.slice(3)}` : '');
  const allOnPage = pageRows.length > 0 && pageRows.every(r => checked.has(r.batch));

  // ── COA upload / create batch modals ──
  const pendingBatches = rows.filter(r => r.coa !== 'Valid').map(r => r.batch);
  const [coaBatch, setCoaBatch] = useState('');
  const [coaFile, setCoaFile] = useState<File | null>(null);
  const [coaErr, setCoaErr] = useState('');
  const uploadCoa = () => {
    const target = coaBatch || pendingBatches[0] || sel?.batch;
    if (!coaFile) return setCoaErr('Choose the COA file (PDF or image) to upload.');
    setCoaFix(m => ({...m, [target]: 'Valid'}));
    toast.success('COA uploaded', `${coaFile.name} attached to ${target}. COA status set to Valid.`);
    setModal(null);
    setCoaFile(null);
    setCoaErr('');
  };
  const blank = {item: '', sku: '', qty: '', location: 'A1 - R01 - B01', mfg: '2025-01-24', expiry: '2027-01-24', manufacturer: 'IFFCO'};
  const [form, setForm] = useState(blank);
  const [formErr, setFormErr] = useState('');
  const createBatch = () => {
    const qty = Number(form.qty);
    if (!form.item.trim() || !form.sku.trim()) return setFormErr('Item name and SKU are required.');
    if (!qty || qty <= 0) return setFormErr('Enter a quantity greater than zero.');
    if (form.expiry <= form.mfg) return setFormErr('Expiry date must be after the manufacturing date.');
    const top = Math.max(...rows.map(r => Number(r.batch.replace(/\D/g, '')) || 0));
    const batch = `BCH-${top + 1}`;
    const d = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC'});
    const tag = form.item.trim().split(/\s+/)[0].slice(0, 4).toUpperCase();
    const row: BatchRow = {
      ...rows[0],
      batch,
      item: form.item.trim(),
      sku: form.sku.trim().toUpperCase(),
      tag,
      tagSub: 'New',
      tint: 'orange',
      qty,
      location: form.location,
      zone: form.location.split(' - ')[0],
      mfgIso: form.mfg,
      expiryIso: form.expiry,
      mfg: d(form.mfg),
      expiry: d(form.expiry),
      coa: 'Pending',
      manufacturer: form.manufacturer,
      po: `PO-${77422 + extra.length}`,
      poDate: d(form.mfg),
      grn: `GRN-${11235 + extra.length}`,
      grnDate: d(form.mfg),
      qc: `QC-${9088 + extra.length}`,
      qcDate: d(form.mfg),
      putawayDate: d(form.mfg),
    };
    setExtra(x => [row, ...x]);
    setSelected(batch);
    setView('list');
    setPage(1);
    setModal(null);
    setForm(blank);
    setFormErr('');
    toast.success('Batch created', `${batch} · ${fmt(qty)} units of ${row.item} at ${row.location}.`);
  };

  return (
    <div className="rise space-y-5">
      <InvHeader
        title="Batch & Location"
        subtitle="Track item batches, quantities, expiry and storage locations with full traceability."
        actions={
          <>
            <InvBtn href="/in-stock/batch/BCH-2409-1187">
              <ArrowUpDown size={16} className="text-brand" /> Traceability
            </InvBtn>
            <InvBtn onClick={() => setModal('coa')}>
              <Upload size={16} className="text-brand" /> COA Upload
            </InvBtn>
            <InvBtn variant="orange" onClick={() => setModal('create')}>
              <Plus size={17} /> Create Batch
            </InvBtn>
          </>
        }
      />
      <InvTabs />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <InvKpi label="Total Batches" value={fmt(data.kpis.totalBatches + extra.length)} icon={<Box size={20} />} delta={`▲ ${data.kpis.totalBatchesDelta}`} />
        <InvKpi label="Total Quantity" value={fmt(data.kpis.totalQty + extra.reduce((s, r) => s + r.qty, 0))} unit="Units" icon={<Box size={20} />} />
        <InvKpi label="Near Expiry (≤ 30 Days)" value={<span className="text-red">{data.kpis.nearExpiry}</span>} unit="Batches" icon={<Clock3 size={20} />} tone="red" />
        <InvKpi label="COA Compliant" value={`${data.kpis.coaCompliant}%`} icon={<ShieldCheck size={20} />} tone="green" />
        <Link href="/in-stock/batch/BCH-2409-1187" className="group flex items-center gap-3.5 rounded-[18px] border border-line bg-surface p-4 shadow-card transition hover:border-brand/50">
          <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', iconTile('orange'))}>
            <QrCode size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[1rem] leading-tight font-bold">Batch Traceability</span>
            <span className="mt-1 block text-[0.78rem] text-ink-3">End-to-end track &amp; trace</span>
          </span>
          <ChevronRight size={18} className="text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-brand" />
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <FilterBox className="flex-1" label="Manufacturers" value={manu} options={manuOpts} onChange={v => reset(() => setManu(v))} icon={<Building2 size={16} />} />
        <FilterBox className="flex-1" label="Expiry" value={expiry} options={EXPIRY_OPTS} onChange={v => reset(() => setExpiry(v))} icon={<CalendarDays size={16} />} />
        <FilterBox className="flex-1" label="COA Status" value={coa} options={COA_OPTS} onChange={v => reset(() => setCoa(v))} icon={<ShieldCheck size={16} />} />
        <FilterBox className="flex-1" label="Location" value={loc} options={locOpts} onChange={v => reset(() => setLoc(v))} icon={<MapPin size={16} />} />
        <button
          type="button"
          aria-label="Clear filters"
          title="Clear filters"
          onClick={() => {
            reset(() => {
              setManu('Manufacturers');
              setExpiry(EXPIRY_OPTS[0]);
              setCoa(COA_OPTS[0]);
              setLoc('All Location');
              setQ('');
            });
            toast.info('Filters cleared', 'Showing every batch.');
          }}
          className="grid size-12 place-items-center rounded-xl border border-line bg-surface text-ink-2 shadow-card hover:border-brand hover:text-brand">
          <Filter size={17} />
        </button>
        <label className="flex h-12 min-w-[220px] flex-[1.4] items-center gap-2.5 rounded-xl border border-line bg-surface px-3 shadow-card focus-within:border-brand">
          <Search size={16} className="text-ink-3" />
          <input value={q} onChange={e => reset(() => setQ(e.target.value))} placeholder="Search by SKU, Item or Batch..." className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none placeholder:text-ink-3" />
          {q ? (
            <button type="button" aria-label="Clear search" onClick={() => reset(() => setQ(''))} className="text-ink-3 hover:text-ink">
              <X size={14} />
            </button>
          ) : null}
        </label>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card">
          <div className="flex flex-wrap items-center gap-2">
            {VIEWS.map(v => (
              <button
                key={v.id}
                type="button"
                onClick={() => reset(() => setView(v.id))}
                className={cn('rounded-lg px-4 py-2 text-[0.86rem] font-medium transition', view === v.id ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white' : 'bg-surface-2 text-ink hover:bg-muted')}>
                {v.label}
              </button>
            ))}
            <span className="flex-1" />
            {checked.size ? (
              <InvBtn
                className="h-9"
                onClick={() =>
                  downloadCsv('batches-selected.csv', [
                    ['Batch No.', 'Item', 'SKU', 'Qty', 'Location', 'Mfg. Date', 'Expiry Date', 'COA'],
                    ...rows.filter(r => checked.has(r.batch)).map(r => [r.batch, r.item, r.sku, r.qty, r.location, r.mfg, r.expiry, r.coa]),
                  ])
                }>
                <Download size={15} /> Export {checked.size} selected
              </InvBtn>
            ) : null}
          </div>
          <InvTable
            className="mt-3"
            minW={780}
            head={[
              <input key="all" type="checkbox" aria-label="Select all on page" checked={allOnPage} onChange={() => setChecked(s => new Set(allOnPage ? [...s].filter(x => !pageRows.some(r => r.batch === x)) : [...s, ...pageRows.map(r => r.batch)]))} className="size-4 accent-[#ff5a14]" />,
              'Batch No.',
              'Item / SKU',
              <span key="q" className="leading-tight">
                Qty
                <br />
                (Units)
              </span>,
              <span key="l" className="leading-tight">
                Location
                <br />
                <span className="font-normal text-ink-3">(Zone-Bin)</span>
              </span>,
              'Mfg. Date',
              'Expiry Date',
              'COA',
            ]}>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-ink-3">
                  No batches match these filters.
                </td>
              </tr>
            ) : (
              pageRows.map((r, i) => {
                const g = groupOf(r);
                const showGroup = g && (i === 0 || groupOf(pageRows[i - 1]) !== g);
                const on = sel?.batch === r.batch;
                return (
                  <Fragment key={r.batch}>
                    {showGroup ? (
                      <tr className="bg-surface-2">
                        <td colSpan={8} className="px-4 py-2 text-[0.78rem] font-semibold text-ink-2">
                          {g}
                        </td>
                      </tr>
                    ) : null}
                    <tr onClick={() => setSelected(r.batch)} aria-selected={on} className={cn('cursor-pointer transition', on ? 'bg-orange-soft/60' : 'hover:bg-surface-2')}>
                      <Td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${r.batch}`}
                          checked={checked.has(r.batch)}
                          onClick={e => e.stopPropagation()}
                          onChange={() =>
                            setChecked(s => {
                              const n = new Set(s);
                              if (n.has(r.batch)) n.delete(r.batch);
                              else n.add(r.batch);
                              return n;
                            })
                          }
                          className="size-4 accent-[#ff5a14]"
                        />
                      </Td>
                      <Td className="font-semibold whitespace-nowrap text-brand">{r.batch}</Td>
                      <Td>
                        <span className="flex items-center gap-2.5">
                          <ProductTile r={r} />
                          <span className="min-w-0">
                            <span className="block max-w-[110px] leading-tight font-semibold">{r.item}</span>
                            <span className="block text-[0.74rem] text-ink-3">SKU: {r.sku}</span>
                          </span>
                        </span>
                      </Td>
                      <Td className="font-semibold">{fmt(r.qty)}</Td>
                      <Td>
                        <LocChip>{r.location}</LocChip>
                      </Td>
                      <Td className="whitespace-nowrap text-ink-2">{r.mfg}</Td>
                      <Td className="whitespace-nowrap text-ink-2">{r.expiry}</Td>
                      <Td>
                        <CoaPill s={r.coa} />
                      </Td>
                    </tr>
                  </Fragment>
                );
              })
            )}
          </InvTable>
          <Pager
            page={cur}
            pages={pages}
            onPage={setPage}
            label={
              <>
                Showing{' '}
                <b className="text-ink">
                  {filtered.length ? (cur - 1) * PER_PAGE + 1 : 0}–{Math.min(cur * PER_PAGE, filtered.length)}
                </b>{' '}
                of <b className="text-ink">{fmt(filtered.length)}</b> batches
              </>
            }
          />
        </section>

        {sel ? (
          <aside className="space-y-5">
            <Link href={`/in-stock/batch/${sel.batch}`} className="block rounded-[18px] border border-line bg-surface p-5 shadow-card transition hover:border-brand/50">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[1rem] font-semibold">Batch Traceability</p>
                  <p className="mt-1 text-[1.15rem] font-bold text-brand">{sel.batch}</p>
                </div>
                <Pill tone="green">In Stock</Pill>
              </div>
              <div className="mt-5 grid grid-cols-5">
                {[
                  {icon: <ShoppingCart size={15} />, t: 'Procurement', a: sel.po, d: sel.poDate},
                  {icon: <Package size={15} />, t: 'Receipt (GRN)', a: sel.grn, d: sel.grnDate},
                  {icon: <ShieldCheck size={15} />, t: 'QC Passed', a: sel.qc, d: sel.qcDate},
                  {icon: <Archive size={15} />, t: 'Putaway', a: sel.location.replace(/ - /g, '-').replace(/-(?=B)/, '- '), d: sel.putawayDate},
                  {icon: <Box size={15} />, t: 'In Stock', a: `${fmt(sel.qty)} Units`, d: 'Current', last: true},
                ].map((s, i) => (
                  <div key={s.t} className="relative flex flex-col items-center text-center">
                    {i ? <span className="absolute top-[17px] right-1/2 h-px w-full bg-brand/40" /> : null}
                    <span className={cn('relative grid size-9 place-items-center rounded-full', s.last ? 'bg-green-soft text-green' : 'bg-orange-soft text-brand')}>{s.icon}</span>
                    <span className={cn('mt-2 text-[0.66rem] leading-tight font-semibold', s.last && 'text-green')}>{s.t}</span>
                    <span className={cn('mt-0.5 text-[0.6rem] leading-tight break-all', s.last ? 'font-semibold text-green' : 'text-ink-2')}>{s.a}</span>
                    <span className="mt-0.5 text-[0.58rem] leading-tight text-ink-3">{s.d}</span>
                  </div>
                ))}
              </div>
            </Link>

            <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
              <h2 className="text-[1rem] font-semibold">Batch &amp; Location Details</h2>
              <div className="mt-4 rounded-xl border border-line bg-surface-2/60 p-3">
                <p className="text-[0.78rem] font-medium">Location in Warehouse</p>
                <div className="mt-1 flex items-start justify-between gap-2">
                  <IsoRack />
                  <LocChip accent>{sel.location}</LocChip>
                </div>
              </div>
              <div className="mt-3 divide-y divide-transparent">
                {[
                  {icon: <Package size={14} />, k: 'Item', v: sel.item},
                  {icon: <Building2 size={14} />, k: 'Manufacturer', v: sel.manufacturer},
                  {icon: <CalendarDays size={14} />, k: 'Mfg. Date', v: sel.mfg},
                  {icon: <CalendarDays size={14} />, k: 'Expiry Date', v: sel.expiry},
                  {icon: <ShieldCheck size={14} />, k: 'COA Status', v: <CoaPill s={sel.coa} />},
                ].map(x => (
                  <div key={x.k} className="flex items-center justify-between gap-3 py-2 text-[0.84rem]">
                    <span className="flex items-center gap-2 text-ink-2">
                      <span className="text-ink-3">{x.icon}</span>
                      {x.k}
                    </span>
                    <span className="text-right font-semibold">{x.v}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-end">
                <button type="button" onClick={() => setModal('view-coa')} className="inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-brand hover:underline">
                  View COA <ExternalLink size={13} />
                </button>
              </div>
            </section>
          </aside>
        ) : null}
      </div>

      <FieldModal open={modal === 'coa'} title="COA Upload" sub="Attach a Certificate of Analysis to a batch. Batches with a pending COA are listed first." primary="Upload COA" onPrimary={uploadCoa} onClose={() => setModal(null)} error={coaErr}>
        <FlowField label="Batch" required>
          <select value={coaBatch || pendingBatches[0] || sel?.batch} onChange={e => setCoaBatch(e.target.value)} className={fieldCls}>
            {[...pendingBatches, ...rows.filter(r => r.coa === 'Valid').map(r => r.batch)].map(x => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </FlowField>
        <FlowField label="COA file (PDF / image)" required>
          <input type="file" accept=".pdf,image/*" onChange={e => setCoaFile(e.target.files?.[0] ?? null)} className={cn(fieldCls, 'py-2 file:mr-3 file:rounded-md file:border-0 file:bg-orange-soft file:px-3 file:py-1 file:font-semibold file:text-brand')} />
        </FlowField>
      </FieldModal>

      <FieldModal open={modal === 'create'} title="Create Batch" sub="Register a new batch with its quantity, storage location and dates." primary="Create Batch" onPrimary={createBatch} onClose={() => setModal(null)} error={formErr}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FlowField label="Item name" required>
            <input value={form.item} onChange={e => setForm({...form, item: e.target.value})} placeholder="e.g. NPK 20:20:0" className={fieldCls} />
          </FlowField>
          <FlowField label="SKU" required>
            <input value={form.sku} onChange={e => setForm({...form, sku: e.target.value})} placeholder="FTX-NPK-020" className={fieldCls} />
          </FlowField>
          <FlowField label="Quantity (units)" required>
            <input type="number" min={1} value={form.qty} onChange={e => setForm({...form, qty: e.target.value})} className={fieldCls} />
          </FlowField>
          <FlowField label="Location (Zone - Rack - Bin)" required>
            <input value={form.location} onChange={e => setForm({...form, location: e.target.value})} className={fieldCls} />
          </FlowField>
          <FlowField label="Mfg. date" required>
            <input type="date" value={form.mfg} onChange={e => setForm({...form, mfg: e.target.value})} className={fieldCls} />
          </FlowField>
          <FlowField label="Expiry date" required>
            <input type="date" value={form.expiry} onChange={e => setForm({...form, expiry: e.target.value})} className={fieldCls} />
          </FlowField>
        </div>
        <FlowField label="Manufacturer">
          <select value={form.manufacturer} onChange={e => setForm({...form, manufacturer: e.target.value})} className={fieldCls}>
            {manuOpts.slice(1).map(m => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </FlowField>
      </FieldModal>

      {sel ? (
        <Modal open={modal === 'view-coa'} onClose={() => setModal(null)} label="Certificate of Analysis" className="max-w-[560px]">
          <div className="p-6">
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <h2 className="text-[1.3rem] font-semibold">Certificate of Analysis</h2>
                <p className="mt-1 text-[0.88rem] text-ink-2">
                  {sel.batch} · {sel.item} · {sel.manufacturer}
                </p>
              </div>
              <ModalClose onClick={() => setModal(null)} />
            </div>
            <div className="mt-5 rounded-xl border border-line">
              {[
                ['Certificate No.', `COA-${sel.qc.replace('QC-', '')}`],
                ['QC reference', sel.qc],
                ['Tested on', sel.qcDate],
                ['Mfg. / Expiry', `${sel.mfg} / ${sel.expiry}`],
                ['Result', sel.coa === 'Valid' ? 'Conforms to specification' : sel.coa === 'Pending' ? 'Awaiting lab certificate' : 'Certificate expired'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line px-4 py-2.5 text-[0.88rem] last:border-0">
                  <span className="text-ink-2">{k}</span>
                  <span className="text-right font-semibold">{v}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2.5">
              {sel.coa !== 'Valid' ? (
                <InvBtn
                  onClick={() => {
                    setCoaBatch(sel.batch);
                    setModal('coa');
                  }}>
                  <Upload size={15} /> Upload COA
                </InvBtn>
              ) : null}
              <InvBtn
                variant="orange"
                onClick={() =>
                  downloadCsv(`COA-${sel.batch}.csv`, [
                    ['Batch', 'Item', 'Manufacturer', 'QC Ref', 'Tested on', 'Status'],
                    [sel.batch, sel.item, sel.manufacturer, sel.qc, sel.qcDate, sel.coa],
                  ])
                }>
                <Download size={15} /> Download
              </InvBtn>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

export default function BatchLocationPage() {
  const res = useResource(inventoryBatchRepository.batches);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return <BatchLocationView data={d} />;
}
