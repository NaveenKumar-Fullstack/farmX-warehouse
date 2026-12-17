'use client';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {Drawer} from '@/components/dashboard/DashKit';
import {Block, label, nf, pctText, PickWarehouse, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {FlowCard, FlowPage} from '@/components/fulfilment/FlowKit';
import {CountTabs, Facts, FileButton, KpiRow, RangeSelect, ReasonDialog, Rows, SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {InvBtn} from '@/components/inventory/InvKit';
import {MiniSelect, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {cn} from '@/lib/hooks';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import {ORDER_EXCEPTION_TYPES, type ExceptionBulkAction, type ExceptionDetail, type ExceptionFilter, type ExceptionStatus, type ExceptionType, type ResolveAction, type Severity} from '@/repositories/fulfilment-flow.types';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const STATUS = {'Open (all open states)': undefined, Open: 'OPEN', 'In review': 'IN_REVIEW', 'Pending approval': 'PENDING_APPROVAL', Resolved: 'RESOLVED', Closed: 'CLOSED', Cancelled: 'CANCELLED', 'Every status': 'all'} as const;
const SEVERITY = {'All severities': undefined, Critical: 'CRITICAL', High: 'HIGH', Medium: 'MEDIUM', Low: 'LOW'} as const;
const SLA = {'Any SLA': undefined, 'On track': 'ON_TRACK', 'Due soon': 'DUE_SOON', Overdue: 'OVERDUE'} as const;
const SEV_TONE = {CRITICAL: 'red', HIGH: 'orange', MEDIUM: 'amber', LOW: 'grey'} as const;
const STATUS_TONE = {OPEN: 'orange', IN_REVIEW: 'blue', PENDING_APPROVAL: 'purple', RESOLVED: 'green', CLOSED: 'grey', CANCELLED: 'grey'} as const;
/** No next-step field exists (D-78 C35): derived from the status machine. */
const NEXT_STEP: Record<ExceptionStatus, string> = {OPEN: 'Assign a reviewer', IN_REVIEW: 'Investigate or resolve', PENDING_APPROVAL: 'Approve or return', RESOLVED: '—', CLOSED: '—', CANCELLED: '—'};
const ALL_TYPES: ExceptionType[] = ['SHORTAGE', 'PARTIAL', 'CANCELLATION', 'ALLOCATION_ISSUE', 'QUALITY', 'DELIVERY', 'DAMAGE', 'TEMPERATURE', 'SCAN_MISMATCH', 'COMPLIANCE', 'RETURN', 'OWNERSHIP', 'STOCK_DRIFT', 'TRANSFER_VARIANCE'];
/** Resolve actions this screen can send without stock or delivery parameters. REATTEMPT / RETURN are Dispatch (Prompt 07); RESTOCK / WRITE_OFF need a stock position. */
const SIMPLE_ACTIONS: ResolveAction[] = ['RETRY_ALLOCATION', 'SPLIT', 'BACKORDER', 'PARTIAL_SHIP', 'REALLOCATE', 'NO_ACTION'];

export default function ExceptionsPage() {
  const can = useCan();
  const manage = can('fulfilment.manage');
  const raise = can('inventory.exception_raise');
  const {warehouseId, period} = useDashScope();
  const [type, setType] = useState<string>('all');
  const [status, setStatus] = useState<keyof typeof STATUS>('Open (all open states)');
  const [sev, setSev] = useState<keyof typeof SEVERITY>('All severities');
  const [sla, setSla] = useState<keyof typeof SLA>('Any SLA');
  const [q, setQ] = useState('');
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [bulk, setBulk] = useState<ExceptionBulkAction | null>(null);

  const kpis = useLoad(sig => repo.exceptionKpis({warehouseId, from: period.from, to: period.to}, sig), [warehouseId, period.from, period.to, tick]);
  const analysis = useLoad(sig => repo.exceptionAnalysis({warehouseId, from: period.from, to: period.to}, sig), [warehouseId, period.from, period.to, tick]);
  const sop = useLoad(sig => repo.sop(sig), []);
  const rules = useLoad(sig => repo.exceptionRules(sig), []);
  const filter: ExceptionFilter = {warehouseId, type: type as ExceptionFilter['type'], status: STATUS[status] as ExceptionFilter['status'], severity: SEVERITY[sev] as Severity | undefined, slaState: SLA[sla], q: q || undefined};
  const list = useList((p, sig) => repo.exceptions(filter, p, sig), [JSON.stringify(filter), tick]);

  return (
    <FlowPage
      slug="exceptions"
      section="Order Exceptions"
      sectionSub="Raise, assign, investigate and resolve shortages, partials, quality and delivery issues. Approval needs a second person."
      sectionSmall
      actions={
        <span className="flex items-center gap-2">
          <RangeSelect />
          {raise ? (
            <InvBtn variant="orange" onClick={() => setCreating(true)}>
              Raise exception
            </InvBtn>
          ) : null}
        </span>
      }>
      <Block s={kpis} h="h-24">
        {k => (
          <KpiRow
            items={[
              {label: 'Open', value: nf(k.open), hint: `${nf(k.sinceShiftStart)} since midnight`},
              {label: 'Critical', value: nf(k.critical), tone: k.critical ? 'red' : undefined},
              {label: 'Overdue', value: nf(k.overdue), tone: k.overdue ? 'red' : undefined},
              {label: 'Pending approval', value: nf(k.pendingApproval)},
              {label: 'Impacted', value: `${nf(k.impactedKg, 1)} kg`, hint: `${nf(k.restockRequiredOrders)} orders need restock`},
              {label: 'Resolved within SLA', value: pctText(k.resolvedWithinSlaPct), hint: 'Last 30 days'},
            ]}
          />
        )}
      </Block>

      <FlowCard
        title="Exception register"
        action={
          <span className="flex flex-wrap items-center gap-2">
            <MiniSelect label="Status" value={status} options={Object.keys(STATUS)} onChange={v => setStatus(v as keyof typeof STATUS)} className="w-[170px]" />
            <MiniSelect label="Severity" value={sev} options={Object.keys(SEVERITY)} onChange={v => setSev(v as keyof typeof SEVERITY)} className="w-[130px]" />
            <MiniSelect label="SLA" value={sla} options={Object.keys(SLA)} onChange={v => setSla(v as keyof typeof SLA)} className="w-[120px]" />
            <SearchBox value={q} onChange={setQ} placeholder="EX no, title, order" className="w-[200px]" />
            <FileButton load={() => repo.exceptionsCsv(filter)} fallbackName="exceptions.csv">
              Export CSV
            </FileButton>
          </span>
        }>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <CountTabs tabs={kpis.data?.tabs ?? [{key: 'all', label: 'All'}, ...ORDER_EXCEPTION_TYPES.map(t => ({key: t, label: label(t)}))]} value={type} onChange={setType} />
          {manage && sel.length ? (
            <span className="ml-auto flex flex-wrap gap-2">
              <InvBtn onClick={() => setBulk('ASSIGN')}>Assign ({sel.length})</InvBtn>
              <InvBtn onClick={() => setBulk('HOLD')}>Hold orders</InvBtn>
              <InvBtn onClick={() => setBulk('REROUTE')}>Re-route</InvBtn>
              <InvBtn variant="outline-red" onClick={() => setBulk('CLOSE')}>
                Close
              </InvBtn>
            </span>
          ) : null}
        </div>
        <RTable head={[manage ? '' : ' ', 'Exception', 'Order / product', 'Impact', 'Severity', 'Assigned reviewer', 'Next step', 'SLA', 'Status', '']} minW={1180}>
          <Rows s={list} cols={10} empty="No exceptions match these filters.">
            {rows =>
              rows.map(r => (
                <tr key={r.id}>
                  <RTd>{manage ? <input type="checkbox" aria-label={`Select ${r.exNo}`} checked={sel.includes(r.id)} onChange={e => setSel(s => (e.target.checked ? [...s, r.id].slice(0, 100) : s.filter(x => x !== r.id)))} /> : null}</RTd>
                  <RTd>
                    <p className="font-bold">{r.exNo}</p>
                    <p className="max-w-[200px] truncate text-[0.72rem] text-ink-3">
                      {r.typeLabel} · {r.title}
                    </p>
                  </RTd>
                  <RTd>
                    <p>{r.orderNo ?? '—'}</p>
                    <p className="max-w-[180px] truncate text-[0.72rem] text-ink-3">{r.productName ?? r.sku ?? r.warehouse.code ?? '—'}</p>
                  </RTd>
                  <RTd className="text-[0.78rem]">
                    {nf(r.impactedQty)} units
                    <p className="text-[0.7rem] text-ink-3">
                      need {nf(r.requiredQty)} · have {nf(r.availableQty)}
                    </p>
                  </RTd>
                  <RTd>
                    <Tag tone={SEV_TONE[r.severity]}>{label(r.severity)}</Tag>
                  </RTd>
                  <RTd>
                    {r.assignedTo ? (
                      <>
                        <p>{r.assignedTo.name ?? 'Staff'}</p>
                        <p className="text-[0.7rem] text-ink-3">{r.assignedTo.role ?? ''}</p>
                      </>
                    ) : (
                      <span className="text-ink-3">Unassigned</span>
                    )}
                  </RTd>
                  <RTd className="text-[0.78rem]">{NEXT_STEP[r.status]}</RTd>
                  <RTd className={cn('whitespace-nowrap', r.overdue && 'text-red')}>{timeText(r.slaDueAt)}</RTd>
                  <RTd>
                    <Tag tone={STATUS_TONE[r.status]}>{label(r.status)}</Tag>
                  </RTd>
                  <RTd>
                    <SmallBtn arrow onClick={() => setOpen(r.id)}>
                      Open
                    </SmallBtn>
                  </RTd>
                </tr>
              ))
            }
          </Rows>
        </RTable>
        {list.pager}
      </FlowCard>

      <div className="grid gap-4 xl:grid-cols-3">
        <FlowCard title="Analysis (this range)">
          <Block s={analysis}>
            {a => (
              <div className="space-y-2 text-[0.8rem]">
                <p>
                  {nf(a.totals.raised)} raised · {nf(a.totals.resolved)} resolved · {nf(a.totals.open)} open · {pctText(a.totals.resolvedWithinSlaPct)} within SLA
                </p>
                <ul className="space-y-1">
                  {a.byRootCause.slice(0, 6).map(g => (
                    <li key={g.key ?? 'none'} className="flex justify-between">
                      <span>{g.label ?? '—'}</span>
                      <b>{nf(g.raised)}</b>
                    </li>
                  ))}
                </ul>
                <FileButton load={() => repo.exceptionAnalysisCsv({warehouseId, from: period.from, to: period.to})} fallbackName="exception-analysis.csv">
                  Analysis CSV
                </FileButton>
              </div>
            )}
          </Block>
        </FlowCard>
        <FlowCard title={sop.data?.title ?? 'Exception SOP'}>
          <Block s={sop}>
            {s =>
              s.steps.length ? (
                <ol className="list-decimal space-y-1 pl-5 text-[0.8rem]">
                  {s.steps.map(st => (
                    <li key={st}>{st}</li>
                  ))}
                </ol>
              ) : (
                <p className="text-[0.82rem] text-ink-3">No SOP has been published yet.</p>
              )
            }
          </Block>
        </FlowCard>
        <FlowCard title="SLA rules">
          <Block s={rules}>
            {r => (
              <ul className="thin-scroll max-h-56 space-y-1 overflow-y-auto text-[0.78rem]">
                {r.items
                  .filter(x => (ORDER_EXCEPTION_TYPES as readonly string[]).includes(x.type))
                  .map(x => (
                    <li key={x.id} className="flex justify-between gap-2">
                      <span>
                        {x.typeLabel} · {label(x.severity)}
                      </span>
                      <span className="text-ink-2">
                        {x.slaMinutes >= 60 ? `${nf(x.slaMinutes / 60, 1)} h` : `${x.slaMinutes} min`}
                        {x.configured ? '' : ' (default)'}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </Block>
        </FlowCard>
      </div>

      {open ? <ExceptionDrawer id={open} onClose={() => setOpen(null)} onChanged={reload} /> : null}
      {creating ? (
        <CreateException
          warehouseId={warehouseId}
          onClose={() => setCreating(false)}
          onDone={id => {
            reload();
            setOpen(id);
          }}
        />
      ) : null}
      {bulk ? (
        <BulkDialog
          action={bulk}
          ids={sel}
          warehouseId={warehouseId}
          onClose={() => setBulk(null)}
          onDone={() => {
            setSel([]);
            reload();
          }}
        />
      ) : null}
    </FlowPage>
  );
}

function CreateException({warehouseId, onClose, onDone}: {warehouseId?: string; onClose: () => void; onDone: (id: string) => void}) {
  const [type, setType] = useState<ExceptionType>('SHORTAGE');
  const [severity, setSeverity] = useState<Severity>('MEDIUM');
  const [title, setTitle] = useState('');
  const [orderNo, setOrderNo] = useState('');
  const [impacted, setImpacted] = useState('');
  const [location, setLocation] = useState('');
  const w = useWrite();
  const submit = async () => {
    if (!warehouseId) return;
    let orderId: string | undefined;
    if (orderNo.trim()) {
      const found = await repo.orders({q: orderNo.trim(), warehouseId}, {page: 1, limit: 1}).catch(() => null);
      orderId = found?.items[0]?.orderNo === orderNo.trim() ? found.items[0].orderId : undefined;
      if (!orderId) {
        toast.error('Order not found', `No order ${orderNo.trim()} in this warehouse.`);
        return;
      }
    }
    const r = await w.run(key => repo.createException({type, severity, warehouseId, title: title.trim(), orderId, impactedQty: impacted ? Number(impacted) : undefined, reportedLocation: location.trim() || undefined}, {idempotencyKey: key}));
    if (r) {
      toast.success(`${r.exNo} raised`);
      onClose();
      onDone(r.id);
    }
  };
  return (
    <FieldModal open title="Raise exception" sub="The SLA clock starts from the rule for this type and severity." primary="Raise" onPrimary={submit} onClose={onClose} busy={w.busy} disabled={!warehouseId || title.trim().length < 5} error={Object.values(w.fieldErrors)[0]}>
      {!warehouseId ? <PickWarehouse what="the warehouse to raise it in" /> : null}
      <FlowField label="Type" required>
        <select value={type} onChange={e => setType(e.target.value as ExceptionType)} className={fieldCls}>
          {ALL_TYPES.map(t => (
            <option key={t} value={t}>
              {label(t)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Severity">
        <select value={severity} onChange={e => setSeverity(e.target.value as Severity)} className={fieldCls}>
          {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map(s => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Title" required>
        <input value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="What happened (5+ characters)" className={fieldCls} />
      </FlowField>
      <FlowField label="Order number">
        <input value={orderNo} onChange={e => setOrderNo(e.target.value)} placeholder="Optional" className={fieldCls} />
      </FlowField>
      <FlowField label="Impacted quantity">
        <input type="number" min={0} value={impacted} onChange={e => setImpacted(e.target.value)} className={fieldCls} />
      </FlowField>
      <FlowField label="Reported location">
        <input value={location} onChange={e => setLocation(e.target.value)} maxLength={60} placeholder="Bin, dock, zone" className={fieldCls} />
      </FlowField>
    </FieldModal>
  );
}

function BulkDialog({action, ids, warehouseId, onClose, onDone}: {action: ExceptionBulkAction; ids: string[]; warehouseId?: string; onClose: () => void; onDone: () => void}) {
  const ops = useLoad(sig => (warehouseId && action === 'ASSIGN' ? repo.operators({warehouseId}, sig) : Promise.resolve([])), [warehouseId, action]);
  const [target, setTarget] = useState('');
  const w = useWrite();
  const needsTarget = action === 'ASSIGN' || action === 'REROUTE';
  const submit = async (note: string) => {
    const body = {ids, action, note: note || undefined, ...(action === 'ASSIGN' ? {assignedTo: target} : {}), ...(action === 'REROUTE' ? {warehouseId: target} : {})};
    const r = await w.run(key => repo.exceptionBulk(body, {idempotencyKey: key}), {reload: onDone});
    if (!r) return;
    const failed = r.results.filter(x => !x.ok);
    if (failed.length) toast.error(`${r.done} done, ${failed.length} not changed`, failed.slice(0, 3).map(f => label(f.reason)).join(' · '));
    else toast.success(`${r.done} exception(s) updated`);
    onDone();
    onClose();
  };
  return (
    <ReasonDialog open title={`${label(action)} ${ids.length} exception(s)`} sub={action === 'HOLD' ? 'Places an operations hold on each linked order.' : action === 'REROUTE' ? 'Reallocates each linked order to the chosen warehouse.' : undefined} primary="Apply" required={false} busy={w.busy} disabled={needsTarget && !target} onClose={onClose} onSubmit={submit}>
      {action === 'ASSIGN' ? (
        <FlowField label="Reviewer" required>
          {warehouseId ? (
            <select value={target} onChange={e => setTarget(e.target.value)} className={fieldCls}>
              <option value="">Choose a reviewer</option>
              {(ops.data ?? []).map(o => (
                <option key={o.userId} value={o.userId}>
                  {o.name ?? o.userId} · {o.roleLabel ?? ''}
                </option>
              ))}
            </select>
          ) : (
            <PickWarehouse what="reviewers" />
          )}
        </FlowField>
      ) : null}
      {action === 'REROUTE' ? <WarehouseSelect value={target} onChange={setTarget} /> : null}
    </ReasonDialog>
  );
}

function WarehouseSelect({value, onChange}: {value: string; onChange: (v: string) => void}) {
  const perf = useLoad(sig => repo.warehousePerformance({}, sig), []);
  return (
    <FlowField label="Target warehouse" required>
      <select value={value} onChange={e => onChange(e.target.value)} className={fieldCls}>
        <option value="">Choose a warehouse</option>
        {(perf.data?.items ?? []).map(w => (
          <option key={w.warehouseId} value={w.warehouseId}>
            {w.code ?? '—'} · {w.name ?? ''}
          </option>
        ))}
      </select>
    </FlowField>
  );
}

type Step = 'assign' | 'investigate' | 'resolve' | 'approve' | 'return' | 'cancel' | 'escalate' | 'close';

function ExceptionDrawer({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const can = useCan();
  const manage = can('fulfilment.manage');
  const approver = can('inventory.exception_approve');
  const [tick, setTick] = useState(0);
  const reload = () => {
    setTick(t => t + 1);
    onChanged();
  };
  const d = useLoad(sig => repo.exception(id, sig), [id, tick]);
  const history = useLoad(sig => repo.exceptionHistory(id, sig), [id, tick]);
  const [step, setStep] = useState<Step | null>(null);
  const x = d.data;
  const live = x && (x.status === 'OPEN' || x.status === 'IN_REVIEW');
  const btn = (s: Step, text: string, variant: 'white' | 'orange' | 'outline-red' = 'white') => (
    <InvBtn key={s} variant={variant} onClick={() => setStep(s)}>
      {text}
    </InvBtn>
  );

  return (
    <Drawer open onClose={onClose} title={x ? `${x.exNo} · ${x.typeLabel}` : 'Exception'} label="FarmX · Order exception">
      <Block s={d} h="h-64">
        {e => (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Tag tone={STATUS_TONE[e.status]}>{label(e.status)}</Tag>
              <Tag tone={SEV_TONE[e.severity]}>{label(e.severity)}</Tag>
              {e.escalation.level ? <Tag tone="red">Escalated L{e.escalation.level}</Tag> : null}
              {e.overdue ? <Tag tone="red">Overdue</Tag> : null}
            </div>
            <p className="text-[0.9rem] font-semibold">{e.title}</p>
            <Facts
              rows={[
                ['Order', e.orderNo ?? '—'],
                ['Customer', e.customerName ?? '—'],
                ['Warehouse', e.warehouse.code ?? e.warehouse.name ?? '—'],
                ['Product', e.productName ?? e.sku ?? '—'],
                ['Required / available', `${nf(e.requiredQty)} / ${nf(e.availableQty)}`],
                ['Impacted', `${nf(e.impactedQty)} units · ${nf(e.impactedKg, 1)} kg`],
                ['Location', e.reportedLocation ?? '—'],
                ['SLA', e.slaMinutesLeft === null ? timeText(e.slaDueAt) : `${e.slaMinutesLeft < 0 ? 'overdue ' : ''}${nf(Math.abs(e.slaMinutesLeft))} min`],
              ]}
            />
            {e.investigation ? (
              <div className="rounded-xl bg-surface px-3 py-2 text-[0.8rem]">
                <p className="font-semibold">Investigation · {e.investigation.rootCauseCode ?? '—'}</p>
                <p className="text-ink-2">{e.investigation.correctiveAction ?? '—'}</p>
              </div>
            ) : null}
            {e.resolution ? (
              <p className="text-[0.8rem]">
                Resolution: <b>{label(e.resolution.action)}</b>
                {e.resolution.note ? ` · ${e.resolution.note}` : ''}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {manage && live ? [btn('assign', e.assignedTo ? 'Reassign' : 'Assign reviewer'), btn('investigate', 'Record investigation', 'orange'), btn('resolve', 'Resolve'), btn('close', 'Close'), btn('cancel', 'Cancel', 'outline-red')] : null}
              {manage && (live || e.status === 'PENDING_APPROVAL') && e.escalation.level < 3 ? btn('escalate', 'Escalate') : null}
              {approver && e.status === 'PENDING_APPROVAL' ? [btn('approve', 'Approve', 'orange'), btn('return', 'Return for review')] : null}
            </div>
            <section>
              <h3 className="mb-2 text-[0.9rem] font-bold">History</h3>
              <Block s={history} h="h-16">
                {h => (
                  <ol className="space-y-1.5 text-[0.78rem]">
                    {h.items.map(i => (
                      <li key={i.id} className="rounded-lg bg-surface px-3 py-2">
                        <b>{label(i.action.replace('exception.', ''))}</b> · {timeText(i.at)} · {i.actorUserId ? 'Staff' : 'System'}
                        {i.reason ? ` · ${i.reason}` : ''}
                      </li>
                    ))}
                  </ol>
                )}
              </Block>
            </section>
            {step ? <StepDialog step={step} x={e} onClose={() => setStep(null)} onDone={reload} /> : null}
          </div>
        )}
      </Block>
    </Drawer>
  );
}

function StepDialog({step, x, onClose, onDone}: {step: Step; x: ExceptionDetail; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const v = x.version;
  const [user, setUser] = useState('');
  const [root, setRoot] = useState('');
  const [action, setAction] = useState<ResolveAction>(x.actions.find(a => SIMPLE_ACTIONS.includes(a)) ?? 'NO_ACTION');
  const [target, setTarget] = useState('');
  const ops = useLoad(sig => (step === 'assign' ? repo.operators({warehouseId: x.warehouse.id}, sig) : Promise.resolve([])), [step, x.warehouse.id]);
  const done = (msg: string) => {
    toast.success(msg);
    onDone();
    onClose();
  };
  const go = async (text: string) => {
    const k = {reload: onDone};
    let r: ExceptionDetail | undefined;
    if (step === 'assign') r = await w.run(key => repo.assignException(x.id, {userId: user, note: text || null, expectedVersion: v}, {idempotencyKey: key}), k);
    else if (step === 'investigate') r = await w.run(key => repo.investigate(x.id, {rootCauseCode: root.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_'), correctiveAction: text, expectedVersion: v}, {idempotencyKey: key}), k);
    else if (step === 'resolve') r = await w.run(key => repo.resolveException(x.id, {action, params: action === 'REALLOCATE' ? {warehouseId: target} : {}, note: text || null, expectedVersion: v}, {idempotencyKey: key}), k);
    else if (step === 'approve') r = await w.run(key => repo.approveException(x.id, {note: text || null, expectedVersion: v}, {idempotencyKey: key}), k);
    else if (step === 'return') r = await w.run(key => repo.returnException(x.id, {reason: text, expectedVersion: v}, {idempotencyKey: key}), k);
    else if (step === 'cancel') r = await w.run(key => repo.cancelException(x.id, {reason: text, expectedVersion: v}, {idempotencyKey: key}), k);
    else if (step === 'escalate') r = await w.run(key => repo.escalateException(x.id, {reason: text, expectedVersion: v}, {idempotencyKey: key}), k);
    else if (step === 'close') r = await w.run(key => repo.patchException(x.id, {status: 'CLOSED', note: text || null, expectedVersion: v}, {idempotencyKey: key}), k);
    if (r) done(`${x.exNo} updated`);
  };
  const titles: Record<Step, string> = {assign: 'Assign reviewer', investigate: 'Record investigation', resolve: 'Resolve exception', approve: 'Approve resolution', return: 'Return for review', cancel: 'Cancel exception', escalate: 'Escalate', close: 'Close exception'};
  const optional = step === 'assign' || step === 'resolve' || step === 'approve' || step === 'close';
  const blocked = (step === 'assign' && !user) || (step === 'investigate' && root.trim().length < 2) || (step === 'resolve' && action === 'REALLOCATE' && !target);
  return (
    <ReasonDialog
      open
      title={titles[step]}
      sub={step === 'approve' ? 'You cannot approve an exception you raised or investigated.' : undefined}
      primary={titles[step].split(' ')[0]!}
      tone={step === 'cancel' ? 'red' : 'brand'}
      required={!optional}
      placeholder={step === 'investigate' ? 'Corrective action taken (5+ characters)' : undefined}
      busy={w.busy}
      disabled={blocked}
      fieldErrors={w.fieldErrors}
      onClose={onClose}
      onSubmit={go}>
      {step === 'assign' ? (
        <FlowField label="Reviewer" required>
          <select value={user} onChange={e => setUser(e.target.value)} className={fieldCls}>
            <option value="">Choose a team member</option>
            {(ops.data ?? []).map(o => (
              <option key={o.userId} value={o.userId}>
                {o.name ?? o.userId} · {o.roleLabel ?? ''}
              </option>
            ))}
          </select>
        </FlowField>
      ) : null}
      {step === 'investigate' ? (
        <FlowField label="Root cause code" required>
          <input value={root} onChange={e => setRoot(e.target.value)} maxLength={40} placeholder="e.g. WRONG_BATCH" className={fieldCls} />
        </FlowField>
      ) : null}
      {step === 'resolve' ? (
        <>
          <FlowField label="Action" required>
            <select value={action} onChange={e => setAction(e.target.value as ResolveAction)} className={fieldCls}>
              {x.actions
                .filter(a => SIMPLE_ACTIONS.includes(a))
                .map(a => (
                  <option key={a} value={a}>
                    {label(a)}
                  </option>
                ))}
            </select>
          </FlowField>
          {action === 'REALLOCATE' ? <WarehouseSelect value={target} onChange={setTarget} /> : null}
        </>
      ) : null}
    </ReasonDialog>
  );
}
