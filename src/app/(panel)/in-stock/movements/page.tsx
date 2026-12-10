'use client';
import Link from 'next/link';
import {useMemo, useState, type ReactNode} from 'react';
import {ArrowLeftRight, ArrowUpRight, Box, CalendarDays, ChevronDown, ChevronRight, Download, FileText, Filter, Hexagon, Layers, MapPin, Plus, Printer, RotateCcw, Search, Warehouse, X} from 'lucide-react';
import {InvBtn, InvHeader, InvTable, InvTabs, Pager, Td} from '@/components/inventory/InvKit';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {inventoryBatchRepository, type MovementLedger, type MovementRow, type MovementType} from '@/repositories/inventory-batch.repository';
import {toast} from '@/store';

const PER_PAGE = 10;
const TYPES: MovementType[] = ['Inward', 'Outbound', 'Transfer', 'Adjustment', 'Cycle Count'];
const TYPE_STYLE: Record<MovementType, {cls: string; arrow: string}> = {
  Adjustment: {cls: 'bg-orange-soft text-[#c2410c] dark:text-orange', arrow: '↑'},
  Outbound: {cls: 'bg-red-soft text-[#d33a2c] dark:text-red', arrow: '↓'},
  Transfer: {cls: 'bg-[#fff3e4] text-[#b4570d] dark:bg-amber-soft dark:text-amber', arrow: '↔'},
  Inward: {cls: 'bg-orange-soft text-[#c2410c] dark:text-orange', arrow: '↑'},
  'Cycle Count': {cls: 'bg-[#fff6d6] text-[#a16207] dark:bg-amber-soft dark:text-amber', arrow: '✓'},
};
const SORTS = ['Latest First', 'Oldest First', 'Quantity (High–Low)', 'Quantity (Low–High)'] as const;

type Filters = {sku: string; batch: string; type: string; source: string; destination: string; range: string; warehouse: string; zone: string; location: string};

const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `-${fmt(-n)}` : '0');
const dateOf = (iso: string) => new Date(`${iso}Z`).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC'});
const timeOf = (iso: string) => iso.slice(11, 19);

function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Small labelled field shell used across the filter panel. */
const Field = ({label, children, className}: {label?: string; children: ReactNode; className?: string}) => (
  <div className={cn('min-w-0', className)}>
    {label ? <p className="mb-1.5 text-[0.8rem] text-ink-2">{label}</p> : null}
    {children}
  </div>
);
const shell = 'relative flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[0.84rem]';

function SelectBox({value, options, onChange, icon, label}: {value: string; options: readonly string[]; onChange: (v: string) => void; icon: ReactNode; label: string}) {
  return (
    <label className={shell}>
      <span className="text-ink-3">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{value}</span>
      <ChevronDown size={15} className="text-ink-3" />
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

function ClearBox({value, options, onChange, icon, label, placeholder}: {value: string; options: readonly string[]; onChange: (v: string) => void; icon: ReactNode; label: string; placeholder: string}) {
  const id = `dl-${label.replace(/\W/g, '')}`;
  return (
    <label className={cn(shell, 'focus-within:border-brand')}>
      <span className="text-ink-3">{icon}</span>
      <input aria-label={label} list={id} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3" />
      <datalist id={id}>
        {options.map(o => (
          <option key={o} value={o} />
        ))}
      </datalist>
      {value ? (
        <button type="button" aria-label={`Clear ${label}`} onClick={() => onChange('')} className="text-ink-3 hover:text-ink">
          <X size={13} />
        </button>
      ) : null}
    </label>
  );
}

function Kpi({icon, tile, label, value, sub, children, href}: {icon: ReactNode; tile: string; label: string; value: ReactNode; sub?: ReactNode; children?: ReactNode; href?: string}) {
  const body = (
    <>
      <span className={cn('grid size-11 shrink-0 place-items-center rounded-full', tile)}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.82rem] text-ink-2">{label}</span>
        <span className="mt-0.5 block text-[1.45rem] leading-tight font-bold tracking-tight">{value}</span>
        {sub ? <span className="block text-[0.78rem] text-ink-2">{sub}</span> : null}
      </span>
      {children}
    </>
  );
  const cls = 'relative flex items-center gap-3.5 overflow-hidden rounded-[18px] border border-line bg-surface p-4 shadow-card';
  return href ? (
    <Link href={href} className={cn(cls, 'transition hover:border-brand/50')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function MovementsView({data}: {data: MovementLedger}) {
  const initial: Filters = {
    sku: data.skus[0],
    batch: data.batches[0],
    type: 'All Movement Types',
    source: 'All Sources',
    destination: 'All Destinations',
    range: data.dateRanges[0],
    warehouse: 'All Warehouses',
    zone: 'All Zones',
    location: 'All Locations',
  };
  const cleared: Filters = {...initial, sku: '', batch: '', range: 'All Dates'};
  const [draft, setDraft] = useState<Filters>(initial);
  const [applied, setApplied] = useState<Filters>(initial);
  const [sort, setSort] = useState<(typeof SORTS)[number]>('Latest First');
  const [page, setPage] = useState(1);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [doc, setDoc] = useState<MovementRow | null>(null);
  const set = (k: keyof Filters) => (v: string) => setDraft(f => ({...f, [k]: v}));

  const opts = useMemo(() => {
    const u = (a: string[]) => [...new Set(a)].sort();
    const parts = data.rows.flatMap(r => [r.source, r.destination]).filter(x => x.startsWith('WH-'));
    return {
      sources: ['All Sources', ...u(data.rows.map(r => r.source))],
      destinations: ['All Destinations', ...u(data.rows.map(r => r.destination))],
      warehouses: ['All Warehouses', ...u(parts.map(p => p.split(' · ')[0]))],
      zones: ['All Zones', ...u(parts.map(p => p.split(' · ')[1]))],
      locations: ['All Locations', ...u(parts.map(p => p.split(' · ').slice(2).join(' · ')))],
    };
  }, [data.rows]);

  const rows = useMemo(() => {
    const f = applied;
    const sku = f.sku.split(' – ')[0].trim().toLowerCase();
    const out = data.rows.filter(r => {
      if (sku && !`${r.sku} ${r.item}`.toLowerCase().includes(sku)) return false;
      if (f.batch.trim() && !r.batch.toLowerCase().includes(f.batch.trim().toLowerCase())) return false;
      if (f.type !== 'All Movement Types' && r.type !== f.type) return false;
      if (f.source !== 'All Sources' && r.source !== f.source) return false;
      if (f.destination !== 'All Destinations' && r.destination !== f.destination) return false;
      if (f.range.startsWith('01 Jan 2025') && !r.at.startsWith('2025-01')) return false;
      if (f.range.startsWith('01 Dec 2024') && !r.at.startsWith('2024-12')) return false;
      const locs = [r.source, r.destination].filter(x => x.startsWith('WH-')).map(x => x.split(' · '));
      if (f.warehouse !== 'All Warehouses' && !locs.some(p => p[0] === f.warehouse)) return false;
      if (f.zone !== 'All Zones' && !locs.some(p => p[1] === f.zone)) return false;
      if (f.location !== 'All Locations' && !locs.some(p => p.slice(2).join(' · ') === f.location)) return false;
      return true;
    });
    return out.sort((a, b) => (sort === 'Latest First' ? b.at.localeCompare(a.at) : sort === 'Oldest First' ? a.at.localeCompare(b.at) : sort === 'Quantity (High–Low)' ? b.qty - a.qty : a.qty - b.qty));
  }, [data.rows, applied, sort]);

  const isDefault = JSON.stringify(applied) === JSON.stringify(initial);
  const kpis = useMemo(() => {
    if (isDefault) return data.kpis;
    const ins = rows.filter(r => r.qty > 0);
    const outs = rows.filter(r => r.qty < 0);
    const inUnits = ins.reduce((s, r) => s + r.qty, 0);
    const outUnits = -outs.reduce((s, r) => s + r.qty, 0);
    return {total: rows.length, inCount: ins.length, inUnits, outCount: outs.length, outUnits, net: inUnits - outUnits, documents: new Set(rows.map(r => r.ref)).size};
  }, [isDefault, rows, data.kpis]);

  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const cur = Math.min(page, pages);
  const pageRows = rows.slice((cur - 1) * PER_PAGE, cur * PER_PAGE);
  const allOn = pageRows.length > 0 && pageRows.every(r => checked.has(r.id));

  const exportCsv = (list: MovementRow[], name: string) => {
    downloadCsv(name, [['Date', 'Time', 'Movement Type', 'SKU', 'Batch', 'Source', 'Destination', 'Quantity', 'User', 'Reference Doc'], ...list.map(r => [dateOf(r.at), timeOf(r.at), r.type, r.sku, r.batch, r.source, r.destination, r.qty, r.user, r.ref])]);
    toast.success('Export ready', `${list.length} movement records downloaded as ${name}.`);
  };

  return (
    <div className="rise space-y-5">
      <InvHeader
        title="Stock Movement"
        subtitle="Inbound receipts, transfers, reservations, picking, dispatch and adjustments."
        actions={
          <>
            <InvBtn onClick={() => exportCsv(checked.size ? rows.filter(r => checked.has(r.id)) : rows, 'stock-movements.csv')}>
              <Download size={16} /> Export
            </InvBtn>
            <InvBtn onClick={() => window.print()}>
              <Printer size={16} /> Print Ledger
            </InvBtn>
            <InvBtn variant="orange" href="/in-stock/adjustment">
              <Plus size={16} /> Create Adjustment
            </InvBtn>
          </>
        }
      />
      <InvTabs />

      <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="SKU / Item">
            <ClearBox label="SKU / Item" value={draft.sku} options={data.skus} onChange={set('sku')} icon={<Search size={15} />} placeholder="Search SKU or item" />
          </Field>
          <Field label="Batch No.">
            <ClearBox label="Batch No." value={draft.batch} options={data.batches} onChange={set('batch')} icon={<Hexagon size={15} />} placeholder="Any batch" />
          </Field>
          <Field label="Movement Type">
            <SelectBox label="Movement Type" value={draft.type} options={['All Movement Types', ...TYPES]} onChange={set('type')} icon={<Layers size={15} />} />
          </Field>
          <Field label="Source">
            <SelectBox label="Source" value={draft.source} options={opts.sources} onChange={set('source')} icon={<Hexagon size={15} />} />
          </Field>
          <Field label="Destination">
            <SelectBox label="Destination" value={draft.destination} options={opts.destinations} onChange={set('destination')} icon={<Box size={15} />} />
          </Field>
        </div>
        <div className="mt-3 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto]">
          <Field>
            <SelectBox label="Date range" value={draft.range} options={data.dateRanges} onChange={set('range')} icon={<CalendarDays size={15} />} />
          </Field>
          <Field label="Warehouse">
            <SelectBox label="Warehouse" value={draft.warehouse} options={opts.warehouses} onChange={set('warehouse')} icon={<Warehouse size={15} />} />
          </Field>
          <Field label="Zone">
            <SelectBox label="Zone" value={draft.zone} options={opts.zones} onChange={set('zone')} icon={<Layers size={15} />} />
          </Field>
          <Field label="Location">
            <SelectBox label="Location" value={draft.location} options={opts.locations} onChange={set('location')} icon={<MapPin size={15} />} />
          </Field>
          <div className="flex gap-2.5">
            <InvBtn
              onClick={() => {
                setDraft(cleared);
                setApplied(cleared);
                setPage(1);
                toast.info('Filters reset', 'Showing every movement in the ledger.');
              }}>
              <RotateCcw size={15} /> Reset
            </InvBtn>
            <InvBtn
              variant="orange"
              onClick={() => {
                setApplied(draft);
                setPage(1);
                setChecked(new Set());
              }}>
              <Filter size={15} /> Apply Filters
            </InvBtn>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi icon={<Hexagon size={20} />} tile="bg-orange-soft text-brand" label="Total Movements" value={kpis.total}>
          <span aria-hidden className="absolute -right-1 -bottom-1 grid grid-cols-2 gap-0.5 opacity-70">
            <span className="size-4 rounded-sm bg-[#ffd9bf]" />
            <span className="size-4 rounded-sm bg-[#ffc49b]" />
            <span className="size-4 rounded-sm bg-[#ffc49b]" />
            <span className="size-4 rounded-sm bg-[#ffd9bf]" />
          </span>
        </Kpi>
        <Kpi icon={<ArrowLeftRight size={20} />} tile="bg-blue-soft text-blue" label="In Movements" value={kpis.inCount} sub={`+${fmt(kpis.inUnits)} Units`} />
        <Kpi icon={<ArrowLeftRight size={20} />} tile="bg-red-soft text-red" label="Out Movements" value={kpis.outCount} sub={`-${fmt(kpis.outUnits)} Units`} />
        <Kpi
          icon={<Layers size={20} />}
          tile="bg-[#fff3e4] text-[#e08a12] dark:bg-amber-soft dark:text-amber"
          label="Net Movement"
          value={
            <>
              {signed(kpis.net)} <span className="text-[0.82rem] font-normal text-ink-2">Units</span>
            </>
          }
        />
        <Kpi icon={<FileText size={20} />} tile="bg-red-soft text-red" label="Related Documents" value={kpis.documents} href="/in-stock/accounting">
          <ChevronRight size={17} className="text-ink-3" />
        </Kpi>
      </div>

      <section className="rounded-[18px] border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-3 px-4 pt-4 pb-3">
          <h2 className="flex-1 text-[1rem] font-semibold">
            Movement History <span className="text-[0.84rem] font-normal text-ink-2">({rows.length} Records)</span>
          </h2>
          <label className="relative flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[0.82rem]">
            <span className="text-ink-3">Sort:</span>
            <span className="font-medium">{sort}</span>
            <ChevronDown size={14} className="text-ink-3" />
            <select
              aria-label="Sort"
              value={sort}
              onChange={e => {
                setSort(e.target.value as (typeof SORTS)[number]);
                setPage(1);
              }}
              className="absolute inset-0 cursor-pointer opacity-0">
              {SORTS.map(s => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <InvTable
          minW={1000}
          head={[
            <input key="all" type="checkbox" aria-label="Select all on page" checked={allOn} onChange={() => setChecked(s => new Set(allOn ? [...s].filter(x => !pageRows.some(r => r.id === x)) : [...s, ...pageRows.map(r => r.id)]))} className="size-4 accent-[#ff5a14]" />,
            <button key="ts" type="button" onClick={() => setSort(s => (s === 'Latest First' ? 'Oldest First' : 'Latest First'))} className="inline-flex items-center gap-1 hover:text-brand">
              Timestamp ↕
            </button>,
            'Movement Type',
            'Source',
            'Destination',
            'Quantity',
            'User',
            'Reference Doc',
          ]}>
          {pageRows.length === 0 ? (
            <tr>
              <td colSpan={8} className="py-12 text-center text-ink-3">
                No movements match these filters.
              </td>
            </tr>
          ) : (
            pageRows.map(r => (
              <tr key={r.id} className={cn(checked.has(r.id) && 'bg-orange-soft/40')}>
                <Td>
                  <input
                    type="checkbox"
                    aria-label={`Select ${r.ref}`}
                    checked={checked.has(r.id)}
                    onChange={() =>
                      setChecked(s => {
                        const n = new Set(s);
                        if (n.has(r.id)) n.delete(r.id);
                        else n.add(r.id);
                        return n;
                      })
                    }
                    className="size-4 accent-[#ff5a14]"
                  />
                </Td>
                <Td>
                  <span className="block font-semibold whitespace-nowrap">{dateOf(r.at)}</span>
                  <span className="text-[0.74rem] text-ink-3">{timeOf(r.at)}</span>
                </Td>
                <Td>
                  <span className={cn('inline-flex rounded-md px-2 py-1 text-[0.76rem] font-medium whitespace-nowrap', TYPE_STYLE[r.type].cls)}>
                    {r.type} ({TYPE_STYLE[r.type].arrow})
                  </span>
                </Td>
                <Td className="whitespace-nowrap text-ink-2">{r.source}</Td>
                <Td className="whitespace-nowrap text-ink-2">{r.destination}</Td>
                <Td>
                  <span className={cn('inline-flex rounded-md px-2 py-1 text-[0.8rem] font-semibold', r.qty > 0 ? 'bg-orange-soft text-[#e2620e] dark:text-orange' : r.qty < 0 ? 'bg-red-soft text-red' : 'bg-surface-2 text-ink')}>{signed(r.qty)}</span>
                </Td>
                <Td className="whitespace-nowrap text-ink-2">{r.user}</Td>
                <Td>
                  <button type="button" onClick={() => setDoc(r)} className="inline-flex items-center gap-1 font-medium whitespace-nowrap text-blue hover:underline">
                    {r.ref} <ArrowUpRight size={12} />
                  </button>
                </Td>
              </tr>
            ))
          )}
        </InvTable>
        <div className="px-4 pb-4">
          <Pager page={cur} pages={pages} onPage={setPage} label={`Showing ${rows.length ? (cur - 1) * PER_PAGE + 1 : 0} – ${Math.min(cur * PER_PAGE, rows.length)} of ${rows.length} records`} />
        </div>
      </section>

      <Modal open={!!doc} onClose={() => setDoc(null)} label="Reference document" className="max-w-[540px]">
        {doc ? (
          <div className="p-6">
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <p className="text-[0.8rem] text-ink-3">Reference document</p>
                <h2 className="text-[1.35rem] font-semibold">{doc.ref}</h2>
              </div>
              <ModalClose onClick={() => setDoc(null)} />
            </div>
            <div className="mt-4 rounded-xl border border-line">
              {[
                ['Movement type', `${doc.type} (${TYPE_STYLE[doc.type].arrow})`],
                ['Timestamp', `${dateOf(doc.at)}, ${timeOf(doc.at)}`],
                ['Item', `${doc.item} · ${doc.sku}`],
                ['Batch', doc.batch],
                ['Source', doc.source],
                ['Destination', doc.destination],
                ['Quantity', `${signed(doc.qty)} units`],
                ['Posted by', doc.user],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line px-4 py-2.5 text-[0.86rem] last:border-0">
                  <span className="text-ink-2">{k}</span>
                  <span className="text-right font-semibold">{v}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2.5">
              <InvBtn href={`/in-stock/batch/${doc.batch}`}>View batch</InvBtn>
              <InvBtn variant="orange" onClick={() => exportCsv([doc], `${doc.ref}.csv`)}>
                <Download size={15} /> Download
              </InvBtn>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

export default function StockMovementPage() {
  const res = useResource(inventoryBatchRepository.movements);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return <MovementsView data={d} />;
}
