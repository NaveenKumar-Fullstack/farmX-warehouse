'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {Banner, CellPill, GateHeader, GateSteps, GateTabs, MiniPager, Panel, SampleFooter, StatTile, inputCls} from '@/components/inbound/InboundParts';
import {ConfirmDialog} from '@/components/gate/GateDialogs';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Badge, Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import type {GateDoc} from '@/mocks/inbound.mock';
import {inboundRepository} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const PAGE = 4;
const TONE = {Verified: 'green', Pending: 'amber', Blocked: 'red'} as const;
const SHORT: Record<string, string> = {po: 'PO', challan: 'challan', ewb: 'e-way bill', invoice: 'invoice', lr: 'LR', coa: 'COA'};
const names = (l: GateDoc[], sep = ', ') => l.map(x => SHORT[x.id] ?? x.name).join(sep);

/** Figma W5.06 "Document Verification". */
export default function DocumentVerificationPage() {
  const router = useRouter();
  const res = useResource(inboundRepository.documents);
  const [docs, setDocs] = useState<GateDoc[]>([]);
  const [page, setPage] = useState(1);
  const [remarks, setRemarks] = useState('');
  const [preview, setPreview] = useState<GateDoc | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [block, setBlock] = useState(false);
  const d = res.data;
  useEffect(() => {
    if (!d) return;
    setDocs(d.docs);
    setRemarks(d.remarks);
  }, [d]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const head = <GateHeader code="W5.06" title="Document Verification" subtitle="Review statutory and transport documents before allowing warehouse entry." />;
  if (!d) return <div className="space-y-5">{head}<PageSkeleton /></div>;

  const required = docs.filter(x => x.required);
  const verified = required.filter(x => x.status === 'Verified');
  const pending = required.filter(x => x.status === 'Pending');
  const blocked = docs.filter(x => x.status === 'Blocked').length + (d.blocked ? 1 : 0);
  const pages = Math.max(1, Math.ceil(docs.length / PAGE));
  const shown = docs.slice((page - 1) * PAGE, page * PAGE);
  const e = d.entry.form;

  const verify = async (doc: GateDoc) => {
    setBusy(doc.id);
    try {
      const u = await inboundRepository.verifyDocument(doc.id);
      setDocs(list => list.map(x => (x.id === u.id ? u : x)));
      toast.success(`${u.name} verified`, u.ref);
      setPreview(null);
    } catch (err) {
      toast.error('Could not verify', (err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const decide = async (decision: 'approve' | 'block') => {
    setBusy(decision);
    try {
      await inboundRepository.decide(decision, remarks);
      if (decision === 'approve') {
        toast.success('Gate entry approved', 'Inward gate pass is ready to issue.');
        router.push('/gate/pass');
      } else {
        toast.info('Entry blocked', `${e.vehicle} is held at the gate.`);
        setBlock(false);
        res.retry();
      }
    } catch (err) {
      toast.error(decision === 'approve' ? 'Cannot approve yet' : 'Could not block', (err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      {head}
      <GateTabs />
      <GateSteps current={3} />

      <div className="rise grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile label="Required files" value={required.length} hint={names(required)} />
        <StatTile label="Verified" value={verified.length} hint={names(verified, ' and ') || 'None yet'} tone="green" />
        <StatTile label="Pending" value={pending.length} hint={pending.map(x => x.name).join(', ') || 'Nothing pending'} tone="amber" />
        <StatTile label="Blocked" value={blocked} hint={blocked ? 'Entry on hold' : 'No entry blocks'} tone={blocked ? 'red' : 'ink'} />
      </div>

      <Panel className="rise flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.4rem] font-semibold">{e.shipment}</h2>
          <p className="text-[0.95rem]">
            {e.vehicle} • {e.driver}
          </p>
          <p className="text-[0.86rem] text-ink-2">Mother WH – Eluru · {e.bay}</p>
        </div>
        <dl className="grid w-full grid-cols-[1fr_auto] gap-x-10 gap-y-1 text-[0.9rem] sm:w-[48%] sm:pr-8">
          <dt className="text-ink-2">Gross weight</dt>
          <dd className="text-right font-semibold">{fmt(d.gross)} kg</dd>
          <dt className="text-ink-2">PO reference</dt>
          <dd className="text-right font-semibold">{e.po}</dd>
          <dt className="text-ink-2">Gate entry</dt>
          <dd className="text-right font-semibold">{d.entryId}</dd>
        </dl>
      </Panel>

      <Panel className="rise">
        <h2 className="mb-4 text-[1.2rem] font-semibold">Compliance document checklist</h2>
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[720px] border-separate border-spacing-y-2 text-left">
            <thead>
              <tr className="text-[0.78rem] font-semibold text-ink-2 uppercase [&>th]:bg-blue-soft/80 [&>th]:px-2 [&>th]:py-3 [&>th:first-child]:rounded-l-lg [&>th:last-child]:rounded-r-lg">
                <th>Document</th>
                <th>Reference</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((x, i) => (
                <tr key={x.id} className={cn('[&>td]:border-y [&>td]:border-line [&>td]:px-2 [&>td]:py-2 [&>td:first-child]:rounded-l-lg [&>td:first-child]:border-l [&>td:last-child]:rounded-r-lg [&>td:last-child]:border-r', i % 2 === 1 && '[&>td]:bg-surface-2/60')}>
                  <td>
                    <CellPill>
                      {x.name}
                      {x.required ? <span className="ml-1 text-brand">*</span> : null}
                    </CellPill>
                  </td>
                  <td>
                    <CellPill className="font-mono text-[0.84rem]">{x.ref}</CellPill>
                  </td>
                  <td>
                    <Badge tone={TONE[x.status]}>{x.status}</Badge>
                  </td>
                  <td>
                    {x.status === 'Pending' ? (
                      <Button variant="soft" className="!h-10 min-w-[130px] !bg-surface-2 !text-ink" loading={busy === x.id} onClick={() => verify(x)}>
                        Verify
                      </Button>
                    ) : (
                      <button onClick={() => setPreview(x)} className="inline-flex h-10 min-w-[130px] items-center justify-center rounded-[10px] bg-surface-2 px-4 text-[0.92rem] font-semibold transition hover:bg-muted">
                        Preview
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-[0.86rem] text-ink-2">
            Showing {shown.length} of {docs.length} records · <span className="text-brand">*</span> required
          </p>
          <MiniPager page={page} pages={pages} onPage={setPage} />
        </div>
      </Panel>

      <Panel className="rise">
        <h2 className="text-[1.25rem] font-semibold">Gate clearance decision</h2>
        <p className="mt-0.5 text-[0.9rem] text-ink-2">Approve only after all applicable documents and security checks have passed.</p>
        <div className="mt-4">
          {d.blocked ? (
            <Banner tone="red" title="Entry blocked">
              {e.vehicle} is held at the gate. Approve again once the issue is resolved.
            </Banner>
          ) : pending.length ? (
            <Banner tone="amber" title={`${pending.length === 1 ? 'One document requires' : `${pending.length} documents require`} confirmation`}>
              Verify {pending.map(x => x.name.toLowerCase()).join(', ')} validity or record the applicable exemption.
            </Banner>
          ) : (
            <Banner tone="green" title="All required documents verified">
              Approve to issue the inward gate pass.
            </Banner>
          )}
        </div>
        <label htmlFor="remarks" className="mt-4 mb-1.5 block text-[0.88rem] font-semibold">
          Verification remarks
        </label>
        <input id="remarks" value={remarks} onChange={ev => setRemarks(ev.target.value)} className={inputCls} />
        <div className="mt-4 flex flex-wrap justify-end gap-3">
          <Button variant="soft" className="min-w-[160px] !bg-red-soft !text-red" onClick={() => setBlock(true)}>
            Block entry
          </Button>
          <Button className="min-w-[200px]" loading={busy === 'approve'} onClick={() => decide('approve')}>
            Review &amp; approve
          </Button>
        </div>
      </Panel>

      <div className="flex justify-end">
        <Link href="/gate/entry" className="px-4 py-2 text-[0.95rem] font-semibold hover:text-brand">
          Back to gate entry
        </Link>
      </div>
      <SampleFooter />

      <Modal open={!!preview} onClose={() => setPreview(null)} label="Document preview" className="max-w-[520px]">
        {preview ? (
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-[1.2rem] font-semibold">{preview.name}</h2>
                <p className="font-mono text-[0.86rem] text-ink-2">{preview.ref}</p>
              </div>
              <ModalClose onClick={() => setPreview(null)} />
            </div>
            <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-surface-2 p-5">
              <p className="text-[0.76rem] font-semibold tracking-wider text-ink-3 uppercase">Document summary</p>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[0.9rem]">
                <dt className="text-ink-2">Issued by</dt>
                <dd className="font-semibold">{preview.issuedBy}</dd>
                <dt className="text-ink-2">Issued on</dt>
                <dd className="font-semibold">{preview.issuedOn}</dd>
                <dt className="text-ink-2">Shipment</dt>
                <dd className="font-semibold">{e.shipment}</dd>
                <dt className="text-ink-2">Required</dt>
                <dd className="font-semibold">{preview.required ? 'Yes' : 'Conditional'}</dd>
                <dt className="text-ink-2">Status</dt>
                <dd>
                  <Badge tone={TONE[preview.status]}>{preview.status}</Badge>
                </dd>
              </dl>
            </div>
            <div className="mt-5 flex justify-end">
              <Button variant="outline" onClick={() => setPreview(null)}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
      <ConfirmDialog
        open={block}
        busy={busy === 'block'}
        title={`Block entry for ${e.vehicle}?`}
        body="The vehicle stays at the gate and receiving cannot start until entry is approved."
        confirm="Block entry"
        onCancel={() => setBlock(false)}
        onConfirm={() => decide('block')}
      />
    </div>
  );
}
