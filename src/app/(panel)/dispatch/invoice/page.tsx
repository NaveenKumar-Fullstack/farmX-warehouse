'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, Check, CircleDollarSign, Download, FileText, Package, Plus, RefreshCw, Truck, UserRound, Zap} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {DR} from '@/components/dispatch/DispatchKit';
import {AddDocDialog, EwayDialog} from '@/components/dispatch/exec/DocDialogs';
import {DocButton, dt, EKV, kg, Notice, num, refusal, rupees, SHIP_TONE, ShipmentPicker, words} from '@/components/dispatch/exec/ExecKit';
import {ReasonDialog} from '@/components/fulfilment/FlowScreens';
import {PBtn, PCard, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ApiErrorState, PageSkeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {dispatchDocsRepository as repo, type DispatchDocuments, type DocReference, type Readiness} from '@/repositories/dispatch-docs.repository';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import {qualityRepository} from '@/repositories/quality.repository';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

export default function InvoicePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Screen />
    </Suspense>
  );
}

function Head({shipment, children}: {shipment?: string; children?: ReactNode}) {
  return (
    <div className="flex flex-wrap items-start gap-4">
      <div className="min-w-0 flex-1 basis-72 space-y-1.5">
        <Link href={DR.documents} className="inline-flex items-center gap-2 text-[0.76rem] font-semibold tracking-wider text-ink-2 uppercase hover:text-brand">
          <ArrowLeft size={14} /> Back to documents
        </Link>
        <h1 className="text-[clamp(1.5rem,2.4vw,1.85rem)] leading-tight font-bold tracking-tight">07.06 Invoice, Challan &amp; E-way Bill</h1>
        <p className="flex flex-wrap items-center gap-2 text-[0.88rem] text-ink-2">
          Billing and statutory documents of one shipment
          {shipment ? <span className="rounded-md border border-line bg-surface px-2 py-0.5 text-[0.8rem] font-semibold text-ink">{shipment}</span> : null}
        </p>
      </div>
      {children}
    </div>
  );
}

function Screen() {
  const id = useSearchParams().get('shipment');
  if (id) return <Shipment key={id} id={id} />;
  return (
    <div className="space-y-5">
      <Head />
      <ShipmentPicker href={s => `${DR.invoice}?shipment=${s}`} sub="Open a shipment to prepare its documents." />
    </div>
  );
}

const INVOICE: Record<string, {label: string; tone: StatusTone}> = {
  ISSUED: {label: 'Issued', tone: 'green'},
  PENDING: {label: 'Being prepared', tone: 'amber'},
  UPDATING: {label: 'Being updated', tone: 'amber'},
  NOT_ISSUED: {label: 'Not issued yet', tone: 'grey'},
  FAILED: {label: 'Failed', tone: 'red'},
};
const EWAY: Record<string, {label: string; tone: StatusTone}> = {
  ENTERED: {label: 'Entered', tone: 'green'},
  NOT_REQUIRED: {label: 'Not needed', tone: 'grey'},
  NOT_ENTERED: {label: 'Missing', tone: 'red'},
  EXPIRED: {label: 'Expired', tone: 'red'},
};

function Shipment({id}: {id: string}) {
  const [n, setN] = useState(0);
  const docs = useLoad(sig => repo.documents(id, sig), [id, n]);
  const ready = useLoad(sig => repo.readiness(id, sig), [id, n]);
  const refresh = () => setN(x => x + 1);
  if (docs.status === 'error' && !docs.data) return <ApiErrorState error={docs.error} onRetry={docs.retry} />;
  if (!docs.data) return <PageSkeleton />;
  return <Detail id={id} d={docs.data} ready={ready} refresh={refresh} />;
}

function Detail({id, d, ready, refresh}: {id: string; d: DispatchDocuments; ready: {status: string; data?: Readiness; error?: unknown; retry: () => void}; refresh: () => void}) {
  const can = useCan();
  const mayDocs = can('logistics.dispatch_assign');
  const mayInvoice = can('fulfilment.manage');
  const w = useWrite();
  const [add, setAdd] = useState<'EWAY_BILL' | 'LR_COPY' | null>(null);
  const [mode, setMode] = useState<'vehicle' | 'extend' | null>(null);
  const [cancel, setCancel] = useState<DocReference | null>(null);

  const ewbNo = d.ewayBill.refNo;
  const bill = useLoad(async sig => (ewbNo ? ((await qualityRepository.ewayBills({q: ewbNo, limit: 20}, {signal: sig})).items.find(b => b.ewbNo === ewbNo && b.status !== 'CANCELLED') ?? null) : null), [ewbNo, d]);
  const customer = useLoad(sig => flow.orderCustomer(d.orderId, sig), [d.orderId]);
  const lines = useLoad(sig => flow.shipmentLines(id, sig), [id]);
  const items = useLoad(sig => flow.orderItems(d.orderId, sig), [d.orderId]);

  const inv = INVOICE[d.invoice.status] ?? {label: words(d.invoice.status), tone: 'grey' as StatusTone};
  const eway = EWAY[d.ewayBill.status] ?? {label: words(d.ewayBill.status), tone: 'grey' as StatusTone};
  const r = ready.data;
  const trip = r?.trip ?? null;
  const gone = !!trip?.departedAt;
  const open = !['DELIVERED', 'FULFILLED', 'CANCELLED', 'RETURNED_TO_WAREHOUSE'].includes(d.status);
  const steps = [
    {label: 'Payment', done: d.payment.verified},
    {label: 'GST invoice', done: d.invoice.status === 'ISSUED'},
    {label: 'E-way bill', done: d.ewayBill.status === 'ENTERED' || d.ewayBill.status === 'NOT_REQUIRED'},
    {label: 'LR copy', done: d.lrCopy !== null},
    {label: 'Dispatched', done: gone || !open},
  ];
  const current = steps.findIndex(s => !s.done);

  return (
    <div className="space-y-5 pb-2">
      <Head shipment={d.shipmentNo}>
        <PBtn href={DR.invoice} className="h-10 text-[0.84rem]">
          Change shipment
        </PBtn>
      </Head>

      {/* Stepper */}
      <ol aria-label="Document steps" className="flex items-center gap-2 overflow-x-auto rounded-[18px] border border-line bg-surface px-5 py-3.5 shadow-card">
        {steps.map((s, i) => (
          <li key={s.label} className={cn('flex items-center gap-2', i < steps.length - 1 && 'min-w-fit flex-1')} aria-current={i === current ? 'step' : undefined}>
            <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-[0.74rem] font-bold', s.done ? 'bg-brand text-white' : i === current ? 'bg-brand text-white ring-4 ring-orange-soft' : 'border border-line-strong text-ink-2')}>{s.done ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
            <span className={cn('text-[0.84rem] whitespace-nowrap', s.done || i === current ? 'font-semibold text-ink' : 'text-ink-2')}>{s.label}</span>
            {i < steps.length - 1 ? <span className={cn('h-0.5 min-w-4 flex-1 rounded', s.done ? 'bg-brand' : 'bg-line')} /> : null}
          </li>
        ))}
      </ol>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div className="min-w-0 space-y-5">
          <div className="grid items-stretch gap-5 lg:grid-cols-2">
            {/* Invoice */}
            <PCard title="GST Invoice" icon={<FileText size={17} />} action={<PTag tone={inv.tone}>{inv.label}</PTag>}>
              <EKV k="Invoice no." v={d.invoice.docNo ?? '—'} />
              <EKV k="Issued" v={dt(d.invoice.issuedAt)} />
              {d.invoice.replacedDocNo ? <EKV k="Replaces" v={d.invoice.replacedDocNo} /> : null}
              {r && d.invoice.docNo ? <EKV k="Matches the packed goods" v={r.invoice.matchesPacked ? 'Yes' : 'No, updated at departure'} /> : null}
              {d.invoice.error ? (
                <div className="mt-3">
                  <Notice tone="red">{d.invoice.error}</Notice>
                </div>
              ) : null}
              {d.invoice.status === 'NOT_ISSUED' ? <p className="mt-2 text-[0.8rem] text-ink-3">{d.invoice.invoiceAt === 'GATE_OUT' ? 'The invoice is created when the trip departs.' : 'The invoice is created automatically after the order is confirmed.'}</p> : null}
              <div className="mt-4 flex flex-wrap gap-2.5">
                <DocButton disabled={!d.invoice.docNo} load={() => repo.invoicePdf(id)} name={`${d.invoice.docNo ?? d.shipmentNo}.pdf`} className={pbtn('white', 'h-10 flex-1 text-[0.84rem]')}>
                  <Download size={15} /> Invoice PDF
                </DocButton>
                {d.invoice.canRetry && mayInvoice ? (
                  <button
                    type="button"
                    disabled={w.busy}
                    onClick={async () => {
                      const ok = await w.run(async k => (await repo.retryInvoice(id, k), true), {success: 'The invoice is being created again', reload: refresh, onError: refusal('Could not create the invoice', refresh)});
                      if (ok) refresh();
                    }}
                    className={pbtn('orange', 'h-10 flex-1 text-[0.84rem]')}>
                    <RefreshCw size={15} /> Try again
                  </button>
                ) : null}
              </div>
            </PCard>

            {/* E-way bill */}
            <PCard title="E-way Bill" icon={<Zap size={17} />} action={<PTag tone={eway.tone}>{eway.label}</PTag>}>
              <EKV k="E-way bill no." v={ewbNo ?? '—'} />
              <EKV k="Valid until" v={dt(d.ewayBill.validUntil)} />
              <EKV k="Vehicle" v={bill.data?.vehicleNo ?? '—'} />
              <p className="mt-2 text-[0.8rem] text-ink-3">Needed when the goods are worth more than {rupees(d.ewayBill.thresholdPaise / 100)}. It is generated on the GST portal and entered here.</p>
              {mayDocs && open ? (
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {ewbNo && bill.data ? (
                    <>
                      <button type="button" onClick={() => setMode('vehicle')} className={pbtn('white', 'h-10 flex-1 text-[0.84rem]')}>
                        Change vehicle
                      </button>
                      <button type="button" onClick={() => setMode('extend')} className={pbtn('white', 'h-10 flex-1 text-[0.84rem]')}>
                        Extend
                      </button>
                    </>
                  ) : null}
                  {!ewbNo ? (
                    <button type="button" onClick={() => setAdd('EWAY_BILL')} className={pbtn(d.ewayBill.required ? 'orange' : 'white', 'h-10 flex-1 text-[0.84rem]')}>
                      <Plus size={15} /> Enter e-way bill
                    </button>
                  ) : null}
                </div>
              ) : null}
            </PCard>
          </div>

          <div className="grid items-stretch gap-5 lg:grid-cols-2">
            <PCard title="Consignee" icon={<UserRound size={17} />} note="(Bill to / Ship to)">
              <Block s={customer} h="h-24">
                {c => (
                  <div className="min-w-0 text-[0.86rem]">
                    <p className="font-semibold break-words">{c.farm.name ?? c.name ?? '—'}</p>
                    {c.farm.name && c.name ? <p className="text-ink-2">{c.name}</p> : null}
                    <p className="mt-1 leading-relaxed break-words text-ink-2">{c.address.formatted ?? ([c.address.line1, c.address.village, c.address.mandal, c.address.district, c.address.pinCode].filter(Boolean).join(', ') || 'No address')}</p>
                    {c.phone ? <p className="mt-1 text-ink-2">{c.phone}</p> : null}
                  </div>
                )}
              </Block>
            </PCard>
            <PCard title="Vehicle & Dispatch" icon={<Truck size={17} />}>
              <Block s={ready} h="h-24">
                {x => (
                  <>
                    <EKV
                      k="Trip"
                      v={
                        x.trip ? (
                          <Link href={`${DR.scanOut}?trip=${x.trip.id}`} className="text-brand hover:underline">
                            {x.trip.tripNo}
                          </Link>
                        ) : (
                          'Not assigned yet'
                        )
                      }
                    />
                    <EKV k="Vehicle" v={x.trip?.vehicleRegNo ?? '—'} />
                    <EKV k="Driver" v={x.trip?.driverName ?? '—'} />
                    <EKV k="Departure" v={dt(x.trip?.departedAt ?? x.trip?.plannedDepartAt)} />
                  </>
                )}
              </Block>
            </PCard>
          </div>

          <PCard title="Line Items" icon={<Package size={17} />}>
            <Block s={lines} h="h-32">
              {rows => (
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[560px] text-left text-[0.84rem]">
                    <thead className="bg-table-head text-[0.7rem] font-semibold tracking-wide text-ink-2 uppercase">
                      <tr>
                        <th className="px-3 py-3">Product</th>
                        <th className="px-3 py-3">SKU</th>
                        <th className="px-3 py-3 text-right">Ordered</th>
                        <th className="px-3 py-3 text-right">Packed</th>
                        <th className="px-3 py-3 text-right">Unit price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.length ? (
                        rows.map(l => {
                          const price = items.data?.find(i => i.variantId === l.variantId)?.unitPrice;
                          return (
                            <tr key={l.lineNo} className="border-t border-line">
                              <td className="px-3 py-3.5">
                                <p className="font-semibold">{l.name ?? '—'}</p>
                                <p className="text-[0.76rem] text-ink-2">{l.packLabel ?? ''}</p>
                              </td>
                              <td className="px-3 py-3.5 break-all">{l.sku ?? '—'}</td>
                              <td className="px-3 py-3.5 text-right">{num(l.ordered)}</td>
                              <td className="px-3 py-3.5 text-right font-semibold">{num(l.packed)}</td>
                              <td className="px-3 py-3.5 text-right whitespace-nowrap">{rupees(price)}</td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={5} className="px-3 py-8 text-center text-ink-3">
                            This shipment has no items.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </Block>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-orange-soft px-3.5 py-3">
              <span className="text-[0.84rem] font-semibold text-brand">Shipment value</span>
              <span className="text-[1.15rem] font-bold">{rupees(r?.value)}</span>
            </div>
            <p className="mt-2 text-[0.78rem] text-ink-3">The tax split is printed on the GST invoice.</p>
          </PCard>

          <PCard
            title="LR Copy & Document History"
            icon={<FileText size={17} />}
            action={
              mayDocs && open && !d.lrCopy ? (
                <button type="button" onClick={() => setAdd('LR_COPY')} className={pbtn('outline-orange', 'h-9 px-3.5 text-[0.84rem]')}>
                  <Plus size={15} /> Add LR copy
                </button>
              ) : undefined
            }>
            {d.references.length ? (
              <ul className="divide-y divide-line">
                {d.references.map(x => (
                  <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-[0.84rem]">
                    <div className="min-w-0 flex-1 basis-52">
                      <p className="font-semibold break-words">
                        {x.docType === 'EWAY_BILL' ? 'E-way bill' : 'LR copy'} {x.refNo ?? ''}
                      </p>
                      <p className="text-[0.76rem] break-words text-ink-2">
                        Added {dt(x.createdAt)}
                        {x.note ? ` · ${x.note}` : ''}
                        {x.cancelReason ? ` · Cancelled: ${x.cancelReason}` : ''}
                      </p>
                    </div>
                    <PTag tone={x.status === 'ACTIVE' ? 'green' : 'grey'}>{words(x.status)}</PTag>
                    {x.fileUrl ? (
                      <a href={x.fileUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">
                        Open file
                      </a>
                    ) : null}
                    {mayDocs && open && x.status === 'ACTIVE' ? (
                      <button type="button" onClick={() => setCancel(x)} className="font-semibold text-red hover:underline">
                        Cancel
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl bg-muted px-3 py-6 text-center text-[0.84rem] text-ink-3">No e-way bill or LR copy has been added.</p>
            )}
          </PCard>
        </div>

        {/* Right column */}
        <div className="min-w-0 space-y-5">
          <PCard title="Shipment" icon={<Package size={17} />} action={<PTag tone={SHIP_TONE[d.status] ?? 'blue'}>{words(d.status)}</PTag>}>
            <EKV k="Order" v={d.orderNo} />
            <EKV k="Boxes" v={num(r?.packages.total)} />
            <EKV k="Weight" v={kg(r?.weightKg)} />
            <EKV k="Deliver by" v={dt(r?.slaDueAt)} />
            <EKV k="Quality hold" v={r ? (r.holdActive ? 'On hold' : 'None') : '—'} />
            <EKV k="Packing check" v={r ? (r.packingQc.passed ? 'Passed' : 'Not passed') : '—'} />
          </PCard>

          <PCard title="Payment" icon={<CircleDollarSign size={17} />} action={<PTag tone={d.payment.verified ? 'green' : 'amber'}>{d.payment.verified ? 'Paid' : 'Waiting'}</PTag>}>
            <EKV k="Type" v={d.payment.label} />
            <EKV k="Method" v={[d.payment.method, d.payment.instrument].filter(Boolean).join(' · ') || '—'} />
            <EKV k="Paid on" v={dt(d.payment.paidAt)} />
            <EKV k="Outstanding" v={rupees(d.payment.outstandingPaise / 100)} />
          </PCard>

          <PCard title="Delivery Challan" icon={<FileText size={17} />}>
            <p className="text-[0.84rem] text-ink-2">List of the packed boxes that travels with the driver.</p>
            <DocButton load={() => repo.challanPdf(id)} name={`${d.shipmentNo}-challan.pdf`} className={pbtn('white', 'mt-3 h-10 w-full text-[0.84rem]')}>
              <Download size={15} /> Challan PDF
            </DocButton>
          </PCard>

          {trip ? (
            <PBtn href={`${gone ? DR.tracking : DR.scanOut}?trip=${trip.id}`} variant="orange" className="w-full">
              {gone ? 'Track the trip' : 'Go to scan-out'} <ArrowRight size={16} />
            </PBtn>
          ) : open && ready.status === 'success' ? (
            <PBtn href={DR.ready} variant="orange" className="w-full">
              Assign a trip <ArrowRight size={16} />
            </PBtn>
          ) : null}
        </div>
      </div>

      <AddDocDialog shipmentId={id} shipmentNo={d.shipmentNo} type={add} onClose={() => setAdd(null)} onSaved={refresh} />
      <EwayDialog bill={bill.data ?? null} mode={mode} onClose={() => setMode(null)} onSaved={refresh} />
      <ReasonDialog
        open={cancel !== null}
        title="Cancel the document"
        sub={cancel ? `${cancel.docType === 'EWAY_BILL' ? 'E-way bill' : 'LR copy'} ${cancel.refNo ?? ''}` : undefined}
        primary="Cancel document"
        tone="red"
        busy={w.busy}
        fieldErrors={w.fieldErrors}
        onClose={() => setCancel(null)}
        onSubmit={async reason => {
          if (!cancel) return;
          const ok = await w.run(async k => (await repo.cancelDocument(id, cancel.id, reason, k), true), {success: 'Document cancelled', reload: refresh, onError: refusal('Could not cancel the document', refresh)});
          if (ok) {
            setCancel(null);
            refresh();
          }
        }}
      />
    </div>
  );
}
