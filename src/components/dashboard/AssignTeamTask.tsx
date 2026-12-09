'use client';
import {useEffect, useState} from 'react';
import {ArrowLeft, ArrowRight, Hash, X} from 'lucide-react';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import {cn} from '@/lib/hooks';
import {commandRepository} from '@/repositories/command.repository';
import {toast} from '@/store';
import {Modal} from '../ui/Modal';
import {Chip, FBtn} from './DashKit';

type Line = {name: string; sku: string; qty: number; pack: string};
export interface AssignTaskSetup {
  lines: Line[];
  docs: string[];
  draft: {reference: string; vendor: string; vehicle: string};
}

const label = 'block text-[0.92rem] font-semibold text-ink';
const field = 'mt-2 h-[46px] w-full rounded-xl border border-line bg-surface-2 px-3.5 text-[1.07rem] text-ink outline-none transition focus:border-brand focus:bg-surface';

/** Figma "FarmX · Guided Process — Assign Team Task": details → scan & documents → review. */
export function AssignTeamTask({open, onClose, setup, assignee}: {open: boolean; onClose: () => void; setup: AssignTaskSetup; assignee?: string}) {
  const [step, setStep] = useState(0);
  const [reference, setReference] = useState(setup.draft.reference);
  const [warehouse, setWarehouse] = useState(MOCK_WAREHOUSES[0]!.short.replace(' - ', ' – '));
  const [vendor, setVendor] = useState(setup.draft.vendor);
  const [vehicle, setVehicle] = useState(setup.draft.vehicle);
  const [notes, setNotes] = useState('');
  const [code, setCode] = useState('');
  const [scanned, setScanned] = useState('');
  const [scanning, setScanning] = useState(false);
  const [docs, setDocs] = useState<Record<string, boolean>>({[setup.docs[0] ?? '']: true});
  const [files, setFiles] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Fresh form every time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setReference(setup.draft.reference);
    setVendor(setup.draft.vendor);
    setVehicle(setup.draft.vehicle);
    setNotes('');
    setCode('');
    setScanned('');
    setDocs({[setup.docs[0] ?? '']: true});
    setFiles({});
    setError('');
  }, [open, setup]);

  const applyCode = (raw: string) => {
    const v = raw.trim().toUpperCase();
    if (!v) return setError('Scan or enter a product, document or vehicle code.');
    setError('');
    setScanned(v);
    const line = setup.lines.find(l => l.sku === v);
    toast.success(line ? `${line.name} matched` : 'Code captured', line ? `${line.sku} · ${line.qty} ${line.pack}` : v);
  };

  const next = () => {
    if (step === 0) {
      if (!reference.trim()) return setError('Reference / ASN / Order is required.');
      setError('');
      return setStep(1);
    }
    if (step === 1) {
      setError('');
      return setStep(2);
    }
  };

  const confirm = async () => {
    setSaving(true);
    const t = await commandRepository.saveTeamTask({reference: reference.trim(), warehouse, scanned: scanned || 'Not scanned', assignee});
    setSaving(false);
    toast.success(`${t.id} confirmed in prototype`, `${t.reference}${assignee ? ` · assigned to ${assignee}` : ''} — no backend record created`);
    onClose();
  };

  const footerBtn = 'h-[40px] rounded-xl px-4 text-[0.92rem]';

  return (
    <Modal open={open} onClose={onClose} label="Assign Team Task" className="max-w-[870px] bg-[#f8f8f8] dark:bg-surface">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto px-5 py-7 sm:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.84rem] font-bold text-[#ff5a14]">FarmX · Guided Process</p>
            <h2 className="text-[1.65rem] leading-tight font-bold tracking-tight">Assign Team Task</h2>
          </div>
          <FBtn onClick={onClose} className="h-[36px] rounded-xl px-3.5 text-[0.86rem]">
            <X size={14} /> Close
          </FBtn>
        </div>

        {step === 0 ? (
          <div className="mt-3 grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="att-ref">
                Reference / ASN / Order *
              </label>
              <input id="att-ref" value={reference} onChange={e => (setReference(e.target.value), setError(''))} className={cn(field, error && !reference.trim() && 'border-red')} aria-invalid={!!error && !reference.trim()} />
            </div>
            <div>
              <label className={label} htmlFor="att-wh">
                Warehouse
              </label>
              <select id="att-wh" value={warehouse} onChange={e => setWarehouse(e.target.value)} className={field}>
                {MOCK_WAREHOUSES.map(w => (
                  <option key={w.id}>{w.short.replace(' - ', ' – ')}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="att-vendor">
                Vendor / Supplier
              </label>
              <input id="att-vendor" value={vendor} onChange={e => setVendor(e.target.value)} className={field} />
            </div>
            <div>
              <label className={label} htmlFor="att-vehicle">
                Vehicle / Consignment Number
              </label>
              <input id="att-vehicle" value={vehicle} onChange={e => setVehicle(e.target.value.toUpperCase())} className={field} />
            </div>
            <div className="sm:col-span-2">
              <label className={label} htmlFor="att-notes">
                Notes / Verification
              </label>
              <textarea id="att-notes" rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Enter reason, checks, exceptions or comments" className={cn(field, 'h-auto resize-none py-3 placeholder:text-ink')} />
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="mt-5">
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#ffc9a6] bg-[#fff7f1] p-4 dark:border-[#5a3a1e] dark:bg-[#2e1f12]">
              <span className="grid size-[46px] shrink-0 place-items-center rounded-xl border-2 border-[#ff5a14] text-[#ff5a14]">
                <Hash size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[1.07rem] font-semibold">Scan Code (Product / Document / Vehicle)</p>
                <p className="mt-0.5 text-[0.76rem] text-ink-2">Scan barcode / QR with connected scanner or enter manually.</p>
                <input
                  value={code}
                  onChange={e => (setCode(e.target.value), setError(''))}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), applyCode(code))}
                  placeholder="Scan or enter code"
                  aria-label="Scan or enter code"
                  className="mt-2 h-[38px] w-full rounded-xl border border-line bg-surface px-3 text-[1.07rem] outline-none placeholder:text-ink focus:border-brand"
                />
              </div>
              <FBtn
                variant="orange"
                disabled={scanning}
                className="h-[34px] rounded-xl px-3 text-[0.88rem]"
                onClick={() => {
                  if (code.trim()) return applyCode(code);
                  // No hardware scanner in the browser preview: simulate a read of the first listed SKU.
                  setScanning(true);
                  setTimeout(() => {
                    const v = setup.lines[0]?.sku ?? 'LF-050';
                    setCode(v);
                    applyCode(v);
                    setScanning(false);
                  }, 700);
                }}>
                <Hash size={13} /> {scanning ? 'Scanning…' : 'Scan'}
              </FBtn>
            </div>
            {error ? <p className="mt-2 text-[0.88rem] text-red">{error}</p> : null}

            <div className="thin-scroll mt-4 overflow-x-auto">
              <table className="w-full min-w-[620px] text-left">
                <thead className="bg-table-head text-[0.8rem] font-semibold text-ink-2">
                  <tr>
                    <th className="px-2.5 py-3">Product details</th>
                    <th className="px-2.5 py-3">SKU</th>
                    <th className="px-2.5 py-3">Expected Qty</th>
                    <th className="px-2.5 py-3">Pack</th>
                    <th className="px-2.5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="text-[0.8rem] [&>tr]:border-b [&>tr]:border-line">
                  {setup.lines.map(l => (
                    <tr key={l.sku}>
                      <td className="px-2.5 py-3.5">{l.name}</td>
                      <td className="px-2.5 py-3.5">{l.sku}</td>
                      <td className="px-2.5 py-3.5">{l.qty}</td>
                      <td className="px-2.5 py-3.5">{l.pack}</td>
                      <td className="px-2.5 py-3.5">
                        <Chip tone="green" className="rounded-full text-[0.74rem]">
                          {scanned === l.sku ? 'Scanned' : 'Listed'}
                        </Chip>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 className="mt-6 text-[1.07rem] font-semibold">Mandatory Compliance Documents</h3>
            <ul className="mt-2">
              {setup.docs.map(doc => (
                <li key={doc} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3">
                  <label className="flex items-center gap-2.5 text-[1rem]">
                    <input type="checkbox" checked={!!docs[doc]} onChange={e => setDocs(x => ({...x, [doc]: e.target.checked}))} className="size-4 accent-[#ff5a14]" />
                    {doc}
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[0.74rem] text-ink-2">
                    <span className="font-medium text-ink">Choose file</span>
                    <span className="max-w-[10rem] truncate">{files[doc] ?? 'No file chosen'}</span>
                    <input
                      type="file"
                      className="sr-only"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setFiles(x => ({...x, [doc]: f.name}));
                        setDocs(x => ({...x, [doc]: true}));
                      }}
                    />
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="mt-4 rounded-[20px] bg-surface p-4 shadow-card">
            <h3 className="text-[1.07rem] font-semibold">Review Assign Team Task before submitting</h3>
            <dl className="mt-2 text-[0.92rem]">
              {[
                ['Reference', reference.trim()],
                ['Warehouse', warehouse],
                ...(assignee ? [['Assigned to', assignee]] : []),
                ['Scanned reference', scanned || 'Not scanned'],
                ['Documents', `${Object.values(docs).filter(Boolean).length} of ${setup.docs.length} marked`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between border-b border-line py-2.5">
                  <dt>{k}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-0 rounded-r-lg border-l-4 border-[#ff5a14] bg-[#fff5ec] px-4 py-2.5 text-[0.76rem] text-[#a3420e] dark:bg-[#2e1f12] dark:text-[#ffb37a]">
              This is a front-end demonstration. No backend record or approval is created. Vendor/Super Admin authority requirements remain enforced as design guidance.
            </p>
          </div>
        ) : null}

        {step === 0 && error ? <p className="mt-2 text-[0.88rem] text-red">{error}</p> : null}

        <div className="mt-5 flex items-center justify-between">
          {step === 0 ? (
            <FBtn onClick={onClose} className={footerBtn}>
              Cancel
            </FBtn>
          ) : (
            <FBtn onClick={() => (setError(''), setStep(s => s - 1))} className={footerBtn}>
              <ArrowLeft size={14} /> Back
            </FBtn>
          )}
          {step < 2 ? (
            <FBtn variant="orange" onClick={next} className={footerBtn}>
              Next <ArrowRight size={14} />
            </FBtn>
          ) : (
            <FBtn variant="orange" onClick={() => void confirm()} disabled={saving} className={footerBtn}>
              {saving ? 'Confirming…' : 'Confirm in Prototype'}
            </FBtn>
          )}
        </div>
      </div>
    </Modal>
  );
}
