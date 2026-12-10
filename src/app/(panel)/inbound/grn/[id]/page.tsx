'use client';
import Link from 'next/link';
import {useParams, useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {Check, Download, Printer, SendHorizontal} from 'lucide-react';
import {FormModal} from '@/components/inbound/GateKit';
import {Box, BoxTabs, Chip, GridTable, PageCard, StagePills, Thumb, dangerBtn, grnCrumbs, primaryBtn} from '@/components/inbound/RecvKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {downloadBlob, makePdf} from '@/lib/pdf';
import {grnflowRepository} from '@/repositories/grnflow.repository';
import {toast} from '@/store';

type State = 'pending' | 'approved' | 'rejected';
type Tab = 'details' | 'queue' | 'cons' | 'var' | 'hist';
const smallBtn = 'inline-flex h-9 items-center gap-1.5 rounded-sm border border-line bg-surface px-3.5 text-[0.84rem] font-semibold hover:border-line-strong hover:text-brand';

/** Figma "GRN & Consignments — GRN Detail". */
export default function GrnDetailPage() {
  const router = useRouter();
  const {id} = useParams<{id: string}>();
  const res = useResource(() => grnflowRepository.grn(decodeURIComponent(id)), [id]);
  const [state, setState] = useState<State>('pending');
  const [comments, setComments] = useState<{by: string; at: string; text: string}[]>([]);
  const [draft, setDraft] = useState('');
  const [reject, setReject] = useState(false);
  const [tab, setTab] = useState<Tab>('details');
  const d = res.data;
  useEffect(() => {
    if (d) setComments(d.comments);
  }, [d]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const ordered = d.items.reduce((t, i) => t + i.ordered, 0);
  const received = d.items.reduce((t, i) => t + i.received, 0);
  const diff = received - ordered;
  const pct = ((Math.abs(diff) / ordered) * 100).toFixed(2);
  const now = () => new Date().toLocaleString('en-GB', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true}).replace(',', ',');
  const status = state === 'approved' ? <Chip tone="green">Approved</Chip> : state === 'rejected' ? <Chip tone="red">Rejected</Chip> : <Chip tone="amber">Pending Approval</Chip>;
  const tabs: {id: Tab; label: string}[] = [
    {id: 'queue', label: 'GRN Queue (12)'},
    {id: 'details', label: 'GRN Details'},
    {id: 'cons', label: 'Consignments (4)'},
    {id: 'var', label: 'Vendor Variance (2)'},
    {id: 'hist', label: 'GRN History'},
  ];
  const go: Partial<Record<Tab, string>> = {queue: '/inbound/grn', cons: '/inbound/consignments', var: '/receiving/scorecard'};

  const download = () => {
    downloadBlob(
      makePdf([
        {text: 'Goods Received Note', size: 18, bold: true},
        {text: `${d.id}  -  ${d.date}  -  ${state === 'approved' ? 'Approved' : 'Pending approval'}`, size: 9, color: [0.06, 0.48, 0.33]},
        {text: `${d.supplier}  -  ${d.asn}  -  ${d.po}  -  ${d.cn}`, size: 9, color: [0.42, 0.45, 0.5]},
        {rule: true},
        ...d.items.map(i => ({text: `${i.sku}  ${i.name}`, right: `${i.received} / ${i.ordered} Units`})),
        {rule: true},
        {text: `Variance ${diff} Units (${pct}%)`, bold: true},
        {text: d.remarks},
      ]),
      `${d.id}.pdf`,
    );
    toast.success('GRN downloaded', `${d.id}.pdf`);
  };

  return (
    <div className="rise space-y-4">
      <PageCard crumbs={grnCrumbs('GRN Detail').map((c, i) => (i === 1 ? {...c, href: '/inbound/grn'} : c))} title="GRN & Consignments" subtitle="Generate and approve Goods Received Note (GRN) for verified and QC-passed stock." right={<StagePills labels={['ASN', 'Gate', 'Receiving & QC', '4 · GRN', '5 · QR', '6 · Put-away']} current={3} className="max-w-[400px]" />}>
        <div className="mt-4 border-t border-line pt-4">
          <BoxTabs outline tabs={tabs} value={tab} onChange={t => (go[t] ? router.push(go[t]!) : setTab(t))} />
        </div>
      </PageCard>

      <div className="grid items-start gap-4 xl:grid-cols-[1.75fr_1fr]">
        <div className="min-w-0 space-y-4">
          {tab === 'hist' ? (
            <Box title="GRN History">
              <GridTable head={['GRN No.', 'Vendor', 'Date', 'Status']} min={480}>
                {d.history.map(h => (
                  <tr key={h.id}>
                    <td className="px-3 py-3 font-semibold">{h.id}</td>
                    <td className="px-3 py-3">{h.vendor}</td>
                    <td className="px-3 py-3">{h.at}</td>
                    <td className="px-3 py-3">
                      <Chip tone={h.status === 'Generated' ? 'green' : 'red'}>{h.status}</Chip>
                    </td>
                  </tr>
                ))}
              </GridTable>
            </Box>
          ) : (
            <>
              <Box>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-[1.5rem] font-bold tracking-tight">{d.id}</h2>
                  {status}
                  <span className="flex-1" />
                  <button onClick={() => window.print()} className={smallBtn}>
                    <Printer size={14} /> Print GRN
                  </button>
                  <button onClick={download} className={smallBtn}>
                    <Download size={14} /> Download
                  </button>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-line p-3 text-[0.84rem] sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    ['Supplier', d.supplier],
                    ['ASN No.', d.asn],
                    ['PO No.', d.po],
                    ['Consignment No.', d.cn],
                    ['Gate Entry', d.gate],
                    ['Receiving', d.receiving],
                  ].map(([k, v]) => (
                    <div key={k} className="min-w-0">
                      <dt className="text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{k}</dt>
                      <dd className="break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    ['Receipt Date', d.date],
                    ['Vehicle No.', d.vehicle],
                    ['Total Items', String(d.items.length)],
                    ['Total Ordered', `${ordered.toLocaleString('en-IN')} Units`],
                    ['Total Received', `${received.toLocaleString('en-IN')} Units`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-line px-3 py-2">
                      <p className="text-[0.72rem] font-semibold tracking-[0.04em] text-ink-2">{k}</p>
                      <p className="text-[0.8rem] font-bold tracking-[0.02em]">{v}</p>
                    </div>
                  ))}
                  <div className={cn('rounded-lg border px-3 py-2', diff !== 0 ? 'border-[#fbd0cc] bg-[#fff4f3] text-[#9f1d14] dark:border-line dark:bg-red-soft/30 dark:text-red' : 'border-line')}>
                    <p className="text-[0.72rem] font-semibold tracking-[0.04em]">Variance</p>
                    <p className="text-[0.8rem] font-bold tracking-[0.02em]">
                      {diff} Units ({pct}%)
                    </p>
                  </div>
                </div>
              </Box>
              <Box title="Received Items">
                <GridTable head={['#', 'Product / SKU', 'Ordered Qty', 'Received Qty', 'Variance', 'QC Result']} min={540}>
                  {d.items.map((i, k) => {
                    const v = i.received - i.ordered;
                    return (
                      <tr key={i.sku} className={cn(v !== 0 && 'bg-[#fffaf6] dark:bg-orange-soft/15')}>
                        <td className="px-3 py-2.5">{k + 1}</td>
                        <td className="px-3 py-2.5">
                          <span className="flex items-center gap-3">
                            <Thumb className="hidden size-9 2xl:grid" />
                            <span>
                              <span className="block">{i.name}</span>
                              <span className="text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{i.sku}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{i.ordered} Units</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{i.received} Units</td>
                        <td className={cn('px-3 py-2.5 whitespace-nowrap', v !== 0 && 'font-medium text-[#b42318]')}>{v ? `${v} Units (${((Math.abs(v) / i.ordered) * 100).toFixed(2)}%)` : '—'}</td>
                        <td className="px-3 py-2.5">
                          <Chip tone="green" check>
                            Passed
                          </Chip>
                        </td>
                      </tr>
                    );
                  })}
                </GridTable>
                <p className="mt-3 rounded-xl border border-[#fde3c4] bg-[#fffaf3] px-4 py-2.5 text-[0.86rem] dark:border-line dark:bg-amber-soft/30">
                  <b>GRN Remarks:</b> {d.remarks}
                </p>
              </Box>
            </>
          )}
        </div>

        <aside className="space-y-4">
          <Box title="QC Summary" right={<Chip tone="green" check>QC Passed</Chip>}>
            <dl className="space-y-1.5 text-[0.86rem]">
              <div className="flex justify-between">
                <dt className="text-ink-2">Inspected By</dt>
                <dd>{d.inspector}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-2">Inspection Date</dt>
                <dd>{d.inspected}</dd>
              </div>
            </dl>
            <p className="mt-2 text-[0.84rem] text-ink-2">All items passed with minor quantity variance.</p>
          </Box>
          <Box title="Approval Workflow">
            <ol className="space-y-2.5">
              <li className="rounded-xl border border-green/20 bg-[#f4fbf7] p-3 dark:bg-green-soft/30">
                <b className="text-[0.88rem]">Receiving &amp; QC Completed</b>
                <p className="text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">
                  {d.inspected} by {d.inspector}
                </p>
              </li>
              <li className={cn('rounded-xl border p-3', state === 'pending' ? 'border-[#fde3c4] bg-[#fffaf3] dark:border-line dark:bg-amber-soft/30' : state === 'approved' ? 'border-green/20 bg-[#f4fbf7] dark:bg-green-soft/30' : 'border-[#fbd0cc] bg-[#fff4f3] dark:border-line dark:bg-red-soft/30')}>
                <b className={cn('text-[0.88rem]', state === 'pending' ? 'text-[#b45309] dark:text-amber' : state === 'rejected' && 'text-[#b42318]')}>GRN Approval ({state === 'pending' ? 'Pending' : state === 'approved' ? 'Approved' : 'Rejected'})</b>
                <p className="text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{state === 'pending' ? 'Awaiting approval by Warehouse Manager' : `${state === 'approved' ? 'Approved' : 'Rejected'} by Aisha Sheikh`}</p>
              </li>
              <li className={cn('rounded-xl border p-3 text-[0.88rem]', state === 'approved' ? 'border-green/20 bg-[#f4fbf7] font-semibold dark:bg-green-soft/30' : 'border-line text-ink-2')}>
                GRN Generated
                {state === 'approved' ? (
                  <Link href="/qr-label" className="mt-1 block text-[0.8rem] text-[#c2410c] dark:text-orange">
                    Next: generate QR labels →
                  </Link>
                ) : null}
              </li>
            </ol>
          </Box>
          <Box title={`Comments (${comments.length})`}>
            <ul className="space-y-2">
              {comments.map(c => (
                <li key={c.at + c.text} className="rounded-xl border border-line p-3">
                  <p className="flex justify-between gap-2 text-[0.76rem] font-semibold tracking-[0.04em]">
                    <span>{c.by}</span>
                    <span className="text-ink-2">{c.at}</span>
                  </p>
                  <p className="mt-1 text-[0.8rem] font-semibold tracking-[0.02em]">{c.text}</p>
                </li>
              ))}
            </ul>
            <form
              className="mt-3 flex"
              onSubmit={e => {
                e.preventDefault();
                if (!draft.trim()) return;
                setComments(p => [...p, {by: 'Aisha Sheikh', at: now(), text: draft.trim()}]);
                setDraft('');
              }}>
              <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Add a comment..." aria-label="Add a comment" className="h-9 min-w-0 flex-1 rounded-l-sm border border-line px-3 text-[0.84rem] outline-none focus:border-brand" />
              <button type="submit" disabled={!draft.trim()} aria-label="Post comment" className="grid h-9 w-10 place-items-center rounded-r-sm bg-[#ea580c] text-white disabled:opacity-50">
                <SendHorizontal size={15} />
              </button>
            </form>
          </Box>
          {state === 'pending' ? (
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setReject(true)} className={dangerBtn}>
                <span className="h-3.5 w-1 rounded-sm bg-[#b42318]" /> Reject GRN
              </button>
              <button
                onClick={() => {
                  setState('approved');
                  setComments(p => [...p, {by: 'Aisha Sheikh', at: now(), text: `${d.id} approved and generated.`}]);
                  toast.success('GRN approved', `${d.id} generated · stock posted`);
                }}
                className={cn(primaryBtn, '!rounded-sm px-3')}>
                <Check size={15} /> Approve &amp; Generate
              </button>
            </div>
          ) : (
            <button onClick={() => setState('pending')} className="w-full text-center text-[0.84rem] font-semibold text-ink-2 hover:text-brand">
              Undo decision
            </button>
          )}
        </aside>
      </div>

      <FormModal
        open={reject}
        onClose={() => setReject(false)}
        title="Reject GRN"
        desc={`${d.id} goes back to receiving; no stock is posted.`}
        primary="Reject GRN"
        fields={[
          {label: 'Reason', value: 'Quantity variance not approved', edit: ['Quantity variance not approved', 'Documents incomplete', 'QC result disputed', 'Wrong PO linked']},
          {label: 'Comment', value: '', edit: true, required: true},
        ]}
        onPrimary={v => {
          setState('rejected');
          setComments(p => [...p, {by: 'Aisha Sheikh', at: now(), text: `Rejected: ${v[0]}. ${v[1]}`}]);
          setReject(false);
          toast.success('GRN rejected', v[0]);
        }}
      />
    </div>
  );
}
