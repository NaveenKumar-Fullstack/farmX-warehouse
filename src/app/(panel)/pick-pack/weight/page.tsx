'use client';
import {useState, type ReactNode} from 'react';
import Image from 'next/image';
import {useRouter} from 'next/navigation';
import {BarChart3, Box, Check, ChevronLeft, ChevronRight, CircleCheck, ClipboardList, Info, MoveDiagonal, MoveHorizontal, MoveVertical, Package, RefreshCw, Scale, ShieldCheck, TriangleAlert} from 'lucide-react';
import {PickHeader, PickTabs, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {pickVerifyRepository as repo, type WeightPayload, type WeightState} from '@/repositories/pickpack-verify.repository';

export default function WeightCheckPage() {
  const res = useResource(repo.weight);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Weight & Dimension Check" title="Weight & Dimension Check" subtitle="Verify the correct SKU, QR code, manufacturer, batch and assigned pallet." noToday />
      <PickTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !res.data ? <PageSkeleton /> : <Weight data={res.data} />}
    </div>
  );
}

type Dim = 'l' | 'w' | 'h';
const DIMS: {k: Dim; label: string; name: string; icon: ReactNode}[] = [
  {k: 'l', label: 'L (Length)', name: 'Length', icon: <MoveHorizontal size={14} />},
  {k: 'w', label: 'W (Width)', name: 'Width', icon: <MoveDiagonal size={14} />},
  {k: 'h', label: 'H (Height)', name: 'Height', icon: <MoveVertical size={14} />},
];
const f3 = (n: number) => n.toFixed(3);
const f1 = (n: number) => n.toFixed(1);
const within = (v: number, [a, b]: [number, number]) => v >= a && v <= b;

function Weight({data}: {data: WeightPayload}) {
  const router = useRouter();
  const [st, setSt] = useState<WeightState>(data.state);
  const [wText, setWText] = useState(f3(data.state.weight));
  const [dText, setDText] = useState<Record<Dim, string>>({l: f1(data.state.dims.l), w: f1(data.state.dims.w), h: f1(data.state.dims.h)});
  const [weighing, setWeighing] = useState(false);
  const [photo, setPhoto] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);

  const persist = (next: WeightState) => {
    setSt(next);
    repo.saveWeight(next).catch((e: Error) => toast.error('Could not save measurement', e.message));
  };
  const commitWeight = (txt: string) => {
    const v = Number(txt);
    if (!Number.isFinite(v) || v <= 0) {
      toast.error('Invalid weight', 'Enter a weight above 0 kg.');
      setWText(f3(st.weight));
      return;
    }
    const r = Math.round(v * 1000) / 1000;
    setWText(f3(r));
    if (r !== st.weight) persist({...st, weight: r, accepted: false});
  };
  const commitDim = (k: Dim, txt: string) => {
    const v = Number(txt);
    if (!Number.isFinite(v) || v <= 0) {
      toast.error('Invalid dimension', 'Enter a size above 0 cm.');
      setDText(d => ({...d, [k]: f1(st.dims[k])}));
      return;
    }
    const r = Math.round(v * 10) / 10;
    setDText(d => ({...d, [k]: f1(r)}));
    if (r !== st.dims[k]) persist({...st, dims: {...st.dims, [k]: r}, accepted: false});
  };
  const weighAgain = () => {
    setWeighing(true);
    setTimeout(() => {
      const r = Math.round((st.weight + (Math.random() - 0.5) * 0.06) * 1000) / 1000;
      setWText(f3(r));
      persist({...st, weight: r, accepted: false});
      setWeighing(false);
      toast.success('Weight captured', `Scale reading: ${f3(r)} kg`);
    }, 800);
  };

  const {weight, dims} = st;
  const [wMin, wMax] = data.weightRange;
  const volumetric = Math.round(((dims.l * dims.w * dims.h) / data.divisor) * 1000) / 1000;
  const chargeable = Math.max(weight, volumetric);
  const weightOk = within(weight, data.weightRange);
  const dimOk = Object.fromEntries(DIMS.map(d => [d.k, within(dims[d.k], data.dimRange[d.k])])) as Record<Dim, boolean>;
  const allDimsOk = DIMS.every(d => dimOk[d.k]);
  const blocking = (weightOk ? 0 : 1) + DIMS.filter(d => !dimOk[d.k]).length;

  // Alerts: out-of-range values block; in-range values off the standard size are minor variances.
  const alerts: {block: boolean; node: ReactNode}[] = [];
  if (!weightOk)
    alerts.push({
      block: true,
      node: (
        <>
          <b>Weight out of range:</b> measured {f3(weight)} kg is {weight > wMax ? 'above' : 'below'} the acceptable {f3(wMin)} – {f3(wMax)} kg.
        </>
      ),
    });
  DIMS.forEach(d => {
    const v = dims[d.k];
    const [a, b] = data.dimRange[d.k];
    const nom = data.nominal[d.k];
    if (!dimOk[d.k])
      alerts.push({
        block: true,
        node: (
          <>
            <b>{d.name} out of range:</b> carton {d.name.toLowerCase()} is {f1(v)} cm, outside the acceptable {f1(a)} – {f1(b)} cm.
          </>
        ),
      });
    else if (Math.abs(v - nom) >= 0.05)
      alerts.push({
        block: false,
        node: (
          <>
            <b>Minor variance:</b> Carton {d.name.toLowerCase()} is {v > nom ? '+' : '−'}
            {f1(Math.abs(v - nom))} cm {v > nom ? 'above' : 'below'} the standard ({f1(nom)} cm) but within the acceptable range ({v > nom ? `≤ ${f1(b)}` : `≥ ${f1(a)}`} cm).
          </>
        ),
      });
  });

  // Range slider: track spans half a range-width either side of the acceptable band.
  const pad = (wMax - wMin) / 2;
  const tMin = wMin - pad;
  const tMax = wMax + pad;
  const pos = (v: number) => Math.min(100, Math.max(0, ((v - tMin) / (tMax - tMin)) * 100));

  const go = async (kind: 'accept' | 'qc' | 'repack') => {
    if (kind === 'accept' && blocking) {
      toast.error('Cannot accept weight', `${blocking} measurement${blocking > 1 ? 's are' : ' is'} out of range. Repack or send to QC.`);
      return;
    }
    setBusy(kind);
    try {
      await repo.saveWeight({...st, accepted: kind === 'accept'});
      if (kind === 'accept') {
        toast.success('Weight accepted', `Chargeable weight ${f3(chargeable)} kg recorded.`);
        router.push(PP.station);
      } else if (kind === 'qc') {
        toast.info('Sent to QC', 'Carton queued for packing QC & seal verification.');
        router.push(PP.qc);
      } else {
        toast.info('Repack requested', 'Carton returned to the packing station for repacking.');
        router.push(PP.station);
      }
    } catch (e) {
      toast.error('Action failed', (e as Error).message);
      setBusy(null);
    }
  };

  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_260px]">
        {/* ---------- Column 1 ---------- */}
        <div className="min-w-0 space-y-5">
          <Card title="Weighing Station" icon={<Scale size={18} />} action={<PTag tone="orange">Connected</PTag>}>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)]">
              <div className="relative min-h-[150px] overflow-hidden rounded-2xl border border-line bg-muted">
                <Image src={data.stationPhoto} alt="Carton on the weighing scale" fill sizes="(min-width: 1280px) 160px, 50vw" className="object-cover" />
              </div>
              <div className="min-w-0 space-y-3">
                <div className="rounded-2xl border border-line bg-[#fff9f4] p-3 dark:bg-muted">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.76rem] text-ink-2">Measured Weight</span>
                    <button type="button" onClick={weighAgain} disabled={weighing} title="Weigh again" aria-label="Weigh again" className="grid size-6 place-items-center rounded-md text-brand hover:bg-orange-soft disabled:opacity-50">
                      {weighing ? <RefreshCw size={14} className="animate-spin" /> : <BarChart3 size={15} />}
                    </button>
                  </div>
                  <label className="mt-1 flex items-baseline gap-1">
                    <input
                      type="number"
                      step="0.001"
                      min={0}
                      inputMode="decimal"
                      aria-label="Measured weight in kg"
                      value={wText}
                      onChange={e => setWText(e.target.value)}
                      onBlur={e => commitWeight(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                      className={cn('w-full min-w-0 bg-transparent text-[1.9rem] leading-none font-bold tracking-tight outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none', !weightOk && 'text-red')}
                    />
                    <span className="text-[1rem] font-bold">kg</span>
                  </label>
                  <button type="button" onClick={weighAgain} disabled={weighing} className="mt-1 inline-flex items-center gap-1 text-[0.72rem] font-semibold text-brand hover:underline disabled:opacity-50">
                    <RefreshCw size={11} /> {weighing ? 'Reading scale…' : 'Weigh again'}
                  </button>
                </div>
                <div className="rounded-2xl border border-line bg-[#fff9f4] p-3 dark:bg-muted">
                  <div className="flex items-start justify-between gap-2 text-[0.76rem]">
                    <span className="text-ink-2">
                      Acceptable
                      <br />
                      Range
                    </span>
                    <span className="text-right font-bold">
                      {f3(wMin)} – {f3(wMax)}
                      <br className="sm:hidden" /> kg
                    </span>
                  </div>
                  <div className="relative mt-3 h-1.5 rounded-full bg-orange-soft" aria-hidden>
                    <span className="absolute inset-y-0 rounded-full bg-[#ffb37a]" style={{left: `${pos(wMin)}%`, right: `${100 - pos(wMax)}%`}} />
                    <span className={cn('absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow transition-[left]', weightOk ? 'bg-brand' : 'bg-red')} style={{left: `${pos(weight)}%`}} />
                  </div>
                </div>
              </div>
            </div>
          </Card>

          <Card
            title={
              <>
                Volumetric Weight<span className="ml-1 text-[0.74rem] font-normal text-ink-3">(Air/Express)</span>
              </>
            }
            icon={<Box size={18} />}
            action={
              <PTag tone="orange">
                L × W × H ÷ {data.divisor.toLocaleString('en-IN')}
              </PTag>
            }>
            <div className="grid gap-3 rounded-2xl border border-line bg-[#fff9f4] p-4 sm:grid-cols-2 dark:bg-muted">
              <div className="min-w-0 sm:border-r sm:border-line sm:pr-3">
                <p className="text-[1.55rem] font-bold tracking-tight">{f3(volumetric)} kg</p>
                <p className="mt-1 text-[0.72rem] text-ink-3">
                  ({f1(dims.l)} × {f1(dims.w)} × {f1(dims.h)}) ÷ {data.divisor.toLocaleString('en-IN')} = {f3(volumetric)} kg
                </p>
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-[0.76rem] text-ink-2">
                  Chargeable Weight <Info size={12} className="text-ink-3" />
                </p>
                <p className="mt-1 text-[1.2rem] font-bold">{f3(chargeable)} kg</p>
                <p className="mt-0.5 text-[0.72rem] text-ink-3">
                  Higher of actual ({f3(weight)} kg) and volumetric ({f3(volumetric)} kg)
                </p>
              </div>
            </div>
          </Card>

          <Card title="Verification Summary" icon={<CircleCheck size={18} />}>
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[330px] text-left text-[0.8rem]">
                <thead className="bg-muted/60 text-[0.74rem] text-ink-2">
                  <tr>
                    <th className="rounded-l-lg px-3 py-2.5 font-semibold">Check Item</th>
                    <th className="px-2 py-2.5 font-semibold">Measured</th>
                    <th className="px-2 py-2.5 font-semibold">Acceptable Range</th>
                    <th className="rounded-r-lg px-2 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <SumRow item="Weight (Actual)" measured={`${f3(weight)} kg`} range={`${f3(wMin)} – ${f3(wMax)} kg`} ok={weightOk} />
                  {DIMS.map(d => (
                    <SumRow key={d.k} item={d.name} measured={`${f1(dims[d.k])} cm`} range={`${f1(data.dimRange[d.k][0])} – ${f1(data.dimRange[d.k][1])} cm`} ok={dimOk[d.k]} />
                  ))}
                  <SumRow item="Volumetric Weight" measured={`${f3(volumetric)} kg`} range="—" tag="Reference" />
                  <SumRow item="Chargeable Weight" measured={`${f3(chargeable)} kg`} range="—" tag="Final" />
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* ---------- Column 2 ---------- */}
        <div className="min-w-0 space-y-5">
          <Card title="Dimension Measurement" icon={<Package size={18} />} action={<PTag tone="grey">Unit: cm</PTag>}>
            <div className="grid grid-cols-3 gap-2.5">
              {DIMS.map(d => (
                <label key={d.k} className={cn('flex min-w-0 flex-col items-center rounded-2xl border bg-[#fff9f4] px-1.5 py-3 text-center dark:bg-muted', dimOk[d.k] ? 'border-line' : 'border-red/50')}>
                  <span className="text-brand">{d.icon}</span>
                  <span className="mt-1 text-[0.72rem] text-ink-2">{d.label}</span>
                  <span className="mt-1 flex items-baseline justify-center">
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      inputMode="decimal"
                      aria-label={`${d.name} in cm`}
                      value={dText[d.k]}
                      onChange={e => setDText(t => ({...t, [d.k]: e.target.value}))}
                      onBlur={e => commitDim(d.k, e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                      className={cn('w-[3.4ch] min-w-0 bg-transparent text-right text-[1.35rem] font-bold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none', !dimOk[d.k] && 'text-red')}
                    />
                    <span className="text-[0.74rem] font-semibold text-ink-2">cm</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-3 rounded-2xl border border-line bg-[#fff9f4] px-3.5 py-3 dark:bg-muted">
              <p className="text-[0.74rem] text-ink-2">Acceptable Range (L × W × H)</p>
              <p className="mt-1 text-[0.82rem] font-bold">
                {DIMS.map(d => `${f1(data.dimRange[d.k][0])} – ${f1(data.dimRange[d.k][1])}`).join(' × ')} cm
              </p>
            </div>
          </Card>

          <Card title="Carton Preview" icon={<Package size={18} />}>
            <div className="relative rounded-2xl border border-line bg-muted/50 p-3">
              <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-muted">
                <Image key={photo} src={data.photos[photo]} alt={`Carton photo ${photo + 1} of ${data.photos.length}`} fill sizes="(min-width: 1280px) 320px, 90vw" className="fade-in object-cover" />
              </div>
              <button type="button" aria-label="Previous photo" onClick={() => setPhoto(p => (p - 1 + data.photos.length) % data.photos.length)} className="absolute top-1/2 left-1 grid size-7 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface shadow-card hover:text-brand">
                <ChevronLeft size={14} />
              </button>
              <button type="button" aria-label="Next photo" onClick={() => setPhoto(p => (p + 1) % data.photos.length)} className="absolute top-1/2 right-1 grid size-7 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface shadow-card hover:text-brand">
                <ChevronRight size={14} />
              </button>
            </div>
            <div className="mt-3 flex justify-center gap-2.5">
              {data.photos.map((p, i) => (
                <button key={p} type="button" aria-label={`Show photo ${i + 1}`} aria-current={i === photo} onClick={() => setPhoto(i)} className={cn('relative h-10 w-14 overflow-hidden rounded-lg border-2 transition', i === photo ? 'border-brand' : 'border-transparent opacity-80 hover:opacity-100')}>
                  <Image src={p} alt="" fill sizes="56px" className="object-cover" />
                </button>
              ))}
            </div>
          </Card>

          <Card title="Discrepancy & Alerts" icon={<TriangleAlert size={18} />} action={<PTag tone={blocking ? 'red' : alerts.length ? 'red' : 'green'}>{alerts.length ? `${alerts.length} Issue${alerts.length > 1 ? 's' : ''}` : 'No Issues'}</PTag>}>
            <div className="space-y-3">
              {alerts.map((a, i) => (
                <div key={i} className={cn('flex gap-2.5 rounded-2xl border px-3.5 py-3 text-[0.8rem] leading-relaxed', a.block ? 'border-red/30 bg-red-soft [&_b]:text-red' : 'border-brand/30 bg-orange-soft/60 [&_b]:text-brand')}>
                  <TriangleAlert size={15} className={cn('mt-0.5 shrink-0', a.block ? 'text-red' : 'text-brand')} />
                  <p>{a.node}</p>
                </div>
              ))}
              <div className="flex gap-2.5 rounded-2xl border border-line px-3.5 py-3 text-[0.8rem] leading-relaxed text-ink-2">
                <Info size={15} className="mt-0.5 shrink-0 text-ink-3" />
                <p>{blocking ? `${blocking} blocking issue${blocking > 1 ? 's' : ''}. Repack the carton or send it to QC before dispatch.` : 'No blocking issues. Continue if packaging is intact and seal is proper.'}</p>
              </div>
            </div>
          </Card>
        </div>

        {/* ---------- Column 3 ---------- */}
        <div className="grid min-w-0 gap-5 sm:grid-cols-2 lg:col-span-2 xl:col-span-1 xl:grid-cols-1">
          <Card title="Shipment Packaging Details" icon={<ClipboardList size={18} />}>
            <dl className="space-y-3 text-[0.8rem]">
              {data.shipment.map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-3">
                  <dt className="text-ink-2">{k}</dt>
                  <dd className="text-right font-bold">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card title="Shipping Readiness" icon={<Package size={18} />}>
            <div className="space-y-2.5">
              <Ready label="Weight Check" ok={weightOk} value={weightOk ? 'Within Range' : 'Out of Range'} />
              <Ready label="Dimension Check" ok={allDimsOk} value={allDimsOk ? 'Within Range' : 'Out of Range'} />
              <Ready label="Chargeable Weight" ok value={`${f3(chargeable)} kg`} plain />
              <Ready label="Packaging Status" ok={!blocking} value={blocking ? 'On Hold' : st.accepted ? 'Accepted' : 'Ready'} plain />
            </div>
          </Card>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-3 pt-1">
        <button type="button" onClick={() => go('repack')} disabled={busy !== null} className={pbtn('white', 'h-12 px-6')}>
          <Package size={16} className="text-brand" /> Repack
        </button>
        <button type="button" onClick={() => go('qc')} disabled={busy !== null} className={pbtn('white', 'h-12 px-6')}>
          <ShieldCheck size={16} className="text-brand" /> Send to QC
        </button>
        <button type="button" onClick={() => go('accept')} disabled={busy !== null} className={pbtn('orange', 'h-12 px-7')}>
          <Check size={16} strokeWidth={3} /> {busy === 'accept' ? 'Accepting…' : 'Accept Weight'}
        </button>
      </div>
    </>
  );
}

function Card({title, icon, action, children}: {title: ReactNode; icon: ReactNode; action?: ReactNode; children: ReactNode}) {
  return (
    <section className="min-w-0 rounded-[20px] border border-line bg-surface p-4 shadow-card">
      <div className="mb-3.5 flex items-start gap-2">
        <span className="mt-0.5 text-brand">{icon}</span>
        <h2 className="min-w-0 flex-1 text-[1.02rem] font-bold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function SumRow({item, measured, range, ok, tag}: {item: string; measured: string; range: string; ok?: boolean; tag?: string}) {
  return (
    <tr className="border-b border-line last:border-0">
      <td className="px-3 py-3 text-ink">{item}</td>
      <td className="px-2 py-3 font-bold">{measured}</td>
      <td className="px-2 py-3 text-ink-3">{range}</td>
      <td className="px-2 py-3">
        {tag ? (
          <PTag tone="grey">{tag}</PTag>
        ) : ok ? (
          <span className="inline-flex items-start gap-1 rounded-xl bg-orange-soft px-2 py-1 text-[0.72rem] leading-tight font-semibold text-brand">
            <Check size={11} strokeWidth={3} className="mt-px shrink-0" /> Within Range
          </span>
        ) : (
          <span className="inline-flex items-start gap-1 rounded-xl bg-red-soft px-2 py-1 text-[0.72rem] leading-tight font-semibold text-red">
            <TriangleAlert size={11} className="mt-px shrink-0" /> Out of Range
          </span>
        )}
      </td>
    </tr>
  );
}

function Ready({label, value, ok, plain}: {label: string; value: string; ok: boolean; plain?: boolean}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-line bg-[#fff9f4] px-3 py-2.5 text-[0.8rem] dark:bg-muted">
      <span className={cn('grid size-4 shrink-0 place-items-center rounded-full', ok ? 'bg-orange-soft text-brand' : 'bg-red-soft text-red')}>{ok ? <Check size={10} strokeWidth={3} /> : <TriangleAlert size={9} />}</span>
      <span className="min-w-0 flex-1 text-ink-2">{label}</span>
      <span className={cn('text-right font-bold', plain ? 'text-ink' : ok ? 'text-brand' : 'text-red')}>{value}</span>
    </div>
  );
}
