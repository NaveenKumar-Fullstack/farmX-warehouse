'use client';
import {useRouter} from 'next/navigation';
import {useMemo, useState} from 'react';
import {ArrowRight, Check, ChevronDown, CircleCheck, Filter, Info, LayoutGrid, List, Minus, Package, Phone, Plus, RotateCcw, Star, Truck} from 'lucide-react';
import {BatchCard, DHeader, DR, FlowStepper} from '@/components/dispatch/DispatchKit';
import {PCard, PTag, Thumb, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {DEFAULT_PARTNER_FILTER, PARTNER_FILTERS, type LogisticsPartner, type PartnerFilter} from '@/mocks/dispatch-plan.mock';
import {dispatchPlanRepository as repo, type LogisticsData} from '@/repositories/dispatch-plan.repository';

export default function LogisticsAssignmentPage() {
  const {status, data, error, retry} = useResource(repo.logistics);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Logistics data={data} />;
}

const initials = (n: string) =>
  n
    .replace(/\./g, '')
    .split(/\s+/)
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
const Avatar = ({name, size = 34}: {name: string; size?: number}) => (
  <span aria-hidden style={{width: size, height: size}} className="grid shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#3a4250,#161b24)] text-[0.72rem] font-bold text-white ring-2 ring-surface">
    {initials(name)}
  </span>
);

function matches(p: LogisticsPartner, f: PartnerFilter) {
  if (f.coverage !== 'All' && !p.coverage.includes(f.coverage)) return false;
  if (f.vehicle !== 'All' && !p.vehicleTypes.includes(f.vehicle)) return false;
  if (f.sla === '≥ 90%' && p.sla < 90) return false;
  if (f.sla === '≥ 95%' && p.sla < 95) return false;
  if (f.rate === '≤ ₹1,400' && p.rate > 1400) return false;
  if (f.rate === '≤ ₹1,300' && p.rate > 1300) return false;
  const cap = /(\d+)/.exec(f.capacity);
  if (cap && p.capacity < Number(cap[1])) return false;
  return true;
}

/** Pill select: "Coverage: **AP East** ▾" with a transparent native select on top. */
function PillSelect({label, value, options, onChange}: {label: string; value: string; options: readonly string[]; onChange: (v: string) => void}) {
  return (
    <span className="relative inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface pr-8 pl-3 text-[0.82rem] whitespace-nowrap hover:border-brand">
      <span className="text-ink-2">{label}:</span>
      <span className="font-semibold">{value}</span>
      <ChevronDown size={14} className="pointer-events-none absolute right-2.5 text-ink-2" />
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </span>
  );
}

const Radio = ({on}: {on: boolean}) => (
  <span className={cn('grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px]', on ? 'border-brand bg-brand text-white' : 'border-ink-2/70')}>{on ? <Check size={11} strokeWidth={3.5} /> : null}</span>
);

function Logistics({data}: {data: LogisticsData}) {
  const router = useRouter();
  const [filter, setFilter] = useState<PartnerFilter>(DEFAULT_PARTNER_FILTER);
  const [view, setView] = useState<'compare' | 'list'>('compare');
  const [sel, setSel] = useState(data.state.partnerId);
  const [busy, setBusy] = useState<'draft' | 'continue' | null>(null);
  const [zoom, setZoom] = useState(1);

  const list = useMemo(() => data.partners.filter(p => matches(p, filter)), [data.partners, filter]);
  const partner = data.partners.find(p => p.id === sel) ?? data.partners[0];
  const setF = (k: keyof PartnerFilter) => (v: string) => setFilter(f => ({...f, [k]: v}));

  const persist = async (confirm: boolean) => {
    setBusy(confirm ? 'continue' : 'draft');
    try {
      await repo.saveLogistics(sel, confirm);
      if (confirm) {
        toast.success('Partner assigned', `${partner.name} assigned to DIS-2026-1187.`);
        router.push(DR.schedule);
        return;
      }
      toast.success('Draft saved', `${partner.name} saved as the draft partner for DIS-2026-1187.`);
    } catch (e) {
      toast.error('Could not save', (e as Error).message);
    }
    setBusy(null);
  };

  return (
    <div className="space-y-5">
      <DHeader
        home={false}
        crumbs={[{label: 'Dispatch & Delivery', href: DR.dashboard}, {label: 'Proof of Delivery'}]}
        title="Logistics Assignment"
        subtitle={<span className="block max-w-[340px]">Select the best logistics partner for this dispatch batch based on rate, service level and coverage.</span>}
        right={<FlowStepper active={5} />}
      />

      <BatchCard
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-soft px-3 py-1 text-[0.8rem] font-semibold text-brand">
            <CircleCheck size={14} className="fill-brand text-white" /> Checklist Completed
          </span>
        }
      />

      {/* Filters */}
      <section className="flex flex-wrap items-center gap-2.5 rounded-[18px] border border-line bg-surface px-4 py-3 shadow-card">
        <span className="mr-1 inline-flex items-center gap-2 text-[0.85rem] font-semibold">
          <Filter size={15} className="text-ink-2" /> Filter Partners
        </span>
        <PillSelect label="Coverage" value={filter.coverage} options={PARTNER_FILTERS.coverage} onChange={setF('coverage')} />
        <PillSelect label="Vehicle Type" value={filter.vehicle} options={PARTNER_FILTERS.vehicle} onChange={setF('vehicle')} />
        <PillSelect label="SLA Score" value={filter.sla} options={PARTNER_FILTERS.sla} onChange={setF('sla')} />
        <PillSelect label="Rate" value={filter.rate} options={PARTNER_FILTERS.rate} onChange={setF('rate')} />
        <PillSelect label="Capacity" value={filter.capacity} options={PARTNER_FILTERS.capacity} onChange={setF('capacity')} />
        <button type="button" onClick={() => setFilter(DEFAULT_PARTNER_FILTER)} className="ml-auto inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-brand hover:underline">
          <RotateCcw size={14} /> Reset
        </button>
      </section>

      {/* Partners */}
      <PCard
        title={`Available Logistics Partners (${list.length})`}
        sub="Compare rates, service level and fit for this dispatch."
        action={
          <div className="flex rounded-xl border border-line bg-muted/50 p-1" role="tablist">
            {(
              [
                ['compare', 'Compare View', LayoutGrid],
                ['list', 'List View', List],
              ] as const
            ).map(([k, label, Icon]) => (
              <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)} className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[0.82rem] font-semibold transition', view === k ? 'border border-brand bg-surface text-brand shadow-card' : 'text-ink-2 hover:text-ink')}>
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
        }>
        {list.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line py-10 text-center text-[0.88rem] text-ink-2">
            No partners match these filters.{' '}
            <button type="button" className="font-semibold text-brand" onClick={() => setFilter(DEFAULT_PARTNER_FILTER)}>
              Reset filters
            </button>
          </p>
        ) : view === 'compare' ? (
          <div role="radiogroup" aria-label="Logistics partner" className="space-y-2.5">
            {list.map(p => {
              const on = p.id === sel;
              return (
                <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => setSel(p.id)} className={cn('grid w-full grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border px-3 py-3 text-left transition', on ? 'border-brand bg-orange-soft/40 ring-1 ring-brand' : 'border-line hover:border-brand/50')}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={p.name} />
                    <span className="truncate text-[0.86rem] font-bold">{p.name}</span>
                    <PTag tone="green" check className="px-1.5 py-0.5 text-[0.62rem]">
                      {p.status}
                    </PTag>
                  </span>
                  <span className="flex items-center gap-1.5 text-[0.74rem] text-ink-2">
                    <Phone size={11} className="fill-ink text-ink" /> {p.phone}
                  </span>
                  <span className="flex items-center gap-1 text-[0.74rem]">
                    <Star size={11} className="fill-[#f5a524] text-[#f5a524]" /> <b className="font-semibold">{p.rating}</b> <span className="text-ink-3">({p.trips.toLocaleString('en-IN')} trips)</span>
                  </span>
                  <Radio on={on} />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[720px] text-[0.82rem]">
              <thead className="bg-table-head text-left text-[0.7rem] tracking-wide text-ink-2 uppercase">
                <tr>
                  {['', 'Partner', 'Rate / MT', 'SLA', 'On-time %', 'Capacity', 'Vehicle Type', 'ETA', 'Rating'].map(h => (
                    <th key={h} className="px-3 py-2.5 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map(p => {
                  const on = p.id === sel;
                  return (
                    <tr key={p.id} onClick={() => setSel(p.id)} className={cn('cursor-pointer border-t border-line', on ? 'bg-orange-soft/40' : 'hover:bg-muted/40')}>
                      <td className="px-3 py-2.5">
                        <button type="button" role="radio" aria-checked={on} aria-label={`Select ${p.name}`} onClick={() => setSel(p.id)}>
                          <Radio on={on} />
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="flex items-center gap-2 font-semibold">
                          <Avatar name={p.name} size={28} /> {p.name}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-semibold">₹{p.rate.toLocaleString('en-IN')}</td>
                      <td className={cn('px-3 py-2.5 font-semibold', p.sla >= 95 ? 'text-[#128a5c]' : 'text-ink')}>{p.sla}%</td>
                      <td className="px-3 py-2.5">{p.ontime}%</td>
                      <td className="px-3 py-2.5">{p.capacity} MT</td>
                      <td className="px-3 py-2.5">{p.vehicleTypes.join(', ')}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{p.eta}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <Star size={11} className="inline fill-[#f5a524] text-[#f5a524]" /> {p.rating}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="flex min-w-[220px] flex-1 items-start gap-2 text-[0.78rem] text-ink-2">
            <Info size={13} className="mt-0.5 shrink-0" /> Saves assignment and takes you to 07.09 Vehicle, Driver &amp; Dock Scheduling
          </p>
          <button type="button" disabled={!!busy} onClick={() => persist(false)} className={pbtn('white', 'h-10 px-3.5')}>
            {busy === 'draft' ? 'Saving…' : 'Save Draft'}
          </button>
          <button type="button" onClick={() => router.push(DR.route)} className={pbtn('orange', 'h-10 min-w-[150px]')}>
            Route Details
          </button>
          <button type="button" disabled={!!busy} onClick={() => persist(true)} className={cn(pbtn('white', 'h-10 min-w-[220px] flex-1 border-transparent bg-orange-soft text-brand shadow-none hover:border-brand sm:flex-none lg:min-w-[280px]'))}>
            {busy === 'continue' ? 'Saving…' : 'Continue to Scheduling'} <ArrowRight size={15} />
          </button>
        </div>
      </PCard>

      {/* Selected partner */}
      <PCard title="Selected Partner Details">
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-line p-3">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand">
                <Truck size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <b className="text-[0.92rem]">{partner.name}</b>
                  {partner.preferred ? <span className="rounded-md border-l-2 border-brand bg-orange-soft px-1.5 py-0.5 text-[0.66rem] font-semibold text-brand">Preferred Partner</span> : null}
                </p>
                <p className="mt-1 text-[0.78rem] leading-relaxed text-ink-2">{partner.description}</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {[
                ['SLA Score', `${partner.sla}%`],
                ['On-time %', `${partner.ontime}%`],
                ['Routes', partner.routes],
                ['Rating', <span key="r" className="inline-flex items-center gap-0.5"><Star size={11} className="fill-[#f5a524] text-[#f5a524]" />{partner.rating}</span>],
              ].map(([k, v]) => (
                <div key={String(k)} className="rounded-lg border border-line bg-muted/40 px-1 py-2 text-center">
                  <p className="truncate text-[0.62rem] text-ink-2">{k}</p>
                  <p className="text-[0.84rem] font-bold">{v}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-line p-3 text-[0.76rem]">
            <div className="flex justify-between">
              <div>
                <p className="text-ink-2">Rate (per MT)</p>
                <p className="mt-1 text-[1.05rem] font-bold">₹{partner.rate.toLocaleString('en-IN')}</p>
              </div>
              <div className="text-right">
                <p className="text-ink-2">SLAScore</p>
                <p className="mt-1 text-[1.05rem] font-bold text-brand">{partner.sla}%</p>
              </div>
            </div>
            <dl className="mt-4 space-y-1">
              {[
                ['Vehicle Type', partner.vehicleTypes.join(', ')],
                ['Coverage', partner.coverageNote],
                ['ETA', partner.eta],
                ['Capacity', `${partner.capacity} MT`],
                ['On-time %', `${partner.ontime}%`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-ink-2">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <CoverageMap zoom={zoom} setZoom={setZoom} />
        </div>
      </PCard>

      {/* Load summary */}
      <PCard
        title={
          <span className="flex items-center gap-2">
            <Package size={16} className="text-brand" /> Batch Load Summary (DIS-2026-1187)
          </span>
        }
        action={
          <div className="flex flex-wrap items-center gap-5 rounded-xl border border-line px-4 py-2.5 text-[0.82rem] text-ink-2">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm bg-brand" /> Total <b className="text-[0.95rem] text-ink">1,245</b> bags
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm bg-brand" /> Total Weight <b className="ml-5 text-[0.95rem] text-ink">56.20 MT</b>
            </span>
          </div>
        }>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-[0.84rem]">
            <thead className="bg-table-head text-left text-[0.68rem] tracking-wide text-ink-2 uppercase">
              <tr>
                {['Product /SKU', 'Description', 'Orders', 'Quantity', 'Total Weight', 'Packing'].map(h => (
                  <th key={h} className="px-3 py-3.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.lines.map(l => (
                <tr key={l.sku} className="border-t border-line">
                  <td className="px-3 py-4">
                    <span className="flex items-center gap-2 font-bold">
                      <Thumb emoji={l.emoji} size="sm" /> {l.sku}
                    </span>
                  </td>
                  <td className="px-3 py-4">{l.description}</td>
                  <td className="px-3 py-4 font-semibold">{l.orders}</td>
                  <td className="px-3 py-4 font-semibold">{l.quantity}</td>
                  <td className="px-3 py-4 font-semibold">{l.weight}</td>
                  <td className="px-3 py-4 text-ink-2">{l.packing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PCard>
    </div>
  );
}

function CoverageMap({zoom, setZoom}: {zoom: number; setZoom: (z: number) => void}) {
  const z = (d: number) => setZoom(Math.min(2, Math.max(0.6, +(zoom + d).toFixed(2))));
  return (
    <div className="relative min-h-[176px] overflow-hidden rounded-xl border border-line bg-[#eef1ec] dark:bg-muted">
      <svg viewBox="0 0 300 176" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice" aria-label="Coverage map – AP East Circle" role="img">
        <g style={{transform: `scale(${zoom})`, transformOrigin: '120px 110px', transition: 'transform .2s'}}>
          <path d="M0 120 C60 112 110 118 170 100 S260 80 300 76" fill="none" stroke="#c9d1c5" strokeWidth="2" />
          <path d="M60 0 C70 40 82 70 84 110 S90 160 110 176" fill="none" stroke="#c9d1c5" strokeWidth="1.5" />
          <path d="M150 176 C170 140 210 120 230 100" fill="none" stroke="#d6dccf" strokeWidth="1.2" />
          <polygon points="56,104 86,70 140,58 172,72 160,112 118,122" fill="#ff7a2f" fillOpacity=".22" stroke="#ff7a2f" strokeDasharray="4 3" strokeWidth="1.2" />
          {[
            [140, 80],
            [160, 98],
            [184, 74],
            [152, 116],
          ].map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <path d={`M82 110 Q${(82 + x) / 2} ${(110 + y) / 2 - 12} ${x} ${y}`} fill="none" stroke="#ff5a14" strokeWidth="1" strokeDasharray="3 2" />
              <circle cx={x} cy={y} r="3" fill="#ff5a14" />
            </g>
          ))}
          <circle cx="82" cy="110" r="5.5" fill="#ff5a14" stroke="#fff" strokeWidth="2" />
        </g>
      </svg>
      <span className="absolute top-2.5 left-2.5 rounded-md bg-surface px-2 py-1 text-[0.7rem] font-semibold shadow-card">Coverage Map – AP East Circle</span>
      <div className="absolute top-2.5 right-2.5 flex flex-col overflow-hidden rounded-md border border-line bg-surface shadow-card">
        <button type="button" aria-label="Zoom in" onClick={() => z(0.2)} className="grid size-6 place-items-center hover:text-brand">
          <Plus size={12} />
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => z(-0.2)} className="grid size-6 place-items-center border-t border-line hover:text-brand">
          <Minus size={12} />
        </button>
      </div>
      <span className="absolute bottom-3 left-11 rounded-md bg-surface px-2 py-0.5 text-[0.64rem] leading-tight shadow-card">
        <b>Mother WH</b>
        <br />
        <span className="text-ink-2">(Eluru)</span>
      </span>
      <span className="absolute right-2.5 bottom-2.5 space-y-0.5 rounded-md bg-surface px-2 py-1 text-[0.6rem] shadow-card">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2.5 rounded-sm bg-[#ffd9bf]" /> Coverage Area
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-brand" /> Delivery Location
        </span>
      </span>
    </div>
  );
}
