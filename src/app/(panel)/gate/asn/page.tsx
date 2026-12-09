'use client';
import {useRouter} from 'next/navigation';
import {useMemo, useState} from 'react';
import {Banner, CellPill, DetailRows, GateHeader, GateTabs, MiniPager, Panel, StatTile} from '@/components/inbound/InboundParts';
import {AsnReviewModal} from '@/components/inbound/AsnReviewModal';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {Badge, Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {AsnRow, AsnStatus} from '@/mocks/inbound.mock';
import {inboundRepository} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const PAGE = 4;
const TONE: Record<AsnStatus, 'green' | 'amber' | 'red'> = {Matched: 'green', Pending: 'amber', Unmatched: 'red', Converted: 'green'};
const LABEL: Record<AsnStatus, string> = {Matched: 'Matched', Pending: 'Pending', Unmatched: 'Unmatched', Converted: 'Verified'};
const ACTION: Record<AsnStatus, string> = {Matched: 'Review', Pending: 'Review', Unmatched: 'Match PO', Converted: 'Shipment'};
const BANNER: Record<AsnStatus, {tone: 'green' | 'amber' | 'red'; title: string; body: string}> = {
  Matched: {tone: 'green', title: 'PO match successful', body: 'Confirm quantities, vehicle and required documents before verifying the vendor ASN.'},
  Pending: {tone: 'amber', title: 'Waiting for vendor documents', body: 'The ASN is linked to a PO but the vendor has not finished uploading documents.'},
  Unmatched: {tone: 'red', title: 'No purchase order matched', body: 'Match this ASN to an open PO before it can be verified.'},
  Converted: {tone: 'green', title: 'ASN verified', body: 'Verified vendor ASN. Continue at gate entry when the vehicle arrives.'},
};
// The overview review modal has full documents for these two ASNs.
const REVIEW_ID: Record<string, string> = {'ASN-2026-081': 'ASN-26081', 'ASN-2026-082': 'ASN-26082'};

/** Figma W5.12 "ASN Submitted". */
export default function VendorAsnPage() {
  const router = useRouter();
  const res = useResource(inboundRepository.asns);
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  const [match, setMatch] = useState<AsnRow | null>(null);
  const [po, setPo] = useState('');
  const [review, setReview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<AsnRow | null>(null);
  const d = res.data;
  const rows = useMemo(() => d?.asns ?? [], [d]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const a = rows.find(r => r.id === sel) ?? rows[0];
  const count = (s: AsnStatus) => rows.filter(r => r.status === s).length;

  const act = (r: AsnRow) => {
    setSel(r.id);
    if (r.status === 'Unmatched') return (setMatch(r), setPo(d?.openPos[0] ?? ''));
    if (r.status === 'Converted') return setCreated(r);
    if (REVIEW_ID[r.id]) setReview(REVIEW_ID[r.id]!);
    else document.getElementById('asn-detail')?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };
  const run = async (fn: () => Promise<AsnRow>, ok: string) => {
    setBusy(true);
    try {
      const r = await fn();
      toast.success(ok, r.id);
      res.retry();
      return r;
    } catch (e) {
      toast.error('Action failed', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <GateHeader code="W5.12" title="ASN Submitted" subtitle="Receive advance shipping notices and match them to purchase orders and shipments." />
      <GateTabs />
      {res.status === 'error' ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d || !a ? (
        <PageSkeleton />
      ) : (
        <div className="rise space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatTile label="ASN received" value={rows.length} hint="Today" />
            <StatTile label="Matched" value={count('Matched')} hint="PO validated" tone="green" />
            <StatTile label="Unmatched" value={count('Unmatched')} hint="Review required" tone="amber" />
            <StatTile label="Verified" value={count('Converted')} hint="ASN verified" tone="green" />
          </div>

          <Panel>
            <h2 className="mb-4 text-[1.2rem] font-semibold">Incoming advance shipping notices</h2>
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[860px] border-separate border-spacing-y-2 text-left">
                <thead>
                  <tr className="text-[0.78rem] font-semibold text-ink-2 uppercase [&>th]:bg-blue-soft/80 [&>th]:px-2 [&>th]:py-3 [&>th:first-child]:rounded-l-lg [&>th:last-child]:rounded-r-lg">
                    <th>ASN ID</th>
                    <th>Vendor</th>
                    <th>Purchase order</th>
                    <th>ETA</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r, i) => (
                    <tr key={r.id} onClick={() => setSel(r.id)} aria-selected={a.id === r.id} className={cn('cursor-pointer [&>td]:border-y [&>td]:border-line [&>td]:px-2 [&>td]:py-2 [&>td:first-child]:rounded-l-lg [&>td:first-child]:border-l [&>td:last-child]:rounded-r-lg [&>td:last-child]:border-r', i % 2 ? '[&>td]:bg-surface-2/60' : '', a.id === r.id && '[&>td]:border-brand/40')}>
                      <td>
                        <CellPill>{r.id}</CellPill>
                      </td>
                      <td>
                        <CellPill>{r.vendor}</CellPill>
                      </td>
                      <td>
                        <CellPill>{r.po}</CellPill>
                      </td>
                      <td>
                        <CellPill>{r.eta}</CellPill>
                      </td>
                      <td>
                        <Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge>
                      </td>
                      <td>
                        <button onClick={e => (e.stopPropagation(), act(r))} className="inline-flex h-10 min-w-[104px] items-center justify-center rounded-[10px] bg-surface-2 px-4 text-[0.92rem] font-semibold transition hover:bg-muted">
                          {ACTION[r.status]}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[0.86rem] text-ink-2">Showing {shown.length} records</p>
              <MiniPager page={page} pages={pages} onPage={setPage} />
            </div>
          </Panel>

          <Panel>
            <div id="asn-detail" className="scroll-mt-24">
              <h2 className="text-[1.3rem] font-semibold">
                {a.id} · {a.vendor}
              </h2>
              <p className="text-[0.9rem] text-ink-2">{a.status === 'Unmatched' ? 'Advance shipping notice not yet matched to a purchase order.' : 'Advance shipping notice matched to expected purchase order.'}</p>
            </div>
            <div className="mt-4 grid gap-x-6 gap-y-2.5 md:grid-cols-2 md:pr-[4%]">
              <DetailRows
                rows={[
                  ['PO number', a.po],
                  ['Expected units', a.expectedUnits],
                  ['Declared weight', a.weight],
                ]}
              />
              <DetailRows
                rows={[
                  ['Arrival window', a.arrival],
                  ['Vehicle', a.vehicle],
                  ['Dock appointment', a.dock],
                ]}
              />
            </div>
            <div className="mt-4">
              <Banner tone={BANNER[a.status].tone} title={BANNER[a.status].title}>
                {BANNER[a.status].body}
              </Banner>
            </div>
          </Panel>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button variant="ghost" className="!text-ink" onClick={() => (a.status === 'Converted' ? toast.info('Already verified', `${a.id} is a verified ASN.`) : (setMatch(a), setPo(a.po !== '—' ? a.po : (d.openPos[0] ?? ''))))}>
              Match ASN to PO
            </Button>
            <Button
              disabled={a.status !== 'Matched'}
              loading={busy}
              onClick={async () => {
                const r = await run(() => inboundRepository.convert(a.id), 'ASN verified');
                if (r) setCreated(r);
              }}>
              Verify ASN
            </Button>
          </div>
        </div>
      )}

      <FieldModal
        open={!!match}
        title="Match ASN to purchase order"
        sub="Confirm vendor, products and expected arrival."
        primary="Verify ASN"
        busy={busy}
        disabled={!po}
        onClose={() => setMatch(null)}
        onPrimary={async () => {
          if (!match) return;
          const m = match.status === 'Matched' && match.po === po ? match : await run(() => inboundRepository.matchPo(match.id, po), `Matched to ${po}`);
          if (!m) return;
          const r = await run(() => inboundRepository.convert(m.id), 'ASN verified');
          if (!r) return;
          setMatch(null);
          setCreated(r);
        }}>
        {match ? (
          <>
            <FlowField label="ASN">{match.id}</FlowField>
            <FlowField label="Vendor">{match.vendor}</FlowField>
            <FlowField label="Linked PO" required>
              <select value={po} onChange={e => setPo(e.target.value)} aria-label="Linked PO" className={fieldCls}>
                {[...new Set([...(match.po !== '—' ? [match.po] : []), ...(d?.openPos ?? [])])].map(p => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Expected quantity">{`${match.expectedUnits} · ${match.weight}`}</FlowField>
          </>
        ) : null}
      </FieldModal>
      <FieldModal
        open={!!created}
        title="ASN verified"
        sub="Verified vendor shipment is ready for vehicle arrival processing."
        primary={created?.arrived ? 'Continue at gate entry' : 'Record arrival'}
        busy={busy}
        onClose={() => setCreated(null)}
        onPrimary={async () => {
          if (!created) return;
          if (created.arrived) return router.push('/gate/entry');
          const r = await run(() => inboundRepository.recordArrival(created.id), 'Arrival recorded');
          if (r) router.push('/gate/entry');
        }}>
        {created ? (
          <>
            <FlowField label="Shipment">{created.shipment ?? '—'}</FlowField>
            <FlowField label="Vendor">{created.vendor}</FlowField>
            <FlowField label="PO">{created.po}</FlowField>
            <FlowField label="Status">{created.arrived ? 'Arrived · Continue at gate entry' : 'Verified ASN · Awaiting gate entry'}</FlowField>
          </>
        ) : null}
      </FieldModal>
      <AsnReviewModal id={review} onClose={() => setReview(null)} />
    </div>
  );
}
