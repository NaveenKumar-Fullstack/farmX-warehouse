'use client';
import Image from 'next/image';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {AlertTriangle, Check, Diamond, Download, Gauge, RefreshCw, ShieldAlert, Thermometer} from 'lucide-react';
import {type FlowConfig, GFCard, GFKpi, GFModal, GFPage, GFTabs} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, ProductCell, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {HeldBatch} from '@/mocks/quality.mock';
import {qualityRepository} from '@/repositories/quality.repository';
import {toast} from '@/store';

/** Figma "Quality & Compliance" guided flow (09 / 1 – 9). */
export const QUALITY_FLOW: FlowConfig = {
  module: 'Quality & Compliance',
  num: '09',
  base: '/quality',
  steps: [
    {slug: '', label: 'Sampling & COA', code: 'W16.01-W16.10'},
    {slug: 'cold-chain', label: 'Cold Chain', code: 'W13.01-W13.08'},
    {slug: 'quarantine', label: 'Quarantine & Expiry', code: 'W14.01-W14.11'},
    {slug: 'recall', label: 'Batch Recall', code: 'W14.06, W14.11'},
    {slug: 'exceptions', label: 'Exceptions & Investigation', code: 'W15.01-W15.08'},
    {slug: 'compliance', label: 'Compliance Dashboard', code: 'W20.01'},
    {slug: 'invoices', label: 'Invoices / E-way Bills', code: 'W20.02-W20.05'},
    {slug: 'licences', label: 'Licences & Prescriptions', code: 'W20.06-W20.07'},
    {slug: 'registers', label: 'Registers & Audit Export', code: 'W20.08-W20.09'},
  ],
  prevOut: {label: 'Transfer Variances', href: '/transfer/variances'},
  nextOut: {label: 'Return Requests', href: '/returns'},
};

const useQuality = () => useResource(qualityRepository.data);
const wrapBatch = (s: string) => s.replace(/^(LF-050)-/, '$1\n-').replace(/^BMP-/, 'BMP-\n');
const Loading = ({res}: {res: ReturnType<typeof useQuality>}) => (res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : <PageSkeleton />);

/* ---------------- 09 / 1 Sampling & COA ---------------- */
const KPI_ICON = {diamond: Diamond, check: Check, alert: AlertTriangle, sensor: Gauge} as const;

export function SamplingScreen() {
  const res = useQuality();
  const [coa, setCoa] = useState<string | null>(null);
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const s = d.samples.find(x => x.batch === coa);
  const hero = (
    <>
      <section className="grid overflow-hidden rounded-[20px] border border-line bg-surface shadow-card md:grid-cols-[1.75fr_1fr]">
        <div className="p-5">
          <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-brand">
            <span className="grid size-3.5 place-items-center rounded-sm bg-green text-[0.5rem] text-white">✓</span> FarmX Warehouse · Quality &amp; Compliance
          </p>
          <h2 className="mt-1.5 text-[1.7rem] font-bold tracking-tight">Quality &amp; Compliance</h2>
          <p className="mt-1 text-[0.78rem] text-ink-2">Sampling, COA, cold-chain monitoring, quarantine and full audit trail.</p>
          <div className="mt-3 flex gap-2 text-[0.72rem] font-semibold">
            <span className="rounded-md bg-muted px-2.5 py-1">Mother WH – Eluru</span>
            <span className="rounded-md bg-orange-soft px-2.5 py-1 text-brand">Today</span>
          </div>
        </div>
        <div className="relative hidden min-h-[150px] md:block">
          <Image src="/Warehouse Isometric Exterior.png" alt="" fill sizes="420px" className="object-cover" />
          <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-2.5 py-1 text-[0.72rem] text-ink-2 backdrop-blur">
            27 Nov 2026, 10:42 AM (2 min ago) <RefreshCw size={11} />
          </span>
        </div>
      </section>
      <GFTabs cfg={QUALITY_FLOW} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {d.kpis.map(k => {
          const Icon = KPI_ICON[k.icon];
          return <GFKpi key={k.label} label={k.label} value={k.value} hint={k.hint} icon={<Icon size={16} />} />;
        })}
      </div>
    </>
  );
  return (
    <GFPage cfg={QUALITY_FLOW} slug="" hero={hero}>
      <GFCard title="Recent batches & inspections">
        <RTable head={['Batch', 'Product', 'Manufacturer', 'COA', 'Status']}>
          {d.samples.map(r => (
            <tr key={r.batch} className="cursor-pointer hover:bg-muted/40" onClick={() => setCoa(r.batch)}>
              <RTd className="whitespace-pre-line">{wrapBatch(r.batch)}</RTd>
              <RTd>
                <ProductCell name={r.product} sku={r.sku} emoji={r.emoji} />
              </RTd>
              <RTd>{r.manufacturer}</RTd>
              <RTd>
                <Tag tone="green">{r.coa}</Tag>
              </RTd>
              <RTd>
                <Tag tone={r.status === 'Passed' ? 'green' : r.status === 'Failed' ? 'red' : 'orange'}>{r.status}</Tag>
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
      <GFModal
        open={!!s}
        title="COA & Sample Result"
        confirmLabel={s?.status === 'Passed' ? 'Mark sample failed' : 'Mark sample passed'}
        onClose={() => setCoa(null)}
        onConfirm={async () => {
          if (!s) return;
          const next = s.status === 'Passed' ? 'Failed' : 'Passed';
          await qualityRepository.setSample(s.batch, next);
          toast.success(`Sample ${next.toLowerCase()}`, `${s.batch} · ${s.product}`);
          setCoa(null);
          res.retry();
        }}
        rows={s ? [['Batch', s.batch], ['Product', `${s.product} · ${s.sku}`], ['Manufacturer', s.manufacturer], ['COA', s.coa], ['Sample result', s.status]] : []}
      />
    </GFPage>
  );
}

/* ---------------- 09 / 2 Cold Chain (no Figma screenshot — same template) ---------------- */
export function ColdChainScreen() {
  const res = useQuality();
  const d = res.data;
  if (!d) return <Loading res={res} />;
  return (
    <GFPage cfg={QUALITY_FLOW} slug="cold-chain" section="Cold Chain" sectionSub="Linked temperature sensors for cold rooms and reefers; excursions move affected lots to quarantine review.">
      <GFCard title="Cold-chain sensors">
        <RTable head={['Sensor', 'Zone', 'Range', 'Current', 'Updated', 'Status', 'Action']}>
          {d.sensors.map(s => (
            <tr key={s.id}>
              <RTd className="font-semibold">{s.id}</RTd>
              <RTd>{s.zone}</RTd>
              <RTd>{s.range}</RTd>
              <RTd>
                <span className={cn('inline-flex items-center gap-1 font-semibold', s.status === 'Excursion' && 'text-red')}>
                  <Thermometer size={13} /> {s.status === 'Offline' ? '—' : `${s.current.toFixed(1)} °C`}
                </span>
              </RTd>
              <RTd>{s.updated}</RTd>
              <RTd>
                <Tag tone={s.status === 'In range' ? 'green' : s.status === 'Excursion' ? 'red' : 'grey'}>{s.status}</Tag>
              </RTd>
              <RTd>
                {s.status === 'Excursion' ? (
                  <SmallBtn
                    onClick={async () => {
                      await qualityRepository.ackSensor(s.id);
                      toast.success('Excursion acknowledged', `${s.id} · exception raised for QC review`);
                      res.retry();
                    }}>
                    Acknowledge
                  </SmallBtn>
                ) : (
                  <SmallBtn onClick={() => toast.info(`${s.id} logger trace`, `${s.zone} · last reading ${s.updated}`)}>Trace</SmallBtn>
                )}
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 09 / 3 & 4 Quarantine & Expiry / Batch Recall ---------------- */
export function HeldScreen({slug}: {slug: 'quarantine' | 'recall'}) {
  const router = useRouter();
  const res = useQuality();
  const [sel, setSel] = useState<HeldBatch | null>(null);
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const recall = slug === 'recall';
  return (
    <GFPage cfg={QUALITY_FLOW} slug={slug} section={recall ? 'Batch Recall' : 'Quarantine & Expiry'} sectionSub="View near-expiry, quarantined, recall and blocked lots by consignment.">
      <GFCard title="Held and near-expiry batches">
        <RTable head={['Product image & SKU', 'Brand · Batch', 'Warehouse location', 'Stock', 'Movement', 'Action']}>
          {d.held.map(r => (
            <tr key={r.batch}>
              <RTd>
                <ProductCell name={r.product} sku={r.sku} emoji={r.emoji} />
              </RTd>
              <RTd>
                <p>{r.brand}</p>
                <p className="text-[0.72rem] text-ink-3">
                  {r.batch} · {r.expiry}
                </p>
              </RTd>
              <RTd>{r.location}</RTd>
              <RTd>
                <b>{r.stock}</b> {r.unit}
              </RTd>
              <RTd>
                <span className="inline-flex flex-wrap gap-1">
                  <Tag>{r.movement}</Tag>
                  {r.recalled ? <Tag tone="red">Recalled</Tag> : null}
                </span>
              </RTd>
              <RTd>
                <SmallBtn arrow onClick={() => (recall ? setSel(r) : router.push(`/in-stock/batch/${encodeURIComponent(r.batch)}`))}>
                  View batch
                </SmallBtn>
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
      <p className="rounded-xl border border-[#ffe0c7] bg-[#fff8f2] px-3.5 py-4 text-[0.6rem] text-[#c2410c] dark:border-line dark:bg-muted">Expired, quarantined or failed batches cannot be allocated to FEFO picking. Liquidation is referred to eligible vendor-portal rules.</p>
      <GFModal
        open={!!sel}
        title="Batch Recall"
        confirmLabel={sel?.recalled ? 'Withdraw recall' : 'Initiate recall'}
        onClose={() => setSel(null)}
        onConfirm={async () => {
          if (!sel) return;
          const on = await qualityRepository.toggleRecall(sel.batch);
          toast.success(on ? 'Recall initiated' : 'Recall withdrawn', `${sel.batch} · ${on ? 'blocked from FEFO picking' : 'released to stock'}`);
          setSel(null);
          res.retry();
        }}
        rows={sel ? [['Batch', sel.batch], ['Product', `${sel.product} · ${sel.sku}`], ['Location', sel.location], ['Stock', `${sel.stock} ${sel.unit}`], ['Recall status', sel.recalled ? 'Recalled' : 'Not recalled']] : []}
      />
    </GFPage>
  );
}

/* ---------------- 09 / 5 Exceptions & Investigation ---------------- */
const DISPOSITIONS = ['Release to stock', 'Hold in quarantine', 'Return to vendor', 'Scrap / destroy'];
export function ExceptionsScreen() {
  const res = useQuality();
  const [id, setId] = useState<string | null>(null);
  const [disp, setDisp] = useState(DISPOSITIONS[1]!);
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const e = d.exceptions.find(x => x.id === id);
  const tone = (r: string) => (r === 'Pending' ? 'orange' : r === 'Under review' ? 'blue' : 'green');
  return (
    <GFPage cfg={QUALITY_FLOW} slug="exceptions" section="Exceptions & Investigation" sectionSub="Capture QA evidence, vendor response, reason, and authorized disposition.">
      <GFCard title="Quality exceptions">
        <RTable head={['Case', 'SKU', 'Issue', 'Evidence', 'Review']}>
          {d.exceptions.map(x => (
            <tr key={x.id} className="cursor-pointer hover:bg-muted/40" onClick={() => (setId(x.id), setDisp(x.disposition ?? DISPOSITIONS[1]!))}>
              <RTd className="whitespace-pre-line">{x.id.replace(/^QC-(440)$/, 'QC-\n$1')}</RTd>
              <RTd>{x.sku}</RTd>
              <RTd>{x.issue}</RTd>
              <RTd>{x.evidence}</RTd>
              <RTd>
                <Tag tone={tone(x.review)}>{x.review}</Tag>
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
      <GFModal
        open={!!e}
        title="Quality Exception"
        confirmLabel={e?.review === 'Pending' ? 'Start review' : e?.review === 'Under review' ? 'Close with disposition' : 'Update disposition'}
        onClose={() => setId(null)}
        onConfirm={async () => {
          if (!e) return;
          const next = e.review === 'Pending' ? 'Under review' : 'Closed';
          await qualityRepository.review(e.id, next, next === 'Closed' ? disp : undefined);
          toast.success(`${e.id} ${next.toLowerCase()}`, next === 'Closed' ? disp : 'QA evidence captured');
          setId(null);
          res.retry();
        }}
        rows={e ? [['Case', e.id], ['SKU', e.sku], ['Issue', e.issue], ['Evidence', e.evidence], ['Review', e.review]] : []}>
        {e && e.review !== 'Pending' ? (
          <label className="mt-3 block text-[0.8rem] font-semibold">
            Authorized disposition
            <select value={disp} onChange={ev => setDisp(ev.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-line bg-surface px-2.5 text-[0.84rem] font-normal outline-none focus:border-brand">
              {DISPOSITIONS.map(o => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
        ) : null}
      </GFModal>
    </GFPage>
  );
}

/* ---------------- 09 / 6 Compliance Dashboard ---------------- */
export function ComplianceScreen() {
  const res = useQuality();
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const parts = [
    {v: 58, c: '#ff5a14'},
    {v: 20, c: '#ff8a3d'},
    {v: 10, c: '#ffc49a'},
    {v: 12, c: '#eef0f3'},
  ];
  const r = 52;
  const circ = 2 * Math.PI * r;
  let off = 0;
  return (
    <GFPage cfg={QUALITY_FLOW} slug="compliance" section="Compliance Dashboard" sectionSub="Mandatory documents, prescriptions, COAs and audit readiness.">
      <GFCard title="Compliance coverage">
        <div className="grid place-items-center py-2">
          <svg viewBox="0 0 140 140" className="size-[150px]" role="img" aria-label="Compliance coverage">
            {parts.map((p, i) => {
              const len = (p.v / 100) * circ;
              const el = <circle key={i} cx="70" cy="70" r={r} fill="none" stroke={p.c} strokeWidth="18" strokeDasharray={`${len} ${circ - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />;
              off += len;
              return el;
            })}
          </svg>
        </div>
        <ul className="mt-4 space-y-3">
          {d.coverage.map(c => (
            <li key={c.label} className="grid grid-cols-[110px_1fr_40px] items-center gap-3 text-[0.76rem]">
              <span className="text-ink-2">{c.label}</span>
              <span className="h-2 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-[linear-gradient(90deg,#ff5a14,#ffa66e)]" style={{width: `${c.pct}%`}} />
              </span>
              <b className="text-right">{c.pct}%</b>
            </li>
          ))}
        </ul>
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 09 / 7 Invoices / E-way Bills ---------------- */
export function InvoicesScreen() {
  const res = useQuality();
  const [id, setId] = useState<string | null>(null);
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const doc = d.docs.find(x => x.id === id);
  const download = (name: string) => {
    const blob = new Blob([`Document,Reference,Created,Status\n${doc?.id},${doc?.ref},${doc?.created},${doc?.status}\n`], {type: 'text/csv'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <GFPage cfg={QUALITY_FLOW} slug="invoices" section="Invoices & E-way Bills" sectionSub="View automatically generated invoice, delivery challan and applicable e-way bill integration status." sectionSmall>
      <GFCard title="Document register">
        <RTable head={['Document', 'Order / shipment', 'Created', 'Status', 'Action']}>
          {d.docs.map(x => (
            <tr key={x.id}>
              <RTd>{x.id}</RTd>
              <RTd>{x.ref}</RTd>
              <RTd>{x.created}</RTd>
              <RTd>
                <Tag tone={x.status === 'Generated' ? 'blue' : 'orange'}>{x.status}</Tag>
              </RTd>
              <RTd>
                <SmallBtn onClick={() => setId(x.id)}>{x.action}</SmallBtn>
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
      <GFModal
        open={!!doc}
        title={doc?.id.startsWith('EWB') ? 'E-way Bill' : 'Invoice'}
        confirmLabel={doc?.status === 'Pending' ? 'Generate on GST portal' : 'Download'}
        onClose={() => setId(null)}
        onConfirm={async () => {
          if (!doc) return;
          if (doc.status === 'Pending') {
            await qualityRepository.generateDoc(doc.id);
            toast.success('E-way bill generated', `${doc.id} · ${doc.ref}`);
            res.retry();
          } else {
            download(doc.id);
            toast.success('Download started', doc.id);
          }
          setId(null);
        }}
        rows={doc ? [['Document', doc.id], ['Order / shipment', doc.ref], ['Created', doc.created], ['Status', doc.status]] : []}
      />
    </GFPage>
  );
}

/* ---------------- 09 / 8 Licences & Prescriptions ---------------- */
export function LicencesScreen() {
  const res = useQuality();
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const p = d.prescription;
  const rows: [string, string][] = [
    ['Farm ID', p.farm],
    ['Doctor', p.doctor],
    ['Prescription reference', p.ref],
    ['Validity', p.validity],
    ['SKU', p.sku],
  ];
  return (
    <GFPage cfg={QUALITY_FLOW} slug="licences" section="Licences & Prescriptions" sectionSub="Platform-linked veterinarian prescriptions and regulatory validity for dispensed items." sectionSmall>
      <GFCard
        title="Prescription verification"
        action={
          d.rxVerified ? (
            <Tag tone="green">Verified</Tag>
          ) : (
            <button
              type="button"
              className={cn(orangeBtn, 'h-9 px-4 text-[0.8rem]')}
              onClick={async () => {
                await qualityRepository.verifyPrescription();
                toast.success('Prescription verified', `${p.ref} · ${p.doctor}`);
                res.retry();
              }}>
              <ShieldAlert size={14} /> Verify
            </button>
          )
        }>
        <dl>
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 py-2.5 text-[0.86rem]">
              <dt>{k}</dt>
              <dd className="font-bold">{v}</dd>
            </div>
          ))}
        </dl>
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 09 / 9 Registers & Audit Export ---------------- */
export function RegistersScreen() {
  const res = useQuality();
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const exportCsv = () => {
    const lines = [['Time', 'Entity', 'Operation', 'Actor', 'Result'], ...d.audit.map(a => [a.time, a.entity, a.operation, a.actor, a.result])];
    const blob = new Blob([lines.map(l => l.map(c => `"${c}"`).join(',')).join('\n')], {type: 'text/csv'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'compliance-audit-trail.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success('Audit export ready', `${d.audit.length} entries downloaded`);
  };
  return (
    <GFPage cfg={QUALITY_FLOW} slug="registers" section="Registers & Audit Export" sectionSub="Read-only track of QC, GRNs, QR generation, operator actions and exceptions." sectionSmall>
      <GFCard
        title="Compliance audit trail"
        action={
          <SmallBtn onClick={exportCsv}>
            <Download size={13} /> Export
          </SmallBtn>
        }>
        <RTable head={['Time', 'Entity', 'Operation', 'Actor', 'Result']}>
          {d.audit.map((a, i) => (
            <tr key={`${a.entity}-${i}`}>
              <RTd>{a.time}</RTd>
              <RTd className="whitespace-pre-line">{a.entity.replace(/^(CNS-2026-)/, '$1\n')}</RTd>
              <RTd>{a.operation}</RTd>
              <RTd>{a.actor}</RTd>
              <RTd>
                <Tag tone={a.result === 'Flagged' ? 'red' : 'green'}>{a.result}</Tag>
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
    </GFPage>
  );
}
