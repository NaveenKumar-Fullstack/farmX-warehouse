'use client';
import {ManifestBoard, viewDelete, type BoardConfig} from '@/components/inbound/ManifestBoard';
import type {ManifestTab} from '@/mocks/grnflow.mock';

const STATUS: Record<ManifestTab, {label: string; cls: string}> = {
  ready: {label: 'Ready for GRN', cls: 'bg-green-soft text-[#0f6b4f] dark:text-green'},
  yet: {label: 'Open', cls: 'bg-amber-soft text-[#b45309] dark:text-amber'},
  generated: {label: 'GRN issued', cls: 'bg-sky-soft text-[#0e7490] dark:text-sky'},
  variance: {label: 'Discrepancy', cls: 'bg-red-soft text-red'},
};

const CFG: BoardConfig = {
  title: 'Consignment Ledger',
  idLabel: 'Consignment ID',
  acceptedLabel: 'GRN Accepted',
  initial: 'issued',
  pageSize: 4,
  tabs: [
    {id: 'open', label: () => 'Open consignments', rows: ['ready', 'yet']},
    {id: 'issued', label: c => `GRN issued (${c.generated})`, rows: ['generated']},
    {id: 'disc', label: c => `Discrepancies (${c.variance})`, rows: ['variance']},
  ],
  status: r => STATUS[r.tab],
  action: (r, go, remove) => viewDelete(r.id, () => go('/inbound/consignments/CSN-2025-00487'), remove),
  footer: (s, total) => (
    <>
      Showing <b className="text-ink">{s}</b> of {total} queued inbound manifests <span className="mx-1">•</span> <span className="font-medium text-[#c2410c] dark:text-orange">Receiving scale synchronized at 10:30 AM</span>
    </>
  ),
  strip: {title: 'Consignment traceability', body: 'Track physical receipt, accepted quantity, ownership and GRN references.', steps: ['Step 1: ASN', 'Step 2: Receipt', 'Step 3: GRN']},
  file: 'farmx-consignment-ledger.csv',
};

/** Figma "Consignment Ledger". */
export default function ConsignmentLedgerPage() {
  return <ManifestBoard cfg={CFG} />;
}
