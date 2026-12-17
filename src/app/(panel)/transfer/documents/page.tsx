'use client';
import {useState} from 'react';
import {Download, FilePlus2, X} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {dateText, Empty, HistoryTable, KEY, StatusTabs, TRANSFER_FLOW, TrfStatus, useTransfers, useTrScope, whText} from '@/components/transfer/TransferFlow';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {paise, transferRepository as repo, type TransferDocument, type TransferRow, type TransferStatus} from '@/repositories/transfer.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const TABS = [
  {key: 'READY', label: 'Ready to ship'},
  {key: 'IN_TRANSIT', label: 'In transit'},
  {key: 'RECEIVED', label: 'Received'},
  {key: 'COMPLETED', label: 'Completed'},
] as const;
const btn = 'inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[0.74rem] font-semibold shadow-card hover:border-brand disabled:opacity-50';

function Docs({t}: {t: TransferRow}) {
  const {warehouseId} = useTrScope();
  const can = useCan();
  const res = useLoad(sig => repo.documents(t.id, {signal: sig}), [t.id]);
  const issueW = useWrite();
  const ewayW = useWrite();
  const cancelW = useWrite();
  const [eway, setEway] = useState<TransferDocument | null>(null);
  const [ewayNo, setEwayNo] = useState('');
  const [cancel, setCancel] = useState<TransferDocument | null>(null);
  const [reason, setReason] = useState('');
  const [pdf, setPdf] = useState('');
  const docs = res.data ?? [];
  const source = t.source.id === warehouseId && can(KEY.transfer);
  const issued = docs.some(d => d.status === 'ISSUED');
  const close = () => (setEway(null), setCancel(null), setEwayNo(''), setReason(''));

  const download = async (d: TransferDocument) => {
    setPdf(d.id);
    try {
      saveFile(await repo.documentPdf(t.id, d.id), `${d.docNo}.pdf`);
    } catch (e) {
      toast.error('Could not download the PDF', errorMessage(e));
    } finally {
      setPdf('');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[1rem] font-semibold">{t.trNo} documents</h3>
        <TrfStatus status={t.status} label={t.statusLabel} />
        <span className="text-[0.78rem] text-ink-2">
          {whText(t.source)} → {whText(t.destination)}
        </span>
        <span className="flex-1" />
        {source && t.status === 'READY' && !issued ? (
          <button
            type="button"
            disabled={issueW.busy}
            onClick={() => issueW.run(k => repo.issueDocument(t.id, k), {success: 'Document issued', reload: res.retry}).then(d => d && res.retry())}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-[0.8rem] font-semibold text-white disabled:opacity-50">
            <FilePlus2 size={13} /> {issueW.busy ? 'Issuing…' : 'Issue challan / invoice'}
          </button>
        ) : null}
      </div>
      <p className="text-[0.74rem] text-ink-2">Same GSTIN at both ends issues a delivery challan (no tax); different GSTINs issue a stock-transfer invoice with GST. The server decides which.</p>
      {res.status === 'error' && !res.data ? (
        <ApiErrorState error={res.error} onRetry={res.retry} />
      ) : (
        <RTable head={['Document', 'Type', 'Value', 'Tax', 'E-way bill', 'Issued', 'Status', 'Actions']} minW={860}>
          {docs.map(d => (
            <tr key={d.id}>
              <RTd>
                <b>{d.docNo}</b>
                <p className="text-[0.68rem] text-ink-3">
                  {d.sourceGstin} → {d.destGstin}
                </p>
              </RTd>
              <RTd>{d.kindLabel}</RTd>
              <RTd>{paise(d.valuePaise)}</RTd>
              <RTd>{paise(d.taxPaise)}</RTd>
              <RTd>{d.ewayRequired ? (d.ewayNo ?? <span className="text-red">Required</span>) : 'Not required'}</RTd>
              <RTd>{dateText(d.issuedAt, true)}</RTd>
              <RTd>
                <TrfStatus status={d.status} />
                {d.cancelReason ? <p className="text-[0.68rem] text-ink-3">{d.cancelReason}</p> : null}
              </RTd>
              <RTd>
                <span className="flex flex-wrap gap-1.5">
                  <button type="button" className={btn} disabled={pdf === d.id} onClick={() => download(d)}>
                    <Download size={12} /> PDF
                  </button>
                  {source && d.status === 'ISSUED' && d.ewayRequired && !d.ewayNo ? (
                    <button type="button" className={btn} onClick={() => setEway(d)}>
                      E-way no.
                    </button>
                  ) : null}
                  {source && d.status === 'ISSUED' && t.status === 'READY' ? (
                    <button type="button" className={btn} onClick={() => setCancel(d)}>
                      <X size={12} /> Cancel
                    </button>
                  ) : null}
                </span>
              </RTd>
            </tr>
          ))}
        </RTable>
      )}
      {res.data && !docs.length ? <Empty>{t.status === 'READY' ? 'No document yet. Issue one before the truck leaves.' : 'No documents on this transfer.'}</Empty> : null}
      <FieldModal
        open={!!eway}
        title="Record e-way bill"
        sub={eway ? `${eway.docNo} · once only` : undefined}
        primary="Save e-way number"
        onPrimary={() => eway && ewayW.run(k => repo.setEway(t.id, eway.id, ewayNo, k), {success: 'E-way bill number saved', reload: res.retry}).then(r => r && (close(), res.retry()))}
        onClose={close}
        busy={ewayW.busy}
        error={ewayW.fieldErrors.ewayNo}
        disabled={!/^\d{12}$/.test(ewayNo)}>
        <FlowField label="12-digit NIC e-way bill number" required>
          <input value={ewayNo} inputMode="numeric" maxLength={12} onChange={e => setEwayNo(e.target.value.replace(/\D/g, ''))} className={fieldCls} />
        </FlowField>
      </FieldModal>
      <FieldModal
        open={!!cancel}
        title="Cancel document"
        sub={cancel ? `${cancel.docNo} · only before the truck leaves; a new one can then be issued` : undefined}
        primary="Cancel document"
        tone="red"
        onPrimary={() => cancel && cancelW.run(k => repo.cancelDocument(t.id, cancel.id, reason.trim(), k), {success: 'Document cancelled', reload: res.retry}).then(r => r && (close(), res.retry()))}
        onClose={close}
        busy={cancelW.busy}
        error={cancelW.fieldErrors.reason}
        disabled={reason.trim().length < 5}>
        <FlowField label="Reason" required>
          <input value={reason} maxLength={500} onChange={e => setReason(e.target.value)} className={fieldCls} placeholder="At least 5 characters" />
        </FlowField>
      </FieldModal>
    </div>
  );
}

export default function TransferDocumentsPage() {
  const {warehouseId} = useTrScope();
  const [status, setStatus] = useState<TransferStatus | ''>('READY');
  const [sel, setSel] = useState<TransferRow | null>(null);
  const list = useTransfers({warehouseId, status: status || undefined});
  return (
    <GFPage cfg={TRANSFER_FLOW} slug="documents" section="Transfer Documents" sectionSub="Delivery challan or stock-transfer invoice, e-way bill and PDF for each transfer.">
      <GFCard title="Transfers">
        <StatusTabs tabs={TABS} value={status} onChange={s => (setStatus(s), setSel(null))} />
        {list.status === 'error' && !list.items.length ? <ApiErrorState error={list.error} onRetry={list.reload} /> : <HistoryTable rows={list.items} selected={sel?.id} onOpen={setSel} empty={list.status === 'loading' ? 'Loading…' : 'No transfers at this stage.'} />}
        <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
      </GFCard>
      {sel ? (
        <GFCard title="Documents">
          <Docs key={sel.id} t={sel} />
        </GFCard>
      ) : null}
    </GFPage>
  );
}
