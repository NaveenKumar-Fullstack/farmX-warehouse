'use client';
/** 09 / 1 Sampling & COA (W16.01–W16.10, D-78 N23 / C50). */
import Image from 'next/image';
import {useState} from 'react';
import {AlertTriangle, Check, Diamond, Gauge, RefreshCw, Upload} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {GFCard, GFKpi, GFPage, GFTabs} from '@/components/flow/GuidedFlowKit';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {ComingSoon} from '@/components/ui/ApiStates';
import {qualityRepository as R, SAMPLE_BUCKETS, COA_STATUSES, type SampleBucket, type SampleAction, type SampleDetail, type CoaDetail, type Spec, type ResultInput} from '@/repositories/quality.repository';
import {useWarehouses} from '@/store/shell';
import {QUALITY_FLOW, QK, useQScope, QPill, Tabs, Lookup, Facts, Note, nf, pct, dateText, humanize, btn, primary} from '../QualityFlow';
import {DetailModal, KeyList, Loaded, ReasonModal, Input, Select, useKeyset, useWrite, errorsText, num} from './kit';

type View = 'samples' | 'coas' | 'labs' | 'specs';

export function SamplingScreen() {
  const s = useQScope();
  const whs = useWarehouses();
  const whName = s.warehouseId ? (whs.find(w => w.id === s.warehouseId)?.name ?? 'Warehouse') : 'All warehouses';
  const dash = useLoad(sig => R.dashboard({from: s.period.from, to: s.period.to, warehouseId: s.warehouseId}, {signal: sig}), [s.period.from, s.period.to, s.warehouseId]);
  const summary = useLoad(sig => R.sampleSummary(s.warehouseId, {signal: sig}), [s.warehouseId]);
  const [view, setView] = useState<View>('samples');
  const d = dash.data;
  const hero = (
    <>
      <section className="grid overflow-hidden rounded-[20px] border border-line bg-surface shadow-card md:grid-cols-[1.75fr_1fr]">
        <div className="p-5">
          <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-brand">
            <span className="grid size-3.5 place-items-center rounded-sm bg-green text-[0.5rem] text-white">✓</span> FarmX Warehouse · Quality &amp; Compliance
          </p>
          <h2 className="mt-1.5 text-[1.7rem] font-bold tracking-tight">Quality &amp; Compliance</h2>
          <p className="mt-1 text-[0.78rem] text-ink-2">Sampling, COA, cold-chain monitoring, quarantine and full audit trail.</p>
          <div className="mt-3 flex flex-wrap gap-2 text-[0.72rem] font-semibold">
            <span className="rounded-md bg-muted px-2.5 py-1">{whName}</span>
            <span className="rounded-md bg-orange-soft px-2.5 py-1 text-brand">{s.period.from === s.period.to ? s.period.from : `${s.period.from} → ${s.period.to}`}</span>
            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2.5 py-1">
              FSSAI / GMP <ComingSoon label="Future" />
            </span>
          </div>
        </div>
        <div className="relative hidden min-h-[150px] md:block">
          <Image src="/Warehouse Isometric Exterior.png" alt="" fill sizes="420px" className="object-cover" />
          <button
            type="button"
            onClick={() => (dash.retry(), summary.retry())}
            className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-2.5 py-1 text-[0.72rem] text-ink-2 backdrop-blur">
            Refresh <RefreshCw size={11} />
          </button>
        </div>
      </section>
      <GFTabs cfg={QUALITY_FLOW} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <GFKpi label="Under QC" value={nf(d?.kpis.underQc)} hint="Batches pending a QA decision" icon={<Diamond size={16} />} />
        <GFKpi label="Approved" value={nf(d?.kpis.approved)} hint="Certificates approved in the period" icon={<Check size={16} />} />
        <GFKpi label="Quarantine units" value={nf(d?.kpis.quarantineUnits)} hint="Units received of quarantined batches" icon={<AlertTriangle size={16} />} />
        <GFKpi label="Docs complete" value={pct(d?.kpis.docsCompletePct)} hint={`Recalls this year: ${nf(d?.kpis.recallsYtd)}`} icon={<Gauge size={16} />} />
      </div>
    </>
  );
  return (
    <GFPage cfg={QUALITY_FLOW} slug="" hero={hero}>
      <div className="grid gap-4 lg:grid-cols-3">
        <GFCard title="Samples">
          <Facts
            rows={[
              ['Pending collection', nf(summary.data?.pendingCollection)],
              ['At lab', nf(summary.data?.atLab)],
              ['TAT overdue', nf(summary.data?.tatOverdue)],
              ['Failed (30 days)', nf(summary.data?.failed30d)],
            ]}
          />
        </GFCard>
        <GFCard title="Result mix & workflow">
          <Facts
            rows={[
              ...(d?.resultMix ?? []).map(m => [humanize(m.verdict), `${nf(m.count)} (${pct(m.pct)})`] as [string, string]),
              ['Received → sampling', `${nf(d?.workflow.received)} → ${nf(d?.workflow.sampling)}`],
              ['Testing → review', `${nf(d?.workflow.testing)} → ${nf(d?.workflow.review)}`],
            ]}
          />
        </GFCard>
        <GFCard title="By category & incidents">
          <Facts
            rows={[
              ['By category', d && d.byCategory !== null ? 'See report' : <ComingSoon key="c" />],
              ['Open incidents', d && d.kpis.openIncidents !== null ? nf(d.kpis.openIncidents) : <ComingSoon key="i" />],
            ]}
          />
        </GFCard>
      </div>
      <GFCard title="Recent batches & inspections">
        <Tabs
          tabs={[
            {key: 'samples', label: 'Samples'},
            {key: 'coas', label: 'Certificates (COA)'},
            {key: 'labs', label: 'Laboratories'},
            {key: 'specs', label: 'SKU specifications'},
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'samples' ? <Samples onChanged={() => (summary.retry(), dash.retry())} /> : view === 'coas' ? <Coas /> : view === 'labs' ? <Labs /> : <Specs />}
      </GFCard>
    </GFPage>
  );
}

/* ── samples ── */
function Samples({onChanged}: {onChanged: () => void}) {
  const s = useQScope();
  const [bucket, setBucket] = useState<SampleBucket | ''>('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const list = useKeyset(
    (cursor, signal) =>
      R.samples(
        {
          warehouseId: s.warehouseId,
          bucket: bucket || undefined,
          q: term || undefined,
          cursor,
        },
        {signal},
      ),
    [s.warehouseId, bucket, term],
  );
  const reload = () => (list.reload(), onChanged());
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Tabs tabs={[{key: '' as const, label: 'All'}, ...SAMPLE_BUCKETS.map(b => ({key: b, label: humanize(b)}))]} value={bucket} onChange={setBucket} />
        <div className="flex gap-2">
          <Lookup placeholder="Sample, CN or batch no." label="Search samples" onSubmit={setTerm} />
          {s.single && s.can(QK.hold) ? (
            <button type="button" className={primary} onClick={() => setCreating(true)}>
              New sample
            </button>
          ) : null}
        </div>
      </div>
      <KeyList res={list} empty="No samples match.">
        {items => (
          <RTable head={['Sample', 'Batch', 'Product', 'Lab', 'Qty', 'Expected result', 'Status']}>
            {items.map(r => (
              <tr key={r.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(r.id)}>
                <RTd className="font-semibold">{r.sampleNo}</RTd>
                <RTd>{r.batchNo ?? '—'}</RTd>
                <RTd>{r.product ? `${r.product.name} · ${r.product.sku}` : '—'}</RTd>
                <RTd>{r.lab?.name ?? '—'}</RTd>
                <RTd>
                  {nf(r.qty)} {r.qtyUnit}
                </RTd>
                <RTd>{dateText(r.expectedResultAt)}</RTd>
                <RTd>
                  <QPill status={r.status} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open ? <SampleModal id={open} onClose={() => setOpen(null)} onChanged={reload} /> : null}
      {creating && s.warehouseId ? <NewSample warehouseId={s.warehouseId} onClose={() => setCreating(false)} onDone={reload} /> : null}
    </>
  );
}

function NewSample({warehouseId, onClose, onDone}: {warehouseId: string; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const labs = useLoad(sig => R.labs('ACTIVE', {signal: sig}), []);
  const [f, setF] = useState({
    batchId: '',
    qty: '3',
    qtyUnit: '',
    cnNo: '',
    labId: '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({...x, [k]: v}));
  return (
    <FieldModal
      open
      title="New sample"
      sub="Draw a QC sample from a batch received at this warehouse."
      primary="Create sample"
      busy={w.busy}
      disabled={!f.batchId.trim() || !Number(f.qty)}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(
          k =>
            R.createSample(
              {
                warehouseId,
                batchId: f.batchId.trim(),
                qty: Number(f.qty),
                qtyUnit: f.qtyUnit || undefined,
                cnNo: f.cnNo || undefined,
                labId: f.labId || undefined,
              },
              k,
            ),
          {success: 'Sample created'},
        );
        if (r) {
          onDone();
          onClose();
        }
      }}>
      <Input label="Batch ID" value={f.batchId} onChange={set('batchId')} required placeholder="Batch UUID" error={w.fieldErrors['body.batchId']} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Quantity" type="number" value={f.qty} onChange={set('qty')} required />
        <Input label="Unit" value={f.qtyUnit} onChange={set('qtyUnit')} placeholder="From the SKU spec" />
      </div>
      <Input label="Consignment no." value={f.cnNo} onChange={set('cnNo')} placeholder="Latest receipt if empty" error={w.fieldErrors['body.cnNo']} />
      <Select
        label="Laboratory"
        value={f.labId}
        onChange={set('labId')}
        options={[
          {value: '', label: 'Default lab of the SKU spec'},
          ...(labs.data ?? []).map(l => ({
            value: l.id,
            label: `${l.name} (${humanize(l.type)})`,
          })),
        ]}
      />
      {w.fieldErrors['body.labId'] ? <Note tone="red">{w.fieldErrors['body.labId']}</Note> : null}
    </FieldModal>
  );
}

const ACTION_LABEL: Record<SampleAction, string> = {
  collect: 'Mark collected',
  send: 'Send to lab',
  'lab-status': 'Lab status',
  flag: 'Flag',
  cancel: 'Cancel sample',
};

function SampleModal({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const s = useQScope();
  const res = useLoad(sig => R.sample(id, {signal: sig}), [id]);
  const [act, setAct] = useState<SampleAction | 'results' | null>(null);
  const reload = () => (res.retry(), onChanged());
  const d = res.data;
  const canAct = d ? s.can(QK.hold) : false;
  return (
    <DetailModal
      open
      wide
      title={d ? `Sample ${d.sampleNo}` : 'Sample'}
      sub={d ? <QPill status={d.status} /> : null}
      onClose={onClose}
      actions={
        d ? (
          <>
            {(['collect', 'send', 'lab-status', 'flag', 'cancel'] as SampleAction[])
              .filter(a => d.actions.includes(a) && canAct)
              .map(a => (
                <button key={a} type="button" className={a === 'cancel' || a === 'flag' ? btn : primary} onClick={() => setAct(a)}>
                  {ACTION_LABEL[a]}
                </button>
              ))}
            {d.actions.includes('enter-results') && s.can(QK.coaPublish) ? (
              <button type="button" className={primary} onClick={() => setAct('results')}>
                Enter results
              </button>
            ) : null}
          </>
        ) : null
      }>
      <Loaded res={res}>
        {d => (
          <>
            <ol className="flex flex-wrap gap-2">
              {d.steps.map(st => (
                <li key={st.key} className="rounded-lg border border-line px-2.5 py-1 text-[0.74rem]">
                  <span className="text-ink-3">{st.no}</span> {st.label} · <QPill status={st.state} />
                </li>
              ))}
            </ol>
            <Facts
              rows={[
                ['Batch', d.batchNo ?? '—'],
                ['Product', d.product ? `${d.product.name} · ${d.product.sku}` : '—'],
                ['Quantity', `${nf(d.qty)} ${d.qtyUnit}`],
                ['Consignment', d.cnNo ?? '—'],
                ['Lab', d.lab?.name ?? '—'],
                ['Lab reference', d.labRef ?? '—'],
                ['Collected', dateText(d.collectedAt, true)],
                ['Sent', dateText(d.sentAt, true)],
                ['Results', dateText(d.resultsAt, true)],
                ['Expected result', dateText(d.expectedResultAt, true)],
                ['Certificate', d.coa ? `${d.coa.coaNo} · ${humanize(d.coa.status)}` : '—'],
                ['Source', humanize(d.source)],
              ]}
            />
            <Timeline
              rows={d.timeline.map(t => ({
                at: t.at,
                text: `${humanize(t.type)}${t.toStatus ? ` → ${humanize(t.toStatus)}` : ''}`,
                note: t.note,
              }))}
            />
            {act && act !== 'results' ? <SampleActionModal d={d} action={act} onClose={() => setAct(null)} reload={reload} /> : null}
            {act === 'results' ? (
              <ResultsModal
                title={`Results · ${d.sampleNo}`}
                variantId={d.product?.variantId ?? null}
                version={d.version}
                withFile
                onClose={() => setAct(null)}
                reload={reload}
                save={(body, k) => R.sampleResults(d.id, body, k)}
              />
            ) : null}
          </>
        )}
      </Loaded>
    </DetailModal>
  );
}

function SampleActionModal({d, action, onClose, reload}: {d: SampleDetail; action: SampleAction; onClose: () => void; reload: () => void}) {
  const [labRef, setLabRef] = useState(d.labRef ?? '');
  const [status, setStatus] = useState<'ACKNOWLEDGED' | 'TESTING' | 'RESULTS_RECEIVED'>('ACKNOWLEDGED');
  const needsNote = action === 'flag' || action === 'cancel';
  return (
    <ReasonModal
      open
      title={`${ACTION_LABEL[action]} · ${d.sampleNo}`}
      label="Note"
      optional={!needsNote}
      primary={ACTION_LABEL[action]}
      tone={action === 'cancel' ? 'red' : 'brand'}
      success={`${ACTION_LABEL[action]}: done`}
      onClose={onClose}
      reload={reload}
      submit={(note, k) =>
        R.sampleAction(
          d.id,
          action,
          {
            expectedVersion: d.version,
            note: note || undefined,
            ...(action === 'send' || action === 'lab-status' ? {labRef: labRef || undefined} : {}),
            ...(action === 'lab-status' ? {status} : {}),
          },
          k,
        )
      }>
      {action === 'send' || action === 'lab-status' ? <Input label="Lab reference" value={labRef} onChange={setLabRef} /> : null}
      {action === 'lab-status' ? (
        <Select
          label="Lab status"
          value={status}
          onChange={v => setStatus(v as typeof status)}
          options={['ACKNOWLEDGED', 'TESTING', 'RESULTS_RECEIVED'].map(v => ({
            value: v,
            label: humanize(v),
          }))}
        />
      ) : null}
    </ReasonModal>
  );
}

/** Results per SKU-spec parameter (+ optional lab report file and certificate fields). */
function ResultsModal({
  title,
  variantId,
  version,
  withFile,
  onClose,
  reload,
  save,
}: {
  title: string;
  variantId: string | null;
  version: number;
  withFile?: boolean;
  onClose: () => void;
  reload: () => void;
  save: (
    body: {
      results: ResultInput[];
      expectedVersion: number;
      receipt?: string;
      certificateRef?: string;
      issuedAt?: string;
    },
    k: string,
  ) => Promise<unknown>;
}) {
  const w = useWrite();
  const spec = useLoad<Spec | null>(sig => (variantId ? R.spec(variantId, {signal: sig}) : Promise.resolve(null)), [variantId]);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [file, setFile] = useState<File | null>(null);
  const [cert, setCert] = useState({certificateRef: '', issuedAt: ''});
  const params = spec.data?.params ?? [];
  return (
    <FieldModal
      open
      title={title}
      sub="Values are checked against the active SKU specification on the server."
      primary="Save results"
      busy={w.busy}
      disabled={params.length === 0}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(
          async k => {
            const receipt = withFile && file ? (await R.uploadDocument(file)).receipt : undefined;
            const results = params.map(p =>
              p.rule === 'TEXT'
                ? {paramCode: p.code, valueText: vals[p.code]?.trim() || null}
                : {
                    paramCode: p.code,
                    valueNum: num(vals[p.code] ?? '') ?? null,
                  },
            );
            return save(
              {
                results,
                expectedVersion: version,
                receipt,
                certificateRef: cert.certificateRef || undefined,
                issuedAt: cert.issuedAt || undefined,
              },
              k,
            );
          },
          {success: 'Results saved', reload},
        );
        if (r !== undefined) {
          reload();
          onClose();
        }
      }}>
      {spec.status === 'loading' ? <Note>Loading the specification…</Note> : params.length === 0 ? <Note tone="orange">No active SKU specification: results cannot be entered.</Note> : null}
      {params.map(p => (
        <FlowField key={p.code} label={`${p.name} (${p.specLabel})${p.critical ? ' · critical' : ''}`}>
          <input value={vals[p.code] ?? ''} onChange={e => setVals(v => ({...v, [p.code]: e.target.value}))} type={p.rule === 'TEXT' ? 'text' : 'number'} className={fieldCls} placeholder={p.unit ?? ''} />
        </FlowField>
      ))}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Certificate ref." value={cert.certificateRef} onChange={v => setCert(c => ({...c, certificateRef: v}))} />
        <Input label="Issued on" type="date" value={cert.issuedAt} onChange={v => setCert(c => ({...c, issuedAt: v}))} />
      </div>
      {withFile ? (
        <FlowField label="Lab report (PDF / image, optional)">
          <input type="file" accept="application/pdf,image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-[0.8rem]" />
        </FlowField>
      ) : null}
    </FieldModal>
  );
}

export function Timeline({rows}: {rows: {at: string; text: string; note?: string | null}[]}) {
  if (rows.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 text-[0.86rem] font-semibold">Timeline</h3>
      <ol className="space-y-1.5 text-[0.78rem]">
        {rows.map((r, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-36 shrink-0 text-ink-3">{dateText(r.at, true)}</span>
            <span>
              {r.text}
              {r.note ? <span className="text-ink-2"> · {r.note}</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ── COAs ── */
function Coas() {
  const s = useQScope();
  const [status, setStatus] = useState('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [upload, setUpload] = useState(false);
  const list = useKeyset((cursor, signal) => R.coas({status: status || undefined, q: term || undefined, cursor}, {signal}), [status, term]);
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Tabs tabs={[{key: '', label: 'All'}, ...COA_STATUSES.map(k => ({key: k, label: humanize(k)}))]} value={status} onChange={setStatus} />
        <div className="flex gap-2">
          <Lookup placeholder="COA or batch no." label="Search certificates" onSubmit={setTerm} />
          {s.can(QK.coaPublish) ? (
            <button type="button" className={primary} onClick={() => setUpload(true)}>
              <Upload size={13} /> Upload COA
            </button>
          ) : null}
        </div>
      </div>
      <KeyList res={list} empty="No certificates match.">
        {items => (
          <RTable head={['COA', 'Batch', 'Product', 'Manufacturer', 'Validity', 'Verdict', 'Status']}>
            {items.map(r => (
              <tr key={r.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(r.id)}>
                <RTd className="font-semibold">{r.coaNo}</RTd>
                <RTd>{r.batchNo ?? '—'}</RTd>
                <RTd>{r.product ? `${r.product.name} · ${r.product.sku}` : '—'}</RTd>
                <RTd>{r.manufacturer ?? '—'}</RTd>
                <RTd>{r.validity.text}</RTd>
                <RTd>
                  <QPill status={r.verdict} />
                </RTd>
                <RTd>
                  <QPill status={r.status} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open ? <CoaModal id={open} onClose={() => setOpen(null)} onChanged={list.reload} /> : null}
      {upload ? <UploadCoa onClose={() => setUpload(false)} onDone={list.reload} /> : null}
    </>
  );
}

function UploadCoa({onClose, onDone}: {onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [file, setFile] = useState<File | null>(null);
  const [f, setF] = useState({
    batchNo: '',
    cnNo: '',
    certificateRef: '',
    issuerName: '',
    issuedAt: '',
    validUntil: '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({...x, [k]: v}));
  return (
    <FieldModal
      open
      title="Upload manufacturer COA"
      sub="The file is uploaded first; the certificate is linked to the batch received at your warehouse."
      primary="Upload"
      busy={w.busy}
      disabled={!file || !f.batchNo.trim()}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        if (!file) return;
        const r = await w.run(
          async k => {
            const {receipt} = await R.uploadDocument(file);
            return R.uploadCoa(
              {
                receipt,
                batchNo: f.batchNo.trim(),
                cnNo: f.cnNo || undefined,
                certificateRef: f.certificateRef || undefined,
                issuerName: f.issuerName || undefined,
                issuedAt: f.issuedAt || undefined,
                validUntil: f.validUntil || undefined,
              },
              k,
            );
          },
          {success: 'Certificate uploaded'},
        );
        if (r) {
          onDone();
          onClose();
        }
      }}>
      <FlowField label="Certificate file (PDF / image)" required>
        <input type="file" accept="application/pdf,image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-[0.8rem]" />
      </FlowField>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Batch no. on the document" value={f.batchNo} onChange={set('batchNo')} required error={w.fieldErrors['body.batchNo']} />
        <Input label="Consignment no." value={f.cnNo} onChange={set('cnNo')} />
        <Input label="Certificate ref." value={f.certificateRef} onChange={set('certificateRef')} />
        <Input label="Issuer" value={f.issuerName} onChange={set('issuerName')} />
        <Input label="Issued on" type="date" value={f.issuedAt} onChange={set('issuedAt')} />
        <Input label="Valid until" type="date" value={f.validUntil} onChange={set('validUntil')} />
      </div>
    </FieldModal>
  );
}

function CoaModal({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const s = useQScope();
  const res = useLoad(sig => R.coa(id, {signal: sig}), [id]);
  const [act, setAct] = useState<'map' | 'results' | null>(null);
  const reload = () => (res.retry(), onChanged());
  const d = res.data;
  const pub = s.can(QK.coaPublish);
  return (
    <DetailModal
      open
      wide
      title={d ? `Certificate ${d.coaNo}` : 'Certificate'}
      sub={d ? <QPill status={d.status} /> : null}
      onClose={onClose}
      actions={
        d && pub ? (
          <>
            {d.actions.includes('confirm-mapping') ? (
              <button type="button" className={btn} onClick={() => setAct('map')}>
                Confirm batch mapping
              </button>
            ) : null}
            {d.actions.includes('enter-results') ? (
              <button type="button" className={primary} onClick={() => setAct('results')}>
                Enter results
              </button>
            ) : null}
          </>
        ) : null
      }>
      <Loaded res={res}>
        {d => (
          <>
            <Facts
              rows={[
                ['Source', humanize(d.source)],
                ['Batch', d.batch ? `${d.batch.batchNo} (exp ${d.batch.expiryDate ?? '—'})` : (d.batchNoOnDocument ?? '—')],
                ['Product', d.product ? `${d.product.name} · ${d.product.sku}` : '—'],
                ['Lab', d.lab?.name ?? '—'],
                ['Issuer', d.issuerName ?? '—'],
                ['Issued / valid until', `${d.issuedAt ?? '—'} / ${d.validUntil ?? '—'}`],
                ['Validity', d.validity.text],
                ['Mapping', d.mapping.confirmed ? `Confirmed ${dateText(d.mapping.confirmedAt)}` : 'Not confirmed'],
                ['QR mapping', d.qrMapping?.text ?? '—'],
                ['Signature', d.signature.state === 'SIGNED' ? `Signed ${dateText(d.signature.reviewedAt)}` : 'Pending QA review (admin)'],
                [
                  'Document',
                  d.document?.url ? (
                    <a key="doc" href={d.document.url} target="_blank" rel="noreferrer" className="text-brand underline">
                      Open file
                    </a>
                  ) : (
                    '—'
                  ),
                ],
                ['Summary', `${d.summary.conforms} conform · ${d.summary.fails} fail · ${d.summary.review} review`],
              ]}
            />
            {d.results.length ? (
              <RTable head={['Parameter', 'Spec', 'Value', 'Verdict']} minW={520}>
                {d.results.map(r => (
                  <tr key={r.paramCode}>
                    <RTd>
                      {r.paramName}
                      {r.critical ? <span className="ml-1 text-[0.7rem] text-red">critical</span> : null}
                    </RTd>
                    <RTd>{r.specLabel}</RTd>
                    <RTd>{r.value}</RTd>
                    <RTd>
                      <QPill status={r.verdict} />
                    </RTd>
                  </tr>
                ))}
              </RTable>
            ) : (
              <Note>No results entered yet.</Note>
            )}
            {d.note ? <Note>{d.note}</Note> : null}
            {act === 'map' ? <ConfirmMapping d={d} onClose={() => setAct(null)} reload={reload} /> : null}
            {act === 'results' ? (
              <ResultsModal
                title={`Results · ${d.coaNo}`}
                variantId={d.product?.variantId ?? null}
                version={d.version}
                onClose={() => setAct(null)}
                reload={reload}
                save={(body, k) =>
                  R.coaResults(
                    d.id,
                    {
                      results: body.results,
                      expectedVersion: body.expectedVersion,
                      certificateRef: body.certificateRef,
                      issuedAt: body.issuedAt,
                    },
                    k,
                  )
                }
              />
            ) : null}
          </>
        )}
      </Loaded>
    </DetailModal>
  );
}

function ConfirmMapping({d, onClose, reload}: {d: CoaDetail; onClose: () => void; reload: () => void}) {
  const w = useWrite();
  const [batchId, setBatchId] = useState(d.batch?.batchId ?? d.mapping.candidates[0]?.batchId ?? '');
  return (
    <FieldModal
      open
      title="Confirm batch mapping"
      sub={d.qrMapping?.text ?? 'Link this certificate to the received batch.'}
      primary="Confirm"
      busy={w.busy}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(
          k =>
            R.confirmMapping(
              d.id,
              {
                batchId: d.batch ? undefined : batchId || undefined,
                expectedVersion: d.version,
              },
              k,
            ),
          {success: 'Mapping confirmed', reload},
        );
        if (r !== undefined) {
          reload();
          onClose();
        }
      }}>
      {d.batch ? (
        <Note>Batch {d.batch.batchNo} is already linked.</Note>
      ) : (
        <Select
          label="Batch"
          value={batchId}
          onChange={setBatchId}
          options={d.mapping.candidates.map(c => ({
            value: c.batchId,
            label: c.batchNo,
          }))}
          required
        />
      )}
    </FieldModal>
  );
}

/* ── labs ── */
function Labs() {
  const res = useLoad(sig => R.labs(undefined, {signal: sig}), []);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <Loaded res={res}>
        {labs =>
          labs.length === 0 ? (
            <Note>No laboratories configured (global setting).</Note>
          ) : (
            <RTable head={['Code', 'Name', 'Type', 'Accreditation', 'TAT', 'Latest sample', 'LIMS', 'Status']}>
              {labs.map(l => (
                <tr key={l.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(l.id)}>
                  <RTd className="font-semibold">{l.code}</RTd>
                  <RTd>{l.name}</RTd>
                  <RTd>{humanize(l.type)}</RTd>
                  <RTd>{l.accreditation ?? '—'}</RTd>
                  <RTd>{l.tatDays} d</RTd>
                  <RTd>{l.latestSample ? `${l.latestSample.sampleNo} · ${dateText(l.latestSample.at)}` : '—'}</RTd>
                  <RTd>{l.connector.status === 'NOT_AVAILABLE' ? <ComingSoon /> : humanize(l.connector.status)}</RTd>
                  <RTd>
                    <QPill status={l.status} />
                  </RTd>
                </tr>
              ))}
            </RTable>
          )
        }
      </Loaded>
      {open ? <LabModal id={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function LabModal({id, onClose}: {id: string; onClose: () => void}) {
  const res = useLoad(sig => R.lab(id, {signal: sig}), [id]);
  const w = useWrite();
  const [result, setResult] = useState<string | null>(null);
  return (
    <DetailModal
      open
      title={res.data?.name ?? 'Laboratory'}
      onClose={onClose}
      actions={
        <button
          type="button"
          className={btn}
          disabled={w.busy}
          onClick={async () => {
            const r = await w.run(k => R.testLab(id, k));
            if (r) setResult(`${humanize(r.mode)} · ${r.status === 'NOT_AVAILABLE' ? 'LIMS connection not available yet' : humanize(r.status)}`);
          }}>
          {w.busy ? 'Testing…' : 'Test connection'}
        </button>
      }>
      <Loaded res={res}>
        {l => (
          <>
            <Facts
              rows={[
                ['Code', l.code],
                ['Type', humanize(l.type)],
                ['Accreditation', l.accreditation ?? '—'],
                ['Turnaround', `${l.tatDays} days`],
                ['Contact', [l.contactName, l.contactPhone, l.contactEmail].filter(Boolean).join(' · ') || '—'],
                ['Address', l.address ?? '—'],
                ['Connector', `${humanize(l.connector.mode)} · ${l.connector.status === 'NOT_AVAILABLE' ? 'not available' : humanize(l.connector.status)}`],
                ['Status', <QPill key="s" status={l.status} />],
              ]}
            />
            <Note>{l.connector.note}</Note>
            {result ? <Note tone="blue">{result}</Note> : null}
          </>
        )}
      </Loaded>
    </DetailModal>
  );
}

/* ── specs ── */
function Specs() {
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = useKeyset((cursor, signal) => R.specs({q: term || undefined, cursor}, {signal}), [term]);
  return (
    <>
      <div className="mb-2 flex justify-end">
        <Lookup placeholder="Product or SKU" label="Search specifications" onSubmit={setTerm} />
      </div>
      <KeyList res={list} empty="No specifications match.">
        {items => (
          <RTable head={['Product', 'Release mode', 'Sample on receipt', 'Sample qty', 'COA validity', 'Params', 'Active']}>
            {items.map(r => (
              <tr key={r.variantId ?? r.product?.sku} className="cursor-pointer hover:bg-muted/40" onClick={() => r.variantId && setOpen(r.variantId)}>
                <RTd>{r.product ? `${r.product.name} · ${r.product.sku}` : '—'}</RTd>
                <RTd>{humanize(r.releaseMode)}</RTd>
                <RTd>{r.sampleOnReceipt ? 'Yes' : 'No'}</RTd>
                <RTd>
                  {r.sampleQty} {r.sampleUnit}
                </RTd>
                <RTd>{r.coaValidityDays ? `${r.coaValidityDays} d` : '—'}</RTd>
                <RTd>{r.params.length}</RTd>
                <RTd>{r.isActive ? <QPill status="ACTIVE" /> : <QPill status="DRAFT" label="Inactive" />}</RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open ? <SpecModal variantId={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function SpecModal({variantId, onClose}: {variantId: string; onClose: () => void}) {
  const spec = useLoad(sig => R.spec(variantId, {signal: sig}), [variantId]);
  const hist = useLoad(sig => R.specHistory(variantId, {signal: sig}), [variantId]);
  return (
    <DetailModal open wide title={spec.data?.product ? `${spec.data.product.name} · spec` : 'SKU specification'} sub="Edited by global QA (admin). Read-only here." onClose={onClose}>
      <Loaded res={spec}>
        {d => (
          <>
            <Facts
              rows={[
                ['Release mode', humanize(d.releaseMode)],
                ['Sample on receipt', d.sampleOnReceipt ? `Yes · ${d.sampleQty} ${d.sampleUnit}` : 'No'],
                ['COA validity', d.coaValidityDays ? `${d.coaValidityDays} days` : '—'],
                ['Version', `v${d.version} · ${dateText(d.updatedAt)}`],
              ]}
            />
            <RTable head={['Code', 'Parameter', 'Rule', 'Spec', 'Critical']} minW={520}>
              {d.params.map(p => (
                <tr key={p.code}>
                  <RTd>{p.code}</RTd>
                  <RTd>{p.name}</RTd>
                  <RTd>{humanize(p.rule)}</RTd>
                  <RTd>{p.specLabel}</RTd>
                  <RTd>{p.critical ? 'Yes' : 'No'}</RTd>
                </tr>
              ))}
            </RTable>
          </>
        )}
      </Loaded>
      <Loaded res={hist} empty="No history.">
        {h => (
          <Timeline
            rows={h.map(x => ({
              at: x.changedAt,
              text: `v${x.version}`,
              note: x.reason,
            }))}
          />
        )}
      </Loaded>
    </DetailModal>
  );
}
