'use client';
import {useState} from 'react';
import {FileText} from 'lucide-react';
import {GFCard, GFModal, GFPage} from '@/components/flow/GuidedFlowKit';
import {Tag} from '@/components/refill/RefillKit';
import {TRANSFER_FLOW, useTransferFlow} from '@/components/transfer/TransferFlow';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import type {DocStatus, TrDocument} from '@/mocks/transfer.mock';
import {transferRepository} from '@/repositories/transfer.repository';
import {toast} from '@/store';

const TONE = {Uploaded: 'green', Missing: 'red', Requested: 'amber'} as const satisfies Record<DocStatus, string>;
const btn = 'inline-flex h-8 items-center rounded-lg border border-line bg-surface px-3 text-[0.74rem] font-semibold shadow-card transition hover:border-brand hover:text-brand disabled:opacity-60 disabled:hover:border-line disabled:hover:text-ink';

export default function TransferDocumentsPage() {
  const res = useTransferFlow();
  const [preview, setPreview] = useState<TrDocument | null>(null);
  const [busy, setBusy] = useState('');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const tr = d.overview.find(t => t.status === 'In transit') ?? d.overview[0];

  const request = async (doc: TrDocument) => {
    setBusy(doc.id);
    try {
      await transferRepository.requestDocument(doc.id);
      toast.success('Vendor upload requested', `${doc.name} · vendor notified`);
      res.retry();
    } catch (e) {
      toast.error('Could not request upload', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy('');
    }
  };

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="documents" section="Transfer Documents" sectionSub="Linked transfer challan, gate entry, applicable e-way bill and POD.">
      <GFCard title="Transfer documents">
        <ul>
          {d.documents.map(doc => (
            <li key={doc.id} className="flex flex-wrap items-center gap-3 border-b border-line px-2.5 py-3 last:border-0">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[0.82rem] font-semibold">
                  <FileText size={13} className="text-ink-3" /> {doc.name}
                </p>
                <p className="mt-0.5 text-[0.72rem] text-ink-3">{doc.note}</p>
              </div>
              <Tag tone={TONE[doc.status]}>{doc.status}</Tag>
              {doc.status === 'Uploaded' ? (
                <button type="button" onClick={() => setPreview(doc)} className={btn}>
                  Preview
                </button>
              ) : (
                <button type="button" disabled={doc.status === 'Requested' || busy === doc.id} onClick={() => request(doc)} className={btn}>
                  {doc.status === 'Requested' ? 'Upload requested' : busy === doc.id ? 'Requesting…' : 'Request vendor upload'}
                </button>
              )}
            </li>
          ))}
        </ul>
      </GFCard>
      <GFModal
        open={!!preview}
        title={preview?.name ?? 'Document'}
        onClose={() => setPreview(null)}
        onConfirm={() => {
          toast.success('Document verified', `${preview?.name} · ${tr?.id ?? ''}`);
          setPreview(null);
        }}
        confirmLabel="Mark verified"
        note="Preview of the vendor-uploaded copy. Verification is recorded against the transfer for the audit trail."
        rows={
          preview
            ? [
                ['Document', preview.name],
                ['Transfer', tr ? `${tr.id} · ${tr.from} → ${tr.to}` : '—'],
                ['Status', <Tag key="s" tone="green">{preview.status}</Tag>],
                ['Source', 'Vendor portal upload'],
              ]
            : []
        }
      />
    </GFPage>
  );
}
