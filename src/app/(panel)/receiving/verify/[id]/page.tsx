'use client';
import Link from 'next/link';
import {useParams, useRouter} from 'next/navigation';
import {useState} from 'react';
import {ArrowLeft, Check} from 'lucide-react';
import {Panel} from '@/components/inbound/InboundParts';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {fmt, useResource} from '@/lib/hooks';
import {downloadBlob, makePdf} from '@/lib/pdf';
import {inboundRepository, type Grn} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const th = 'px-2 py-2.5 text-left text-[0.86rem] font-semibold sm:px-3';
const td = 'px-2 py-2.5 text-[0.88rem] sm:px-3';
const pill = 'inline-flex h-10 items-center rounded-full bg-surface px-5 text-[0.9rem] font-semibold shadow-[0_6px_16px_-8px_rgba(16,24,40,.35)] transition hover:text-brand';
const plural = (n: number, u: string) => `${fmt(n)} ${n === 1 ? u.replace(/s$/, '') : u}`;

function GrnModal({grn, onClose}: {grn: Grn | null; onClose: () => void}) {
  const router = useRouter();
  if (!grn) return null;
  const rows: [string, string, boolean?][] = [
    ['Expected', plural(grn.expected, grn.unit)],
    ['Physically received', plural(grn.received, grn.unit)],
    [`Shortage · ${grn.variance}`, plural(grn.short, grn.unit)],
    [`Rejected · ${grn.quarantine}`, plural(grn.rejected, grn.unit)],
    ['Accepted on GRN', plural(grn.accepted, grn.unit), true],
  ];
  const download = () => {
    downloadBlob(
      makePdf([
        {text: 'Goods Received Note', size: 18, bold: true},
        {text: `${grn.id}  -  ${grn.at}`, size: 9, color: [0.06, 0.48, 0.33]},
        {text: `${grn.shipment}  -  ${grn.po}  -  ${grn.vendor}  -  ${grn.cn}`, size: 9, color: [0.42, 0.45, 0.5]},
        {rule: true},
        ...rows.map(([k, v, b]) => ({text: k, right: v, bold: b})),
        {rule: true},
        {text: `QC approved - ${grn.qc}`},
        {text: `Quantity variance approved - ${grn.approvedBy}`},
      ]),
      `${grn.id}.pdf`,
    );
    toast.success('GRN downloaded', `${grn.id}.pdf`);
  };
  return (
    <Modal open onClose={onClose} label="Goods Received Note generated" className="max-w-[576px]">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <h2 className="min-w-0 flex-1 text-[1.4rem] font-semibold tracking-tight">Goods Received Note generated</h2>
          <ModalClose onClick={onClose} className="-mt-1 -mr-2" />
        </div>
        <p className="mt-2 text-[0.92rem] font-semibold text-green">
          {grn.id} · {grn.at}
        </p>
        <p className="mt-2 text-[0.9rem] text-ink-2">
          {grn.shipment} · {grn.po} · {grn.vendor}
        </p>
        <div className="mt-4 rounded-2xl bg-surface-2 p-4">
          <p className="text-[0.86rem] text-ink-2">Consignment</p>
          <p className="mt-1 text-[1.3rem] font-medium tracking-tight">{grn.cn}</p>
        </div>
        <dl className="mt-3 space-y-2 text-[0.9rem]">
          {rows.map(([k, v, b]) => (
            <div key={k} className="flex justify-between gap-3">
              <dt className={b ? 'font-semibold' : 'text-ink-2'}>{k}</dt>
              <dd className={b ? 'font-semibold text-green' : 'font-semibold'}>{v}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-4 space-y-1.5 rounded-2xl bg-surface-2 p-3.5 text-[0.86rem] font-semibold text-green">
          <li>✓ QC approved · {grn.qc}</li>
          <li>✓ Required documents verified · 5/5, including 3PL LR</li>
          <li>✓ Quantity variance approved · {grn.approvedBy}</li>
        </ul>
        <p className="mt-3 text-[0.86rem] text-ink-2">
          Physical stock: {fmt(grn.received)} {grn.unit} in custody. Accounting stock: +{fmt(grn.accepted)} accepted {grn.unit} posted against this GRN. The {grn.rejected} rejected {grn.unit} remain quarantined.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <button onClick={onClose} className={pill + ' justify-center'}>
            Review receiving
          </button>
          <button onClick={download} className={pill + ' justify-center'}>
            Download GRN
          </button>
          <Button className="!rounded-full !bg-[#d4380d] !bg-none" onClick={() => router.push('/qr-label')}>
            QR labels
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Figma "Receiving verification" → Generate GRN. */
export default function ReceivingVerificationPage() {
  const {id} = useParams<{id: string}>();
  const res = useResource(() => inboundRepository.verification(id), [id]);
  const [grn, setGrn] = useState<Grn | null>(null);
  const [qc, setQc] = useState(false);
  const [busy, setBusy] = useState(false);
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const v = res.data;
  if (!v) return <PageSkeleton />;
  const u = v.unit;
  const sum = (k: 'expected' | 'received' | 'rejected') => v.items.reduce((t, i) => t + i[k], 0);
  const exp = sum('expected');
  const rec = sum('received');
  const rej = sum('rejected');
  const done = !!(grn ?? v.grn);

  const generate = async () => {
    setBusy(true);
    try {
      setGrn(await inboundRepository.generateGrn(v.id));
      res.retry();
    } catch (e) {
      toast.error('Could not generate GRN', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rise space-y-4">
      <Link href="/receiving" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-2 uppercase hover:text-brand">
        <ArrowLeft size={13} /> Back to receiving
      </Link>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.5rem,2.6vw,1.85rem)] font-semibold tracking-tight">Receiving verification</h1>
          <p className="text-[0.95rem] text-ink-2">
            {v.id} · {v.vendor} · {v.po} · {v.cn}
          </p>
        </div>
        <span className="pt-1 text-[0.95rem] font-semibold text-green">{done ? 'GRN generated' : 'Ready for GRN'}</span>
      </div>

      <Panel>
        <h2 className="text-[1.2rem] font-semibold">Quantity reconciliation</h2>
        <p className="mt-2 text-[0.95rem] font-semibold">
          Ordered {fmt(exp)} {u} · Physically received {fmt(rec)} · Short {exp - rec} · Damaged / rejected {rej} · Accepted {fmt(rec - rej)}
        </p>
        <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[680px]">
            <thead className="bg-surface-2">
              <tr>
                {['SKU / Product', 'Expected', 'Received', 'Rejected', 'Accepted', 'Ownership'].map(h => (
                  <th key={h} className={th}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {v.items.map(i => (
                <tr key={i.sku}>
                  <td className={td}>
                    {i.sku} · {i.name}
                  </td>
                  <td className={td}>{plural(i.expected, u)}</td>
                  <td className={td}>{plural(i.received, u)}</td>
                  <td className={td}>{plural(i.rejected, u)}</td>
                  <td className={td}>{plural(i.received - i.rejected, u)}</td>
                  <td className={td}>{i.ownership}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[0.86rem] text-ink-2">
          Physical custody: {fmt(rec)} {u} = {fmt(rec - rej)} accepted + {rej} quarantined. Accounting stock is posted only when the GRN is generated.
        </p>
      </Panel>

      <Panel>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-[1.2rem] font-semibold">Quality checks</h2>
          <span className="text-[0.86rem] font-semibold text-green">
            {v.qc.status} · {v.qc.id} · {v.qc.by}, {v.qc.at}
          </span>
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.86rem] text-green">
          {v.qc.checks.map(c => (
            <li key={c} className="flex items-center gap-1">
              <Check size={13} /> {c}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[0.9rem]">
          {rej} damaged {u} isolated in {v.qc.quarantine} · Variance {v.qc.variance} approved by warehouse manager.
        </p>
        <button onClick={() => setQc(true)} className={pill + ' mt-4'}>
          Review QC
        </button>
      </Panel>

      <Panel>
        <h2 className="text-[1.2rem] font-semibold">
          Document clearance · {v.documents.length} of {v.documents.length} verified
        </h2>
        <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[620px]">
            <thead className="bg-surface-2">
              <tr>
                {['Document', 'Reference', 'Checked by', 'Status'].map(h => (
                  <th key={h} className={th}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {v.documents.map(x => (
                <tr key={x.name}>
                  <td className={td}>{x.name}</td>
                  <td className={td}>{x.ref}</td>
                  <td className={td}>{x.checkedBy}</td>
                  <td className={td + ' text-green'}>Verified</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link href="/gate/documents" className={pill + ' mt-4'}>
          View documents
        </Link>
      </Panel>

      <Panel className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.15rem] font-semibold text-green">All prerequisites complete</h2>
          <p className="mt-1 text-[0.9rem]">QC approved · Required documents verified · Variances approved · GRN permission granted</p>
          <p className="mt-3 text-[0.86rem] text-ink-2">
            GRN will post {fmt(rec - rej)} accepted {u}. Rejected stock remains quarantined and cannot be allocated by FEFO.
          </p>
        </div>
        <Button className="!rounded-full !bg-[#d4380d] !bg-none px-6" loading={busy} onClick={() => (done && !grn ? setGrn(v.grn) : generate())}>
          {done ? 'View GRN' : 'Generate GRN'}
        </Button>
      </Panel>

      <GrnModal grn={grn} onClose={() => setGrn(null)} />
      <Modal open={qc} onClose={() => setQc(false)} label="QC review" className="max-w-[520px]">
        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-[1.2rem] font-semibold">QC review · {v.qc.id}</h2>
              <p className="text-[0.86rem] text-ink-2">
                {v.qc.by} · {v.qc.at} · {v.qc.status}
              </p>
            </div>
            <ModalClose onClick={() => setQc(false)} />
          </div>
          <ul className="mt-4 space-y-2">
            {v.qc.notes.map(n => (
              <li key={n.sku} className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-[0.88rem]">
                <b>{n.sku}</b> · {n.note}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex justify-end">
            <Button variant="outline" onClick={() => setQc(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
