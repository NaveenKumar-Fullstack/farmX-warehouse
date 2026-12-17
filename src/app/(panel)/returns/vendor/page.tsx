'use client';
import {Suspense, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {Download, Send, X} from 'lucide-react';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, RTable, RTd, SmallBtn} from '@/components/refill/RefillKit';
import {FieldModal, fieldCls, FlowField} from '@/components/gate/FieldModal';
import {useWrite} from '@/components/dashboard/useWrite';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {PageSkeleton} from '@/components/ui/primitives';
import {useKeyset} from '@/api/useKeyset';
import {useLoad} from '@/api/useOp';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {business409, dateText, fe, History, humanize, ListState, nf, Note, paise, ReasonModal, RETURNS_FLOW, RK, rupees, StatusTag, Tabs, useRtScope} from '@/components/returns/ReturnsFlow';
import {cn} from '@/lib/hooks';
import {toast} from '@/store';
import {stockRepository} from '@/repositories/stock.repository';
import {returnsRepository as repo, RTV_SOURCES, type RtvSource, type RtvStatus, type VendorReturn} from '@/repositories/returns.repository';

function ProductName({variantId}: {variantId: string}) {
  const res = useLoad(sig => stockRepository.product(variantId, {signal: sig}), [variantId]);
  return res.data ? (
    <span>
      <b>{res.data.name}</b> <span className="text-[0.7rem] text-ink-3">{res.data.sku}</span>
    </span>
  ) : (
    <span className="text-ink-3">{res.status === 'error' ? '—' : '…'}</span>
  );
}

function PdfButton({v}: {v: VendorReturn}) {
  const [busy, setBusy] = useState(false);
  return (
    <SmallBtn
      onClick={async () => {
        if (busy) return;
        setBusy(true);
        try {
          saveFile(await repo.rtvPdf(v.id), `${v.rtvNo}.pdf`);
        } catch (e) {
          toast.error('Download failed', errorMessage(e));
        } finally {
          setBusy(false);
        }
      }}>
      <Download size={13} /> {busy ? 'Preparing…' : 'RTV PDF'}
    </SmallBtn>
  );
}

type Dlg = 'dispatch' | 'close' | 'cancel' | null;

function RtvDetail({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const {can} = useRtScope();
  const res = useLoad(sig => repo.vendorReturn(id, {signal: sig}), [id]);
  const w = useWrite();
  const [dlg, setDlg] = useState<Dlg>(null);
  const [eway, setEway] = useState('');
  const [vendorRef, setVendorRef] = useState('');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const v = res.data;
  const manage = can(RK.rtvManage);
  const reload = () => (res.retry(), onChanged());
  const done = () => (setDlg(null), setMsg(null), reload());
  const onError = business409(m => setMsg(m));

  return (
    <Modal open onClose={() => !w.busy && onClose()} label="Return to vendor" className="max-w-[900px]">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[1.4rem] font-semibold">{v?.rtvNo ?? 'Return to vendor'}</h2>
            {v ? (
              <p className="mt-1 text-[0.8rem] text-ink-2">
                {humanize(v.source)} · {v.reason} · created {dateText(v.createdAt)}
              </p>
            ) : null}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-lg bg-surface-2 hover:bg-muted">
            <X size={15} />
          </button>
        </div>
        {res.status === 'error' ? <ApiErrorState error={res.error} onRetry={res.retry} /> : null}
        {!v && res.status !== 'error' ? <PageSkeleton /> : null}
        {v ? (
          <>
            <dl className="mt-4 grid gap-x-8 text-[0.82rem] sm:grid-cols-2">
              {(
                [
                  ['Status', <StatusTag key="s" s={v.status} label={v.statusLabel} />],
                  ['Units', nf(v.qty)],
                  ['Debit value (at cost)', paise(v.valuePaise)],
                  ['Debit note', v.debitNoteId ? 'Drafted (DN-)' : '—'],
                  ['E-way bill', v.ewayNo ?? (v.ewayRequired ? 'Required at dispatch' : 'Not required')],
                  ['Vendor reference', v.vendorRef ?? '—'],
                  ['Approved', v.approvedAt ? dateText(v.approvedAt, true) : '—'],
                  ['Dispatched', v.dispatchedAt ? dateText(v.dispatchedAt, true) : '—'],
                ] as const
              ).map(([k, val]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5">
                  <dt className="text-ink-2">{k}</dt>
                  <dd className="text-right font-semibold">{val}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-5 mb-2 text-[0.9rem] font-semibold">Lines</h3>
            <RTable head={['Product', 'From', 'Qty', 'Unit cost']} minW={620}>
              {v.lines.map(l => (
                <tr key={l.lineNo}>
                  <RTd>
                    <ProductName variantId={l.variantId} />
                  </RTd>
                  <RTd>{humanize(l.fromStatus)}</RTd>
                  <RTd>{l.qty}</RTd>
                  <RTd>{paise(l.unitCostPaise)}</RTd>
                </tr>
              ))}
            </RTable>
            {v.status === 'DRAFT' ? (
              <div className="mt-3">
                <Note tone="orange">Waiting for approval by the debit-note approver (admin). Approval creates the debit note.</Note>
              </div>
            ) : null}
            {v.cancelReason ? (
              <div className="mt-3">
                <Note tone="red">Cancelled: {v.cancelReason}</Note>
              </div>
            ) : null}
            {msg ? (
              <p role="alert" className="mt-3 rounded-lg bg-red-soft px-3 py-2 text-[0.8rem] text-red">
                {msg}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <PdfButton v={v} />
              {manage && v.status === 'APPROVED' ? (
                <button type="button" disabled={w.busy} onClick={() => setDlg('dispatch')} className={orangeBtn}>
                  <Send size={14} /> Dispatch to vendor
                </button>
              ) : null}
              {manage && v.status === 'DISPATCHED' ? (
                <button type="button" disabled={w.busy} onClick={() => setDlg('close')} className={orangeBtn}>
                  Close with vendor reference
                </button>
              ) : null}
              {manage && (v.status === 'DRAFT' || v.status === 'APPROVED') ? <SmallBtn onClick={() => setDlg('cancel')}>Cancel RTV</SmallBtn> : null}
            </div>
            <h3 className="mt-5 mb-2 text-[0.9rem] font-semibold">History</h3>
            <History rows={v.timeline} />

            <FieldModal
              open={dlg === 'dispatch'}
              title="Dispatch return to vendor"
              sub={`${v.rtvNo} · ${paise(v.valuePaise)} · stock leaves as VENDOR_RETURN`}
              primary="Dispatch"
              busy={w.busy}
              disabled={(v.ewayRequired && !/^\d{12}$/.test(eway)) || (eway !== '' && !/^\d{12}$/.test(eway))}
              error={fe(w.fieldErrors, 'ewayNo')}
              onClose={() => setDlg(null)}
              onPrimary={async () => {
                if (await w.run(k => repo.dispatchRtv(v.id, v.version, eway || null, k), {success: 'RTV dispatched', reload, onError})) done();
              }}>
              <FlowField label={v.ewayRequired ? 'E-way bill number (12 digits, required above the threshold)' : 'E-way bill number (optional, 12 digits)'} required={v.ewayRequired}>
                <input value={eway} inputMode="numeric" maxLength={12} onChange={e => setEway(e.target.value.replace(/\D/g, ''))} className={fieldCls} />
              </FlowField>
            </FieldModal>
            <FieldModal
              open={dlg === 'close'}
              title="Close return to vendor"
              sub="Record the vendor's acknowledgement or credit-note number."
              primary="Close RTV"
              busy={w.busy}
              disabled={vendorRef.trim().length < 2}
              error={fe(w.fieldErrors, 'vendorRef') ?? fe(w.fieldErrors, 'note')}
              onClose={() => setDlg(null)}
              onPrimary={async () => {
                if (
                  await w.run(
                    k =>
                      repo.closeRtv(
                        v.id,
                        {
                          expectedVersion: v.version,
                          vendorRef: vendorRef.trim(),
                          ...(note.trim() ? {note: note.trim()} : {}),
                        },
                        k,
                      ),
                    {success: 'RTV closed', reload, onError},
                  )
                )
                  done();
              }}>
              <FlowField label="Vendor reference" required>
                <input value={vendorRef} maxLength={60} onChange={e => setVendorRef(e.target.value)} className={fieldCls} />
              </FlowField>
              <FlowField label="Note (optional)">
                <textarea value={note} maxLength={500} rows={2} onChange={e => setNote(e.target.value)} className={cn(fieldCls, 'py-2')} />
              </FlowField>
            </FieldModal>
            <ReasonModal
              open={dlg === 'cancel'}
              title="Cancel return to vendor"
              sub="Cancel its debit note first if one is open."
              primary="Cancel RTV"
              tone="red"
              busy={w.busy}
              error={fe(w.fieldErrors, 'reason') ?? msg ?? undefined}
              onClose={() => setDlg(null)}
              onSubmit={async reason => {
                if (await w.run(k => repo.cancelRtv(v.id, v.version, reason, k), {success: 'RTV cancelled', reload, onError})) done();
              }}
            />
          </>
        ) : null}
      </div>
    </Modal>
  );
}

const STATUS_TABS = [
  {key: '', label: 'All'},
  {key: 'DRAFT', label: 'Awaiting approval'},
  {key: 'APPROVED', label: 'To dispatch'},
  {key: 'DISPATCHED', label: 'Dispatched'},
  {key: 'CLOSED', label: 'Closed'},
  {key: 'CANCELLED', label: 'Cancelled'},
] as const;
const DUE = [7, 30, 60, 90, 180];

function SorDue({onOpen}: {onOpen: (rtvId: string) => void}) {
  const {warehouseId} = useRtScope();
  const [dueWithin, setDueWithin] = useState(30);
  const list = useKeyset((c, sig) => repo.sorDue({warehouseId, dueWithin}, c, 20, {signal: sig}), [warehouseId, dueWithin]);
  return (
    <GFCard
      title="SOR returns due"
      action={
        <select value={dueWithin} onChange={e => setDueWithin(Number(e.target.value))} aria-label="Due within" className="h-8 rounded-lg border border-line bg-surface px-2 text-[0.76rem]">
          {DUE.map(d => (
            <option key={d} value={d}>
              Due within {d} days
            </option>
          ))}
        </select>
      }>
      <ListState list={list} empty="No sale-or-return stock is due back in this window.">
        <RTable head={['Vendor', 'Product', 'Batch', 'Units / available', 'Value', 'Due', 'State', 'RTV']} minW={980}>
          {list.items.map(r => (
            <tr key={`${r.warehouseId}:${r.vendorId}:${r.batchId}`}>
              <RTd>{r.vendorName ?? '—'}</RTd>
              <RTd>
                <b>{r.productName ?? '—'}</b>
                <p className="text-[0.66rem] text-ink-3">{r.sku}</p>
              </RTd>
              <RTd>{r.batchNo ?? '—'}</RTd>
              <RTd>
                {nf(r.units)} / {nf(r.available)}
              </RTd>
              <RTd className="whitespace-nowrap">{rupees(r.value)}</RTd>
              <RTd className="whitespace-nowrap">
                {r.dueOn.slice(0, 10)}
                <p className="text-[0.66rem] text-ink-3">{r.daysLeft < 0 ? `${-r.daysLeft} days overdue` : `${r.daysLeft} days left`}</p>
              </RTd>
              <RTd>
                <StatusTag s={r.state} />
              </RTd>
              <RTd>
                {r.rtvId ? (
                  <button type="button" onClick={() => onOpen(r.rtvId!)} className="text-[0.76rem] font-semibold text-brand hover:underline">
                    Open RTV
                  </button>
                ) : (
                  '—'
                )}
              </RTd>
            </tr>
          ))}
        </RTable>
      </ListState>
    </GFCard>
  );
}

function Vendor() {
  const {warehouseId, can} = useRtScope();
  const want = useSearchParams().get('id');
  const [status, setStatus] = useState<RtvStatus | ''>('');
  const [source, setSource] = useState<RtvSource | ''>('');
  const [open, setOpen] = useState<string | null>(want);
  const list = useKeyset(
    (c, sig) =>
      repo.vendorReturns(
        {
          warehouseId,
          status: status || undefined,
          source: source || undefined,
        },
        c,
        20,
        {signal: sig},
      ),
    [warehouseId, status, source],
  );
  const canView = can(RK.rtvView);

  return (
    <GFPage cfg={RETURNS_FLOW} slug="vendor" section="Return to Vendor" sectionSub="Held, expired, damaged or SOR-aged stock goes back to the supplier with a debit note (RTV-)." sectionSmall>
      <GFCard
        title="Returns to vendor"
        action={
          canView ? (
            <select value={source} onChange={e => setSource(e.target.value as RtvSource | '')} aria-label="Source" className="h-8 rounded-lg border border-line bg-surface px-2 text-[0.76rem]">
              <option value="">All sources</option>
              {RTV_SOURCES.map(s => (
                <option key={s} value={s}>
                  {humanize(s)}
                </option>
              ))}
            </select>
          ) : null
        }>
        {canView ? (
          <>
            <Tabs tabs={STATUS_TABS} value={status} onChange={setStatus} />
            <ListState list={list} empty="No returns to vendor here.">
              <RTable head={['RTV', 'Source', 'Reason', 'Units', 'Debit value', 'E-way', 'Status', '']} minW={980}>
                {list.items.map(v => (
                  <tr key={v.id}>
                    <RTd className="font-semibold whitespace-nowrap">
                      {v.rtvNo}
                      <p className="text-[0.66rem] font-normal text-ink-3">{dateText(v.createdAt)}</p>
                    </RTd>
                    <RTd>{humanize(v.source)}</RTd>
                    <RTd className="max-w-[220px]">{v.reason}</RTd>
                    <RTd>{nf(v.qty)}</RTd>
                    <RTd className="whitespace-nowrap">{paise(v.valuePaise)}</RTd>
                    <RTd>{v.ewayNo ?? (v.ewayRequired ? 'Required' : '—')}</RTd>
                    <RTd>
                      <StatusTag s={v.status} label={v.statusLabel} />
                    </RTd>
                    <RTd>
                      <SmallBtn onClick={() => setOpen(v.id)} arrow>
                        Open
                      </SmallBtn>
                    </RTd>
                  </tr>
                ))}
              </RTable>
            </ListState>
          </>
        ) : (
          <Note>Returns to vendor need the quality.view permission in this warehouse.</Note>
        )}
      </GFCard>
      {can(RK.stockView) ? <SorDue onOpen={setOpen} /> : null}
      <p className="rounded-xl border border-[#ffe0c7] bg-[#fff8f2] px-3.5 py-4 text-[0.6rem] text-[#c2410c] dark:border-line dark:bg-muted">
        Returns to vendor are drafted from quality holds, expiry, damage and the daily SOR job; approval (which creates the debit note) happens in the admin panel.
      </p>
      {open ? <RtvDetail id={open} onClose={() => setOpen(null)} onChanged={list.reload} /> : null}
    </GFPage>
  );
}

export default function ReturnToVendorPage() {
  return (
    <Suspense>
      <Vendor />
    </Suspense>
  );
}
