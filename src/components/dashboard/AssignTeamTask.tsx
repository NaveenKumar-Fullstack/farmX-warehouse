'use client';
/**
 * Figma "FarmX · Guided Process — Assign Team Task" on D-78 D12: details → checklist & documents →
 * review → POST team/tasks (Idempotency-Key; a retry returns the same task). Documents are media
 * receipts (purpose wms_document). Needs one warehouse and fulfilment.supervise.
 */
import {useEffect, useState} from 'react';
import {ArrowLeft, ArrowRight, Plus, Trash2, Upload, X} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {commandRepository as C, type TeamTaskPriority} from '@/repositories/command.repository';
import {dashboardRepository as R} from '@/repositories/dashboard.repository';
import {toast} from '@/store';
import {useCan, useWarehouseOptions} from '@/store/shell';
import {Modal} from '../ui/Modal';
import {FBtn} from './DashKit';
import {useDashScope} from './useDash';
import {useWrite} from './useWrite';

type Line = {label: string; qty: string};
type Doc = {name: string; receipt: string};
const labelCls = 'block text-[0.92rem] font-semibold text-ink';
const field = 'mt-2 h-[46px] w-full rounded-xl border border-line bg-surface-2 px-3.5 text-[1.07rem] text-ink outline-none transition focus:border-brand focus:bg-surface';
const Err = ({msg}: {msg?: string}) => (msg ? <p className="mt-1 text-[0.82rem] text-red">{msg}</p> : null);

export function AssignTeamTask({open, onClose, onCreated, assigneeId: presetAssignee}: {open: boolean; onClose: () => void; onCreated?: () => void; assigneeId?: string}) {
  const {warehouseId} = useDashScope();
  const can = useCan();
  const whName = useWarehouseOptions().find(w => w.id === warehouseId)?.label ?? '—';
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState('');
  const [refNo, setRefNo] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState<TeamTaskPriority>('STANDARD');
  const [dueAt, setDueAt] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const write = useWrite();
  const fe = write.fieldErrors;
  const operators = useLoad(sig => (open && warehouseId ? R.operators({warehouseId}, {signal: sig}) : Promise.resolve([])), [open, warehouseId]);

  // Fresh form every time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setTitle('');
    setRefNo('');
    setDescription('');
    setAssigneeId(presetAssignee ?? '');
    setPriority('STANDARD');
    setDueAt('');
    setLines([]);
    setDocs([]);
    setError('');
    write.setFieldErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, presetAssignee]);

  // 422 field errors live on the first step.
  useEffect(() => {
    if (Object.keys(fe).length) setStep(0);
  }, [fe]);

  const upload = async (file: File) => {
    if (docs.length >= 10) return toast.error('At most 10 documents');
    setUploading(true);
    try {
      const r = await C.uploadTaskDocument(file);
      setDocs(d => [...d, {name: file.name, receipt: r.receipt}]);
    } catch (e) {
      toast.error('Upload failed', errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const next = () => {
    if (step === 0) {
      if (title.trim().length < 3) return setError('Give the task a title of at least 3 characters.');
      setError('');
      return setStep(1);
    }
    if (step === 1) {
      if (lines.some(l => !l.label.trim())) return setError('Every checklist line needs a label (or remove it).');
      setError('');
      return setStep(2);
    }
  };

  const confirm = async () => {
    if (!warehouseId) return;
    const t = await write.run(
      key =>
        C.createTeamTask(
          {
            warehouseId,
            title: title.trim(),
            description: description.trim() || null,
            refNo: refNo.trim() || null,
            assigneeId: assigneeId || null,
            priority,
            dueAt: dueAt ? new Date(dueAt).toISOString() : null,
            items: lines.map(l => ({label: l.label.trim(), qty: l.qty ? Number(l.qty) : null})),
            documents: docs.map(d => d.receipt),
          },
          key,
        ),
      {},
    );
    if (!t) return;
    toast.success(`${t.taskNo} created`, t.assignee ? `Assigned to ${t.assignee.name ?? 'team member'}` : 'Not assigned yet');
    onCreated?.();
    onClose();
  };

  const footerBtn = 'h-[40px] rounded-xl px-4 text-[0.92rem]';
  const assigneeName = operators.data?.find(o => o.userId === assigneeId)?.name;
  const blocked = !warehouseId ? 'Choose one warehouse in the header first.' : !can('fulfilment.supervise') ? 'Creating team tasks needs the fulfilment supervisor role in this warehouse.' : '';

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

        {blocked ? <p className="mt-6 rounded-xl bg-muted px-4 py-6 text-center text-ink-2">{blocked}</p> : null}

        {!blocked && step === 0 ? (
          <div className="mt-3 grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="att-title">
                Task title *
              </label>
              <input id="att-title" maxLength={160} value={title} onChange={e => (setTitle(e.target.value), setError(''))} className={cn(field, (fe.title || (error && title.trim().length < 3)) && 'border-red')} />
              <Err msg={fe.title} />
            </div>
            <div>
              <label className={labelCls} htmlFor="att-ref">
                Reference / ASN / Order
              </label>
              <input id="att-ref" maxLength={40} value={refNo} onChange={e => setRefNo(e.target.value)} className={field} />
              <Err msg={fe.refNo} />
            </div>
            <div>
              <label className={labelCls}>Warehouse</label>
              <p className={cn(field, 'flex items-center font-semibold')}>{whName}</p>
            </div>
            <div>
              <label className={labelCls} htmlFor="att-assignee">
                Assign to
              </label>
              <select id="att-assignee" value={assigneeId} onChange={e => setAssigneeId(e.target.value)} className={field}>
                <option value="">Not assigned yet</option>
                {(operators.data ?? []).map(o => (
                  <option key={o.userId} value={o.userId}>
                    {o.name ?? o.userId} · {o.roleLabel ?? '—'} · {o.openTasks} open{o.onShift ? ' · on shift' : ''}
                  </option>
                ))}
              </select>
              <Err msg={fe.assigneeId} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} htmlFor="att-priority">
                  Priority
                </label>
                <select id="att-priority" value={priority} onChange={e => setPriority(e.target.value as TeamTaskPriority)} className={field}>
                  <option value="URGENT">Urgent</option>
                  <option value="HIGH">High</option>
                  <option value="STANDARD">Standard</option>
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="att-due">
                  Due
                </label>
                <input id="att-due" type="datetime-local" value={dueAt} onChange={e => setDueAt(e.target.value)} className={field} />
                <Err msg={fe.dueAt} />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="att-notes">
                Instructions
              </label>
              <textarea id="att-notes" rows={3} maxLength={1000} value={description} onChange={e => setDescription(e.target.value)} placeholder="What to do, checks, exceptions" className={cn(field, 'h-auto resize-none py-3')} />
              <Err msg={fe.description} />
            </div>
          </div>
        ) : null}

        {!blocked && step === 1 ? (
          <div className="mt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-[1.07rem] font-semibold">Checklist</h3>
              <FBtn disabled={lines.length >= 50} onClick={() => setLines(l => [...l, {label: '', qty: ''}])} className="h-[34px] rounded-xl px-3 text-[0.86rem]">
                <Plus size={14} /> Add line
              </FBtn>
            </div>
            {lines.length === 0 ? <p className="mt-3 text-[0.9rem] text-ink-3">Optional: lines the assignee ticks off (up to 50).</p> : null}
            <ul className="mt-3 space-y-2">
              {lines.map((l, i) => (
                <li key={i} className="grid grid-cols-[1fr_7rem_auto] gap-2">
                  <input aria-label={`Line ${i + 1}`} maxLength={120} value={l.label} onChange={e => setLines(x => x.map((y, j) => (j === i ? {...y, label: e.target.value} : y)))} placeholder="e.g. Count Layer Feed 50 kg in rack B-04" className={cn(field, 'mt-0')} />
                  <input aria-label={`Quantity ${i + 1}`} inputMode="numeric" value={l.qty} onChange={e => setLines(x => x.map((y, j) => (j === i ? {...y, qty: e.target.value.replace(/[^\d]/g, '')} : y)))} placeholder="Qty" className={cn(field, 'mt-0')} />
                  <button type="button" aria-label="Remove line" onClick={() => setLines(x => x.filter((_, j) => j !== i))} className="grid size-[46px] place-items-center rounded-xl text-ink-3 hover:bg-muted hover:text-red">
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <Err msg={fe.items} />

            <h3 className="mt-6 text-[1.07rem] font-semibold">Documents</h3>
            <p className="mt-1 text-[0.82rem] text-ink-3">PDF or photo, up to 10 MB each, at most 10.</p>
            <ul className="mt-2">
              {docs.map((d, i) => (
                <li key={d.receipt} className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-[0.95rem]">
                  <span className="truncate">{d.name}</span>
                  <button type="button" onClick={() => setDocs(x => x.filter((_, j) => j !== i))} className="text-[0.82rem] font-semibold text-red">
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <label className={cn('mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-[0.88rem] font-semibold', uploading && 'opacity-50')}>
              <Upload size={14} /> {uploading ? 'Uploading…' : 'Attach file'}
              <input
                type="file"
                className="sr-only"
                accept=".pdf,.jpg,.jpeg,.png"
                disabled={uploading}
                onChange={e => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void upload(f);
                }}
              />
            </label>
            <Err msg={fe.documents} />
          </div>
        ) : null}

        {!blocked && step === 2 ? (
          <div className="mt-4 rounded-[20px] bg-surface p-4 shadow-card">
            <h3 className="text-[1.07rem] font-semibold">Review the task before creating it</h3>
            <dl className="mt-2 text-[0.92rem]">
              {[
                ['Title', title.trim()],
                ['Reference', refNo.trim() || '—'],
                ['Warehouse', whName],
                ['Assigned to', assigneeName ?? 'Not assigned yet'],
                ['Priority', priority === 'URGENT' ? 'Urgent' : priority === 'HIGH' ? 'High' : 'Standard'],
                ['Due', dueAt ? new Date(dueAt).toLocaleString('en-IN') : '—'],
                ['Checklist', `${lines.length} lines`],
                ['Documents', `${docs.length} attached`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between border-b border-line py-2.5">
                  <dt>{k}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}

        {error ? <p className="mt-2 text-[0.88rem] text-red">{error}</p> : null}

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
          {blocked ? null : step < 2 ? (
            <FBtn variant="orange" onClick={next} disabled={uploading} className={footerBtn}>
              Next <ArrowRight size={14} />
            </FBtn>
          ) : (
            <FBtn variant="orange" onClick={() => void confirm()} disabled={write.busy} className={footerBtn}>
              {write.busy ? 'Creating…' : 'Create task'}
            </FBtn>
          )}
        </div>
      </div>
    </Modal>
  );
}
