'use client';
import {ManifestBoard, orangeAction, viewDelete, type BoardConfig, type ManifestTab} from '@/components/inbound/ManifestBoard';

const STATUS: Record<ManifestTab, {label: string; cls: string}> = {
  ready: {label: 'Ready for GRN', cls: 'bg-green-soft text-[#0f6b4f] dark:text-green'},
  yet: {label: 'Yet to receive', cls: 'bg-amber-soft text-[#b45309] dark:text-amber'},
  generated: {label: 'GRN issued', cls: 'bg-sky-soft text-[#0e7490] dark:text-sky'},
  variance: {label: 'Variance', cls: 'bg-red-soft text-red'},
};

const CFG: BoardConfig = {
  title: 'GRN Queue',
  idLabel: 'Shipment ID',
  acceptedLabel: 'QC Accepted',
  initial: 'ready',
  pageSize: 4,
  tabs: [
    {id: 'ready', label: c => `Ready for GRN (${c.ready})`, rows: ['ready']},
    {id: 'yet', label: () => 'Yet to receive consignments', rows: ['yet']},
    {id: 'generated', label: c => `Generated GRN (${c.generated})`, rows: ['generated']},
    {id: 'variance', label: () => 'Variance', rows: ['variance']},
  ],
  status: r => STATUS[r.tab],
  action: (r, go, remove) =>
    r.tab === 'ready'
      ? orangeAction('Review GRN', () => go(`/inbound/grn/${encodeURIComponent(r.receivingId)}`))
      : r.tab === 'yet'
        ? orangeAction('Track', () => go('/inbound/expected'))
        : r.tab === 'variance'
          ? orangeAction('Resolve', () => go('/receiving/variances'))
          : viewDelete(r.id, () => go(`/inbound/grn/${encodeURIComponent(r.receivingId)}`), remove),
  footer: (s, total) => (
    <>
      Showing <b className="text-ink">{s}</b> out of {total}
    </>
  ),
  strip: {title: 'GRN release workflow', body: 'Review approved quantities, QC, documents and variance disposition before issuing a GRN.', steps: ['Step 1: Ready', 'Step 2: Review', 'Step 3: Issue']},
  file: 'farmx-grn-queue.csv',
};

/** Figma "GRN Queue". */
export default function GrnReadyQueuePage() {
  return <ManifestBoard cfg={CFG} />;
}
