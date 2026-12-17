'use client';
import {useState} from 'react';
import {History, RotateCcw} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {QrDialog, qrBtn, qrPrimary} from '@/components/qr/QrParts';
import {qrRepository as Q} from '@/repositories/qr.repository';
import {toast} from '@/store';

/** Print / scan history of one label (labels/:code/history). */
export function HistoryDialog({code, onClose}: {code: string; onClose: () => void}) {
  const res = useLoad(sig => Q.history(code, {signal: sig}), [code]);
  return (
    <QrDialog open onClose={onClose} icon={History} tone="orange" title={`History · ${code}`} actions={<button onClick={onClose} className={qrBtn}>Close</button>}>
      <Block s={res} h="h-32">
        {h => (
          <div className="max-h-72 space-y-3 overflow-y-auto text-[0.84rem]">
            <p className="font-semibold text-ink">Prints</p>
            {h.prints.length ? h.prints.map(p => <p key={p.printJobId + p.at}>{`${timeText(p.at)} · ${p.printNo} · ${label(p.status)}${p.reprint ? ` · reprint (${p.reason ?? '—'})` : ''}${p.by ? ` · ${p.by}` : ''}`}</p>) : <p className="text-ink-3">Not printed yet.</p>}
            <p className="font-semibold text-ink">Scans</p>
            {h.scans.length ? h.scans.map(s => <p key={s.at}>{`${timeText(s.at)} · ${label(s.result)}${s.reason ? ` · ${s.reason}` : ''}${s.by ? ` · ${s.by}` : ''}`}</p>) : <p className="text-ink-3">Not scanned yet.</p>}
          </div>
        )}
      </Block>
    </QrDialog>
  );
}

/** D4: on the panel a reprint is always a request; an approver decides it in the admin panel. */
export function ReprintDialog({codes, onClose, onDone}: {codes: string[]; onClose: () => void; onDone: () => void}) {
  const [reason, setReason] = useState('');
  const [copies, setCopies] = useState(1);
  const write = useWrite();
  const send = async () => {
    if (reason.trim().length < 3) return write.setFieldErrors({reason: 'Give a reason (at least 3 characters).'});
    const r = await write.run(key => (codes.length === 1 ? Q.reprintOne(codes[0]!, {reason: reason.trim(), copies}, key) : Q.reprintMany({codes, reason: reason.trim(), copies}, key)));
    if (r) {
      toast.success('Reprint requested', `Request ${r.request.id.slice(0, 8)} is waiting for approval. Track it under Printed Label Details → Reprint requests.`);
      onDone();
    }
  };
  return (
    <QrDialog
      open
      onClose={onClose}
      icon={RotateCcw}
      tone="orange"
      title={`Request reprint · ${codes.length} label${codes.length === 1 ? '' : 's'}`}
      actions={
        <>
          <button onClick={onClose} className={qrBtn}>
            Cancel
          </button>
          <button onClick={send} disabled={write.busy} className={qrPrimary}>
            Send request
          </button>
        </>
      }>
      <p>Reprints need approval. The labels print after an approver accepts the request.</p>
      <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason (e.g. smudged at print)" aria-label="Reason" className="mt-3 h-10 w-full rounded-lg border border-line px-3 outline-none focus:border-[#d9480f]" />
      {write.fieldErrors.reason ? <p className="mt-1 text-[0.82rem] text-red">{write.fieldErrors.reason}</p> : null}
      <label className="mt-3 flex items-center gap-2 text-[0.86rem]">
        Copies
        <input value={copies} onChange={e => setCopies(Math.min(5, Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1)))} inputMode="numeric" className="h-9 w-16 rounded-md border border-line text-center" />
      </label>
    </QrDialog>
  );
}
