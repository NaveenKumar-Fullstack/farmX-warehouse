'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useMemo, useRef, useState, type ReactNode} from 'react';
import {AlertTriangle, Box, Camera, Check, CircleCheck, CircleDollarSign, Clock, Download, FileText, MapPin, Maximize2, PenLine, Phone, Printer, ShieldCheck, Truck, User, X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {DHeader, DR, FlowStepper} from '@/components/dispatch/DispatchKit';
import {day, DocButton, dt, ECard, EKV, ETitle, kg, Notice, num, refusal, rupees, SHIP_TONE, ShipmentPicker, words} from '@/components/dispatch/exec/ExecKit';
import {PodForm} from '@/components/dispatch/exec/PodForm';
import {ReasonDialog} from '@/components/fulfilment/FlowScreens';
import {FlowField, fieldCls} from '@/components/gate/FieldModal';
import {LiveMap, type MapPin as Pin} from '@/components/maps/LiveMap';
import {PBtn, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ApiErrorState, PageSkeleton} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {istToday} from '@/lib/dateRange';
import {cn} from '@/lib/hooks';
import {toPoint} from '@/lib/maps';
import {dispatchDocsRepository, type Readiness} from '@/repositories/dispatch-docs.repository';
import {dispatchExecRepository as repo, type PodExtras, type SettleResolution} from '@/repositories/dispatch-exec.repository';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import type {DeliveryAttempts, DispatchSummary, ShipmentLine, ShipmentPod} from '@/repositories/fulfilment-flow.types';
import {useCan} from '@/store/shell';

type Delivered = Extract<ShipmentPod, {delivered: true}> & PodExtras;

export default function ProofOfDeliveryPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Screen />
    </Suspense>
  );
}

function Screen() {
  const id = useSearchParams().get('shipment');
  return (
    <div className="space-y-5">
      <DHeader
        crumbs={[{label: '07 Dispatch & Delivery', href: DR.dashboard}, {label: '07.15 Proof of Delivery'}]}
        title="Proof of Delivery"
        subtitle="Capture, check and close the delivery with the receiver's proof."
        right={
          <div className="no-scrollbar max-w-full overflow-x-auto">
            <FlowStepper active={5} />
          </div>
        }
      />
      <Kpis />
      {id ? <Pod key={id} id={id} /> : <ShipmentPicker href={s => `${DR.pod}?shipment=${s}`} start="in_transit" sub="Open a shipment to record or review its delivery." />}
    </div>
  );
}

function Kpis() {
  const {warehouseId} = useDashScope();
  const today = istToday();
  const k = useLoad(sig => flow.deliveredKpis({warehouseId, from: today, to: today}, sig), [warehouseId, today]);
  const d = k.data;
  const pct = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n}%`);
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      <Kpi icon={<Truck size={16} />} title="Delivered today" value={num(d?.delivered)} />
      <Kpi icon={<ShieldCheck size={16} />} title="With proof of delivery" value={pct(d?.podPct)} hint={d?.otpPct != null ? `${d.otpPct}% by delivery code` : undefined} />
      <Kpi icon={<AlertTriangle size={16} />} title="Failed today" value={num(d?.failed)} hint={d ? `${num(d.returned)} returned` : undefined} />
      <Kpi icon={<Clock size={16} />} title="On time today" value={pct(d?.onTimeDeliveryPct)} />
    </div>
  );
}

function Pod({id}: {id: string}) {
  const info = useLoad(sig => flow.dispatchSummary(id, sig), [id]);
  if (info.status === 'error' && !info.data) return <ApiErrorState error={info.error} onRetry={info.retry} />;
  if (!info.data) return <PageSkeleton />;
  return <Detail id={id} info={info.data} reload={info.retry} />;
}

function Detail({id, info, reload}: {id: string; info: DispatchSummary; reload: () => void}) {
  const can = useCan();
  const [n, setN] = useState(0);
  const pod = useLoad(sig => flow.pod(id, sig), [id, info.status, n]);
  const lines = useLoad(sig => flow.shipmentLines(id, sig), [id]);
  const tries = useLoad(sig => flow.deliveryAttempts(id, sig), [id, info.status, n]);
  const ready = useLoad(sig => dispatchDocsRepository.readiness(id, sig), [id, info.status]);
  const refresh = () => {
    reload();
    setN(x => x + 1);
  };
  const done = pod.data?.delivered ? (pod.data as Delivered) : null;
  const closed = info.status === 'DELIVERED' || info.status === 'FULFILLED';
  const trip = ready.data?.trip ?? null;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_316px]">
      <div className="min-w-0 space-y-5">
        {/* Hero */}
        <ECard className="flex flex-wrap items-center gap-5">
          <span className={cn('grid size-16 shrink-0 place-items-center rounded-2xl', closed ? 'bg-green-soft text-green' : 'bg-orange-soft text-brand')}>{closed ? <CircleCheck size={30} /> : <Truck size={30} />}</span>
          <div className="min-w-0 flex-1 basis-64">
            <PTag tone={SHIP_TONE[info.status] ?? 'blue'} check={closed}>
              {words(info.status)}
            </PTag>
            <h2 className="mt-2 text-[1.35rem] leading-tight font-bold break-words">{info.orderNo ? `Order ${info.orderNo}` : info.shipmentNo}</h2>
            <p className="mt-1 text-[0.84rem] text-ink-2">
              Shipment {info.shipmentNo}
              {trip ? (
                <>
                  {' · '}
                  <Link href={`${DR.tracking}?trip=${trip.id}`} className="font-semibold text-brand hover:underline">
                    Trip {trip.tripNo}
                  </Link>
                </>
              ) : null}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-[0.82rem]">
              <Chip>
                <MapPin size={14} className="shrink-0 text-brand" /> {[info.destination.district, info.destination.pinCode].filter(Boolean).join(' · ') || '—'}
              </Chip>
              <Chip>
                <Box size={14} className="shrink-0 text-ink-2" /> {kg(info.grossWeightKg)}
              </Chip>
              {trip?.vehicleRegNo ? (
                <Chip>
                  <Truck size={14} className="shrink-0 text-ink-2" /> {trip.vehicleRegNo}
                </Chip>
              ) : null}
            </div>
          </div>
          <PBtn href={DR.pod} className="h-10 text-[0.84rem]">
            Change shipment
          </PBtn>
        </ECard>

        <ECard>
          <ETitle icon={<User size={17} />}>Customer</ETitle>
          <div className="mt-2 grid gap-x-8 md:grid-cols-2">
            <EKV k="Name" v={info.customer.name ?? '—'} />
            <EKV k="Farm" v={info.customer.farmName ?? '—'} />
            <EKV
              k="Phone"
              v={
                info.customer.phone ? (
                  <a href={`tel:${info.customer.phone}`} className="inline-flex items-center gap-1.5 hover:text-brand">
                    <Phone size={13} /> {info.customer.phone}
                  </a>
                ) : (
                  '—'
                )
              }
            />
            <EKV k="Address" v={info.destination.formatted ?? '—'} />
          </div>
        </ECard>

        {closed ? (
          <Block s={pod} h="h-72">
            {() => (done ? <Evidence pod={done} lines={lines.data ?? []} /> : <Notice tone="grey">No proof of delivery is stored for this shipment.</Notice>)}
          </Block>
        ) : (
          <Block s={lines} h="h-72">
            {l => <PodForm shipmentId={id} status={info.status} lines={l} customer={info.customer.name} reload={refresh} />}
          </Block>
        )}
      </div>

      {/* Right column */}
      <div className="min-w-0 space-y-5">
        <ECard>
          <ETitle icon={<FileText size={17} />}>Delivery Summary</ETitle>
          <div className="mt-2">
            <EKV k="Delivered" v={dt(done?.deliveredAt)} />
            <EKV k="Received by" v={done?.receiverName ?? '—'} />
            <EKV k="On time" v={done?.onTime == null ? '—' : done.onTime ? 'Yes' : 'No'} />
            <EKV k="Boxes received" v={num(done?.seals.receivedPackages)} />
            <EKV k="Attempts" v={num(tries.data?.deliveryAttempts)} />
          </div>
        </ECard>

        <ECard>
          <ETitle icon={<Clock size={17} />}>Delivery Timeline</ETitle>
          <DeliverySteps info={info} ready={ready.data} done={done} tries={tries.data} />
        </ECard>

        <ECard>
          <ETitle icon={<CircleDollarSign size={17} />}>Payment</ETitle>
          <div className="mt-2">
            <EKV k="Order value" v={rupees(done?.payment?.orderValue ?? ready.data?.value)} />
            <EKV k="Paid" v={rupees(done?.payment?.paid)} />
            <EKV k="Balance" v={rupees(done?.payment?.balance)} />
            <EKV k="Status" v={done?.payment ? <PTag tone={done.payment.status === 'PAID' ? 'green' : 'amber'}>{words(done.payment.status)}</PTag> : ready.data ? <PTag tone={ready.data.payment.verified ? 'green' : 'amber'}>{ready.data.payment.label}</PTag> : '—'} />
          </div>
        </ECard>

        {closed && can('fulfilment.manage') ? <Review id={id} info={info} reload={refresh} /> : null}

        <div className="grid gap-2.5">
          <DocButton load={() => dispatchDocsRepository.challanPdf(id)} name={`${info.shipmentNo}-challan.pdf`} className={pbtn('white', 'h-11 w-full text-[0.86rem]')}>
            <Download size={15} /> Delivery challan (PDF)
          </DocButton>
          <button type="button" onClick={() => window.print()} className={pbtn('white', 'h-11 w-full text-[0.86rem]')}>
            <Printer size={15} /> Print this page
          </button>
        </div>
      </div>
    </div>
  );
}

function Evidence({pod, lines}: {pod: Delivered; lines: ShipmentLine[]}) {
  const lat = pod.location?.lat;
  const lng = pod.location?.lng;
  const spot = useMemo<Pin[]>(() => [{key: 'pod', kind: 'done', label: 'Delivered here', sub: 'GPS position at delivery', at: toPoint(lat, lng)}], [lat, lng]);
  const [view, setView] = useState<number | null>(null);
  const photos = pod.photos.flatMap(p => (p.url ? [p.url] : []));
  const shown = view === null ? undefined : photos[view];
  return (
    <div className="space-y-5">
      <div className="grid items-stretch gap-5 md:grid-cols-2">
        <ECard>
          <ETitle icon={<ShieldCheck size={17} />}>Delivery Code</ETitle>
          {pod.otp.verified ? (
            <div className="mt-3">
              <Notice tone="green">Checked{pod.otp.verifiedAt ? ` on ${dt(pod.otp.verifiedAt)}` : ''}.</Notice>
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              <Notice>Delivered without the customer code. {pod.override?.approvedAt ? `Approved on ${dt(pod.override.approvedAt)}.` : 'Waiting for approval by a second person.'}</Notice>
              {pod.override?.reason ? <p className="text-[0.84rem] break-words text-ink-2">Reason: {pod.override.reason}</p> : null}
            </div>
          )}
          <div className="mt-3">
            <EKV k="Seals intact" v={pod.seals.intact === null ? '—' : pod.seals.intact ? 'Yes' : 'No'} />
            <EKV k="Seal numbers" v={pod.seals.sealNos.join(', ') || '—'} />
            <EKV k="Recorded by" v={words(pod.deliveredVia)} />
          </div>
        </ECard>
        <ECard>
          <ETitle icon={<PenLine size={16} />} note="(Receiver)">
            e-Signature
          </ETitle>
          <div className="mt-3 grid min-h-[144px] place-items-center rounded-xl border border-line bg-white p-3">
            {pod.signature?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pod.signature.url} alt={`Signature of ${pod.receiverName}`} className="max-h-[130px] max-w-full object-contain" />
            ) : (
              <p className="text-[0.82rem] text-[#8b909a]">No signature was taken.</p>
            )}
          </div>
          <p className="mt-2 text-center text-[0.84rem] font-semibold">{pod.receiverName}</p>
        </ECard>
      </div>

      {pod.location ? (
        <ECard>
          <ETitle icon={<MapPin size={17} />}>Delivery Location</ETitle>
          <LiveMap pins={spot} className="mt-3 h-[360px]" />
        </ECard>
      ) : null}

      <ECard>
        <ETitle icon={<Camera size={17} />} note={`${photos.length} photo${photos.length === 1 ? '' : 's'}`}>
          Photo Proof
        </ETitle>
        {photos.length ? (
          <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
            {photos.map((p, i) => (
              <button key={p} type="button" onClick={() => setView(i)} aria-label={`View photo ${i + 1}`} className="group relative aspect-square overflow-hidden rounded-lg border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p} alt={`Delivery photo ${i + 1}`} className="size-full object-cover transition group-hover:scale-105" />
                <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded bg-black/55 text-white">
                  <Maximize2 size={10} />
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-[0.84rem] text-ink-3">No photos were attached.</p>
        )}
      </ECard>

      <ECard>
        <ETitle icon={<Box size={17} />}>Delivered Items</ETitle>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-[0.84rem]">
            <thead className="text-[0.7rem] tracking-wide text-ink-2 uppercase">
              <tr className="border-b border-line">
                <th className="py-2.5 pr-3 font-semibold">Item</th>
                <th className="py-2.5 pr-3 text-right font-semibold">Sent</th>
                <th className="py-2.5 pr-3 text-right font-semibold">Delivered</th>
                <th className="py-2.5 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {pod.receivedLines.map(r => {
                const l = lines.find(x => x.lineNo === r.lineNo);
                const short = r.dispatched - r.delivered;
                return (
                  <tr key={r.lineNo} className="border-b border-line last:border-0">
                    <td className="py-3 pr-3">
                      <p className="font-semibold">{l?.name ?? l?.sku ?? `Line ${r.lineNo}`}</p>
                      <p className="text-[0.74rem] text-ink-3">{[l?.sku, l?.packLabel].filter(Boolean).join(' · ')}</p>
                    </td>
                    <td className="py-3 pr-3 text-right">{num(r.dispatched)}</td>
                    <td className="py-3 pr-3 text-right font-semibold">{num(r.delivered)}</td>
                    <td className="py-3 text-right">{short > 0 ? <PTag tone="red">{num(short)} short</PTag> : <PTag tone="green" check>In full</PTag>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ECard>

      <Modal open={!!shown} onClose={() => setView(null)} label="Photo proof" className="max-w-[720px]">
        {shown && view !== null ? (
          <>
            <div className="flex items-center gap-3 border-b border-line px-5 py-3">
              <p className="flex-1 font-bold">
                Photo {view + 1} of {photos.length}
              </p>
              <button type="button" onClick={() => setView(null)} aria-label="Close" className="rounded-lg p-1 text-ink-2 hover:bg-muted">
                <X size={18} />
              </button>
            </div>
            <div className="grid aspect-[4/3] place-items-center bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shown} alt={`Delivery photo ${view + 1}`} className="max-h-full max-w-full object-contain" />
            </div>
            <div className="flex justify-between gap-3 px-5 py-3">
              <button type="button" disabled={view === 0} onClick={() => setView(view - 1)} className={pbtn('white', 'h-10')}>
                Previous
              </button>
              <button type="button" disabled={view === photos.length - 1} onClick={() => setView(view + 1)} className={pbtn('white', 'h-10')}>
                Next
              </button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

const RESOLUTIONS: {key: SettleResolution; label: string}[] = [
  {key: 'CONFIRM_FULL', label: 'Everything was delivered (entry mistake)'},
  {key: 'REFUND_SHORTAGE', label: 'Refund the missing units'},
  {key: 'ATTACH_POD', label: 'Attach the missing proof'},
  {key: 'APPROVE_OVERRIDE', label: 'Approve the delivery without code'},
];
const REASON: Record<string, string> = {OTP_LOCK: 'Delivered without the code, approval needed', DISCREPANCY: 'Received less than sent', POD_MISSING: 'No photo or signature'};
const DEFAULT_FOR: Record<string, SettleResolution> = {OTP_LOCK: 'APPROVE_OVERRIDE', DISCREPANCY: 'REFUND_SHORTAGE', POD_MISSING: 'ATTACH_POD'};

/** POD review by the warehouse: confirm the delivery, then settle what differs. */
function Review({id, info, reload}: {id: string; info: DispatchSummary; reload: () => void}) {
  const mayApprove = useCan()('logistics.delivery_override');
  const w = useWrite();
  const fulfilled = info.status === 'FULFILLED';
  const s = useLoad(async sig => {
    if (!fulfilled) return null;
    const [row, head] = await Promise.all([flow.fulfilled({q: info.shipmentNo}, {page: 1, limit: 20}, sig), flow.shipment(id, sig)]);
    return {settlement: row.items.find(r => r.shipmentId === id)?.settlement ?? null, version: head.version};
  }, [id, fulfilled]);
  const [open, setOpen] = useState(false);
  const [how, setHow] = useState<SettleResolution>('CONFIRM_FULL');
  const [file, setFile] = useState<File | null>(null);
  const pick = useRef<HTMLInputElement>(null);
  const pending = s.data?.settlement?.status === 'PENDING';

  return (
    <ECard>
      <ETitle icon={<CircleCheck size={17} />}>POD Review</ETitle>
      {!fulfilled ? (
        <>
          <p className="mt-2 text-[0.82rem] text-ink-2">Check the proof, then confirm. Differences move to settlement.</p>
          <button
            type="button"
            disabled={w.busy}
            onClick={async () => {
              const r = await w.run(async k => (await repo.fulfil(id, k), true), {success: 'Delivery confirmed', reload, onError: refusal('Could not confirm the delivery', reload)});
              if (r) reload();
            }}
            className={pbtn('orange', 'mt-3 h-11 w-full text-[0.88rem]')}>
            <Check size={16} strokeWidth={3} /> Confirm proof of delivery
          </button>
        </>
      ) : (
        <Block s={s} h="h-16" className="mt-2">
          {d => (
            <>
              <div className="mt-2">
                <EKV k="Settlement" v={d?.settlement ? <PTag tone={pending ? 'amber' : 'green'}>{pending ? 'Pending' : 'Settled'}</PTag> : '—'} />
                {pending ? <EKV k="Reason" v={REASON[d?.settlement?.reason ?? ''] ?? words(d?.settlement?.reason)} /> : <EKV k="Settled" v={day(d?.settlement?.settledAt)} />}
              </div>
              {pending ? (
                <button
                  type="button"
                  onClick={() => {
                    setHow(DEFAULT_FOR[d?.settlement?.reason ?? ''] ?? 'CONFIRM_FULL');
                    setFile(null);
                    setOpen(true);
                  }}
                  className={pbtn('orange', 'mt-3 h-10 w-full text-[0.86rem]')}>
                  Settle
                </button>
              ) : null}
            </>
          )}
        </Block>
      )}

      <ReasonDialog
        open={open}
        title="Settle the delivery"
        sub={info.shipmentNo}
        primary="Settle"
        required={false}
        min={3}
        busy={w.busy}
        disabled={(how === 'ATTACH_POD' && !file) || (how === 'APPROVE_OVERRIDE' && !mayApprove)}
        fieldErrors={w.fieldErrors}
        onClose={() => setOpen(false)}
        onSubmit={async note => {
          const version = s.data?.version;
          if (version === undefined) return;
          const r = await w.run(
            async k => {
              const receipts = how === 'ATTACH_POD' && file ? [(await flow.uploadDocument(file)).receipt] : undefined;
              await repo.settle(id, {resolution: how, ...(receipts ? {receipts} : {}), ...(note ? {note} : {}), expectedVersion: version}, k);
              return true;
            },
            {success: 'Delivery settled', reload: s.retry, onError: refusal('Could not settle it', s.retry)},
          );
          if (r) {
            setOpen(false);
            s.retry();
            reload();
          }
        }}>
        <FlowField label="Decision" required>
          <select aria-label="Decision" value={how} onChange={e => setHow(e.target.value as SettleResolution)} className={fieldCls}>
            {RESOLUTIONS.filter(r => r.key !== 'APPROVE_OVERRIDE' || mayApprove).map(r => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        </FlowField>
        {how === 'ATTACH_POD' ? (
          <FlowField label="Proof (photo or PDF)" required>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => pick.current?.click()} className={pbtn('white', 'h-10 text-[0.84rem]')}>
                Choose file
              </button>
              <span className="min-w-0 flex-1 truncate text-[0.84rem] text-ink-2">{file?.name ?? 'No file chosen'}</span>
              <input ref={pick} type="file" accept="image/jpeg,image/png,application/pdf" hidden onChange={e => setFile(e.target.files?.[0] ?? null)} />
            </div>
          </FlowField>
        ) : null}
      </ReasonDialog>
    </ECard>
  );
}

function DeliverySteps({info, ready, done, tries}: {info: DispatchSummary; ready: Readiness | undefined; done: Delivered | null; tries: DeliveryAttempts | undefined}) {
  const rows: {label: string; at: string | null; note?: string | null; bad?: boolean}[] = [
    ...(ready?.invoice.issuedAt ? [{label: 'Invoice issued', at: ready.invoice.issuedAt}] : []),
    ...(ready?.packingQc.at ? [{label: 'Packing check passed', at: ready.packingQc.at}] : []),
    ...(info.transit?.departedAt ? [{label: 'Left the warehouse', at: info.transit.departedAt}] : []),
    ...(tries?.items ?? []).filter(t => t.outcome === 'FAILED').map(t => ({label: `Attempt ${t.attemptNo} failed`, at: t.at, note: t.reason, bad: true})),
    ...(done ? [{label: 'Delivered', at: done.deliveredAt, note: done.receiverName}] : []),
  ].sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''));
  if (!rows.length) return <p className="mt-3 text-[0.84rem] text-ink-3">Nothing has happened yet.</p>;
  return (
    <ol className="mt-4">
      {rows.map((t, i) => (
        <li key={`${t.label}${i}`} className="relative flex gap-3 pb-4 last:pb-0">
          {i < rows.length - 1 ? <span className="absolute top-5 left-[9px] h-full w-0.5 bg-brand/30" /> : null}
          <span className={cn('relative grid size-5 shrink-0 place-items-center rounded-full text-white', t.bad ? 'bg-red' : 'bg-brand')}>{t.bad ? <X size={11} strokeWidth={3} /> : <Check size={11} strokeWidth={3} />}</span>
          <div className="min-w-0">
            <p className="text-[0.84rem] font-semibold">{t.label}</p>
            <p className="text-[0.76rem] break-words text-ink-2">
              {dt(t.at)}
              {t.note ? ` · ${t.note}` : ''}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const Chip = ({children}: {children: ReactNode}) => <span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg border border-line px-3 py-1.5">{children}</span>;

const Kpi = ({icon, title, value, hint}: {icon: ReactNode; title: string; value: string; hint?: string}) => (
  <div className="min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card">
    <p className="flex items-center gap-2 text-[0.8rem] text-ink-2">
      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">{icon}</span>
      <span className="min-w-0">{title}</span>
    </p>
    <p className="mt-2 text-[1.5rem] leading-tight font-bold">{value}</p>
    {hint ? <p className="text-[0.72rem] text-ink-3">{hint}</p> : null}
  </div>
);
