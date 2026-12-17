'use client';
import {useState} from 'react';
import {errorMessage} from '@/api/errors';
import {saveFile} from '@/api/download';
import {useLoad} from '@/api/useOp';
import {Drawer} from '@/components/dashboard/DashKit';
import {Block, label, money, nf, pctText, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FlowCard, FlowPage, StageTag} from '@/components/fulfilment/FlowKit';
import {CountTabs, Facts, KpiRow, RangeSelect, Rows, SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {InvBtn} from '@/components/inventory/InvKit';
import {MiniSelect, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {ComingSoon} from '@/components/ui/ApiStates';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import type {DeliveredFilter, DeliveryRow, ExportType, FulfilledFilter, FulfilledTab} from '@/repositories/fulfilment-flow.types';
import {toast} from '@/store';

const VIEWS = [
  {key: 'delivered', label: 'Delivered (W3.09)'},
  {key: 'fulfilled', label: 'Fulfilled & settled (W3.10)'},
] as const;
const STATUS = {'All outcomes': undefined, Delivered: 'DELIVERED', 'Delivery failed': 'DELIVERY_FAILED', Returned: 'RETURNED_TO_WAREHOUSE'} as const;
const EXPORT_LABEL: Record<ExportType, string> = {POD_ARCHIVE: 'POD archive', DELIVERED_CSV: 'Delivered CSV', FULFILLED_CSV: 'Fulfilled CSV'};

export default function DeliveredPage() {
  const {warehouseId, period} = useDashScope();
  const [view, setView] = useState<(typeof VIEWS)[number]['key']>('delivered');
  const [status, setStatus] = useState<keyof typeof STATUS>('All outcomes');
  const [ftab, setFtab] = useState<FulfilledTab>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<DeliveryRow | null>(null);
  const [exTick, setExTick] = useState(0);
  const month = period.to.slice(0, 7);

  const dk = useLoad(sig => (view === 'delivered' ? repo.deliveredKpis({warehouseId, from: period.from, to: period.to}, sig) : Promise.resolve(null)), [view, warehouseId, period.from, period.to]);
  const fk = useLoad(sig => (view === 'fulfilled' ? repo.fulfilledKpis({warehouseId, month}, sig) : Promise.resolve(null)), [view, warehouseId, month]);
  const dFilter: DeliveredFilter = {warehouseId, status: STATUS[status], q: q || undefined, from: period.from, to: period.to};
  const fFilter: FulfilledFilter = {warehouseId, tab: ftab, q: q || undefined, month};
  const list = useList((p, sig) => (view === 'delivered' ? repo.delivered(dFilter, p, sig) : repo.fulfilled(fFilter, p, sig)), [view, JSON.stringify(view === 'delivered' ? dFilter : fFilter)]);
  const exports = useList((p, sig) => repo.exports(p.cursor, sig), [exTick], 'cursor');
  const w = useWrite();

  const startExport = async (type: ExportType) => {
    const r = await w.run(key => repo.createExport({type, filters: {warehouseId, from: period.from, to: period.to}}, {idempotencyKey: key}));
    if (r) {
      toast.success(`${EXPORT_LABEL[type]} queued`, 'It appears under Exports when ready.');
      setExTick(t => t + 1);
    }
  };
  const download = async (id: string) => {
    try {
      const job = await repo.exportJob(id);
      if (!job.downloadable) {
        toast.info('Not ready yet', `Status: ${label(job.status)}`);
        setExTick(t => t + 1);
        return;
      }
      saveFile(await repo.exportDownload(id), 'export.csv');
    } catch (e) {
      toast.error('Download failed', errorMessage(e));
    }
  };

  return (
    <FlowPage slug="delivered" section="Delivered / Fulfilled" sectionSub="Proof of delivery, OTP, attempts and settlement for prepaid orders." sectionSmall actions={<RangeSelect />}>
      <CountTabs tabs={VIEWS} value={view} onChange={setView} />
      {view === 'delivered' ? (
        <Block s={dk} h="h-24">
          {k =>
            k ? (
              <KpiRow
                items={[
                  {label: 'Delivered', value: nf(k.delivered), hint: `${k.from} – ${k.to}`},
                  {label: 'On-time delivery', value: pctText(k.onTimeDeliveryPct)},
                  {label: 'POD captured', value: pctText(k.podPct)},
                  {label: 'OTP verified', value: pctText(k.otpPct)},
                  {label: 'Failed', value: nf(k.failed), tone: k.failed ? 'red' : undefined},
                  {label: 'Returned', value: nf(k.returned)},
                ]}
              />
            ) : (
              <span />
            )
          }
        </Block>
      ) : (
        <Block s={fk} h="h-24">
          {k =>
            k ? (
              <KpiRow
                items={[
                  {label: 'Settled', value: nf(k.settled.count), hint: money(k.settled.value)},
                  {label: 'Pending settlement', value: nf(k.pending.count), hint: money(k.pending.value)},
                  {label: 'Overdue', value: nf(k.overdue), hint: `After ${k.overdueAfterDays} days`, tone: k.overdue ? 'red' : undefined},
                  {label: 'Avg time to settle', value: k.avgSettleHours === null ? '—' : `${nf(k.avgSettleHours, 1)} h`},
                  {label: 'Credit / invoice', value: <ComingSoon />},
                ]}
              />
            ) : (
              <span />
            )
          }
        </Block>
      )}

      <FlowCard
        title={view === 'delivered' ? 'Delivered shipments' : `Fulfilled in ${month}`}
        action={
          <span className="flex flex-wrap items-center gap-2">
            {view === 'delivered' ? <MiniSelect label="Outcome" value={status} options={Object.keys(STATUS)} onChange={v => setStatus(v as keyof typeof STATUS)} className="w-[150px]" /> : null}
            <SearchBox value={q} onChange={setQ} placeholder="Order, shipment, customer" className="w-[220px]" />
          </span>
        }>
        {view === 'fulfilled' && fk.data ? (
          <div className="mb-3">
            <CountTabs tabs={fk.data.tabs} value={ftab} onChange={setFtab} />
          </div>
        ) : null}
        <RTable head={['Shipment', 'Customer', 'Delivered', 'Receiver / OTP', 'POD', 'Qty', 'Value', view === 'delivered' ? 'Status' : 'Settlement', '']} minW={1060}>
          <Rows s={list} cols={9} empty="No shipments in this range.">
            {rows =>
              rows.map(r => (
                <tr key={r.shipmentId}>
                  <RTd>
                    <p className="font-bold">{r.shipmentNo}</p>
                    <p className="text-[0.72rem] text-ink-3">{r.orderNo}</p>
                  </RTd>
                  <RTd>
                    <p>{r.customer ?? '—'}</p>
                    <p className="text-[0.72rem] text-ink-3">{r.district ?? '—'}</p>
                  </RTd>
                  <RTd className="whitespace-nowrap">
                    {timeText(r.deliveredAt)}
                    {r.onTime === false ? <p className="text-[0.7rem] text-red">Late</p> : null}
                  </RTd>
                  <RTd>
                    <p>{r.receiverName ?? '—'}</p>
                    <p className="text-[0.72rem] text-ink-3">{!r.otp ? 'No POD' : r.otp.verified ? 'OTP verified' : 'OTP override'}</p>
                  </RTd>
                  <RTd>{r.pod.attached ? `${r.pod.files} photo(s)` : '—'}</RTd>
                  <RTd>
                    {nf(r.finalQty.delivered)}/{nf(r.finalQty.dispatched)}
                  </RTd>
                  <RTd>
                    <p className="font-semibold">{money(r.valuation.amount)}</p>
                    <p className="text-[0.7rem] text-ink-3">{r.valuation.label}</p>
                  </RTd>
                  <RTd>{view === 'delivered' ? <StageTag stage={r.status} /> : r.settlement ? <Tag tone={r.settlement.status === 'SETTLED' ? 'green' : 'amber'}>{r.settlement.label}</Tag> : '—'}</RTd>
                  <RTd>
                    <SmallBtn arrow onClick={() => setOpen(r)}>
                      POD
                    </SmallBtn>
                  </RTd>
                </tr>
              ))
            }
          </Rows>
        </RTable>
        {list.pager}
      </FlowCard>

      <FlowCard
        title="Exports"
        action={
          <span className="flex flex-wrap gap-2">
            {(Object.keys(EXPORT_LABEL) as ExportType[]).map(t => (
              <InvBtn key={t} onClick={() => startExport(t)} disabled={w.busy}>
                {EXPORT_LABEL[t]}
              </InvBtn>
            ))}
            <InvBtn onClick={() => setExTick(t => t + 1)}>Refresh</InvBtn>
          </span>
        }>
        <RTable head={['Export', 'Requested', 'Rows', 'Status', '']} minW={600}>
          <Rows s={exports} cols={5} empty="No exports requested yet.">
            {rows =>
              rows.map(x => (
                <tr key={x.id}>
                  <RTd className="font-semibold">{EXPORT_LABEL[x.type]}</RTd>
                  <RTd>{timeText(x.createdAt)}</RTd>
                  <RTd>{x.rowCount === undefined ? '—' : nf(x.rowCount)}</RTd>
                  <RTd>
                    <Tag tone={x.status === 'READY' ? 'green' : x.status === 'FAILED' ? 'red' : 'amber'}>{label(x.status)}</Tag>
                    {x.error ? <p className="text-[0.7rem] text-red">{x.error}</p> : null}
                  </RTd>
                  <RTd>{x.status === 'READY' ? <InvBtn onClick={() => download(x.id)}>Download</InvBtn> : null}</RTd>
                </tr>
              ))
            }
          </Rows>
        </RTable>
        {exports.pager}
      </FlowCard>
      {open ? <PodDrawer row={open} onClose={() => setOpen(null)} /> : null}
    </FlowPage>
  );
}

function PodDrawer({row, onClose}: {row: DeliveryRow; onClose: () => void}) {
  const pod = useLoad(sig => repo.pod(row.shipmentId, sig), [row.shipmentId]);
  const attempts = useLoad(sig => repo.deliveryAttempts(row.shipmentId, sig), [row.shipmentId]);
  return (
    <Drawer open onClose={onClose} title={row.shipmentNo} label="FarmX · Proof of delivery">
      <div className="space-y-5">
        <Block s={pod}>
          {p =>
            !p.delivered ? (
              <p className="text-[0.84rem] text-ink-3">No proof of delivery has been captured.</p>
            ) : (
              <div className="space-y-3">
                <Facts
                  rows={[
                    ['Receiver', p.receiverName],
                    ['Delivered', timeText(p.deliveredAt)],
                    ['Via', label(p.deliveredVia)],
                    ['OTP', p.otp.verified ? `Verified ${timeText(p.otp.verifiedAt)}` : 'Not verified'],
                    ['Override', p.override ? `${p.override.reason ?? '—'}${p.override.approvedAt ? ' · approved' : ''}` : '—'],
                    ['Seals', p.seals.intact === null ? '—' : p.seals.intact ? `Intact (${p.seals.sealNos.join(', ') || '—'})` : 'Broken'],
                    ['Packages received', p.seals.receivedPackages === null ? '—' : nf(p.seals.receivedPackages)],
                    ['Payment', p.payment ? `${label(p.payment.status)} · ${money(p.payment.orderValue)}` : '—'],
                  ]}
                />
                <ul className="space-y-1 text-[0.78rem]">
                  {p.receivedLines.map(l => (
                    <li key={l.lineNo}>
                      Line {l.lineNo}: {nf(l.delivered)}/{nf(l.dispatched)} delivered
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                  {p.photos.map(ph =>
                    ph.url ? (
                      <a key={ph.key} href={ph.url} target="_blank" rel="noopener noreferrer" className="text-[0.78rem] font-semibold text-brand">
                        Photo
                      </a>
                    ) : null,
                  )}
                  {p.signature?.url ? (
                    <a href={p.signature.url} target="_blank" rel="noopener noreferrer" className="text-[0.78rem] font-semibold text-brand">
                      Signature
                    </a>
                  ) : null}
                </div>
              </div>
            )
          }
        </Block>
        <section>
          <h3 className="mb-2 text-[0.9rem] font-bold">Delivery attempts</h3>
          <Block s={attempts} h="h-16">
            {a => (
              <ol className="space-y-1.5 text-[0.8rem]">
                {a.items.map(i => (
                  <li key={i.attemptNo} className="rounded-lg bg-surface px-3 py-2">
                    <b>#{i.attemptNo}</b> {label(i.outcome)} · {timeText(i.at)}
                    {i.reason ? ` · ${label(i.reason)}` : ''}
                    {i.decision ? ` · ${label(i.decision)}` : ''}
                  </li>
                ))}
                {!a.items.length ? <li className="text-ink-3">No attempts recorded.</li> : null}
                {a.redelivery ? <li className="text-ink-2">Redelivery slot {timeText(a.redelivery.slotStart)}</li> : null}
              </ol>
            )}
          </Block>
        </section>
      </div>
    </Drawer>
  );
}
