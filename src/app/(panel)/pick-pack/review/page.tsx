'use client';
import {useState, type ReactNode} from 'react';
import Image from 'next/image';
import {useRouter} from 'next/navigation';
import {AlertTriangle, ArrowLeftRight, ArrowRight, CalendarDays, CircleCheck, Clock, Package, ShoppingBag} from 'lucide-react';
import {PCard, PCheck, PickHeader, PickTabs, PP, PTag, Thumb, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {pickVerifyRepository as repo, type ReviewPayload} from '@/repositories/pickpack-verify.repository';
import type {ReviewLine} from '@/mocks/pickpack-verify.mock';

export default function PickingReviewPage() {
  const res = useResource(repo.review);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Picking Review" title="Picking Review" subtitle="Review the picked items, quantities and exceptions before sending to packing." noToday />
      <PickTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !res.data ? <PageSkeleton /> : <Review data={res.data} />}
    </div>
  );
}

type Filter = 'all' | 'exact' | 'shortfall' | 'substituted';
const MAX_NOTES = 500;

function Review({data}: {data: ReviewPayload}) {
  const router = useRouter();
  const [notes, setNotes] = useState(data.draft.notes);
  const [checks, setChecks] = useState<boolean[]>(data.checklist.map((_, i) => data.draft.checklist[i] ?? false));
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState<'draft' | 'send' | null>(null);

  const {order, picker, pallet, lines} = data;
  const requested = lines.reduce((s, l) => s + l.requested, 0);
  const picked = lines.reduce((s, l) => s + l.picked, 0);
  const shortLines = lines.filter(l => l.picked < l.requested);
  const shortfall = shortLines.reduce((s, l) => s + (l.requested - l.picked), 0);
  const subs = lines.filter(l => l.status === 'substituted').length;
  const exact = lines.filter(l => l.picked === l.requested).length;
  const accuracy = requested ? ((picked / requested) * 100).toFixed(1) : '0.0';
  const done = checks.filter(Boolean).length;

  const shown = lines.filter(l => (filter === 'all' ? true : filter === 'exact' ? l.picked === l.requested : l.status === filter));

  const saveDraft = async () => {
    setBusy('draft');
    try {
      await repo.saveReviewDraft({notes, checklist: checks});
      toast.success('Draft saved', `Review for ${order.id} saved.`);
    } catch (e) {
      toast.error('Could not save draft', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const send = async () => {
    if (done < checks.length) {
      toast.error('Checklist incomplete', `Complete all ${checks.length} checklist items before sending to packing.`);
      return;
    }
    setBusy('send');
    try {
      await repo.sendToPacking({notes, checklist: checks});
      toast.success('Sent to packing', `${order.id} moved to the packing queue.`);
      router.push(PP.packing);
    } catch (e) {
      toast.error('Could not send to packing', (e as Error).message);
      setBusy(null);
    }
  };

  return (
    <>
      {/* ---------- Order + picker ---------- */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
            <span className="grid size-9 place-items-center rounded-xl bg-orange-soft text-brand">
              <Package size={17} />
            </span>
            <h2 className="flex-1 text-[1.15rem] font-bold tracking-tight">Order {order.id}</h2>
            <PTag tone="green">{order.status}</PTag>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
            <Field k="Customer" v={order.customer} />
            <Field k="Order Type" v={order.type} />
            <Field k="Priority" v={<PTag tone="orange">{order.priority}</PTag>} />
            <Field k="Route / Wave" v={order.route} />
            <Field k="Total Lines" v={order.lines} />
            <Field k="Created" v={order.created} />
          </dl>
        </section>

        <section className="flex min-w-0 flex-wrap items-center gap-5 rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#2f3a4f,#5b6b86)] text-[0.95rem] font-bold text-white" aria-hidden>
              {picker.name
                .split(' ')
                .map(p => p[0])
                .join('')}
            </span>
            <div className="min-w-0">
              <p className="text-[0.74rem] text-ink-3">Picker</p>
              <p className="text-[0.98rem] font-bold">{picker.name}</p>
              <p className="text-[0.76rem] text-ink-2">ID: {picker.id}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[0.76rem] font-medium text-[#16a36a]">
                <span className="size-1.5 rounded-full bg-[#16a36a]" /> Active
              </p>
            </div>
          </div>
          <div className="space-y-3 border-line sm:border-l sm:pl-5">
            <Meta icon={<CalendarDays size={15} />} k="Picked At" v={picker.pickedAt} />
            <Meta icon={<Clock size={15} />} k="Pick Duration" v={picker.duration} />
          </div>
        </section>
      </div>

      {/* ---------- Body ---------- */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-5">
          <section className="min-w-0 overflow-hidden rounded-[20px] border border-line bg-surface shadow-card">
            <div className="p-5 pb-4">
              <h2 className="text-[1.02rem] font-bold tracking-tight">Picked Items Review</h2>
              <p className="mt-0.5 text-[0.84rem] text-ink-2">Verify requested vs picked quantities, shortfalls and substitutions.</p>
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter lines">
                <Chip on={filter === 'all'} onClick={() => setFilter('all')} tone="grey">
                  {lines.length} Lines
                </Chip>
                <Chip on={filter === 'exact'} onClick={() => setFilter('exact')} tone="green">
                  {exact} Exact
                </Chip>
                <Chip on={filter === 'shortfall'} onClick={() => setFilter('shortfall')} tone="orange">
                  {shortLines.length} Shortfall
                </Chip>
                <Chip on={filter === 'substituted'} onClick={() => setFilter('substituted')} tone="blue">
                  {subs} Substitution
                </Chip>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[0.84rem]">
                <thead className="bg-muted/60 text-[0.78rem] text-ink-2">
                  <tr>
                    <th className="py-3 pr-2 pl-5 font-semibold">#</th>
                    <th className="px-2 py-3 font-semibold">Product (SKU)</th>
                    <th className="px-2 py-3 font-semibold">Requested</th>
                    <th className="px-2 py-3 font-semibold">Picked</th>
                    <th className="px-2 py-3 font-semibold">Variance</th>
                    <th className="py-3 pr-5 pl-2 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(l => (
                    <Row key={l.sku} l={l} n={lines.indexOf(l) + 1} />
                  ))}
                  {!shown.length ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-ink-3">
                        No lines in this filter.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Kpi label="Requested Qty" value={requested} note={`(${lines.length} lines)`} icon={<Package size={15} />} />
            <Kpi label="Picked Qty" value={picked} icon={<ShoppingBag size={15} />} />
            <Kpi label="Shortfall" value={shortfall} note={`(${shortLines.length} line${shortLines.length === 1 ? '' : 's'})`} icon={<AlertTriangle size={15} />} valueClass="text-brand" />
            <Kpi label="Substitutions" value={subs} note="(Approved)" icon={<ArrowLeftRight size={15} />} tone="blue" />
            <Kpi label="Pick Accuracy" value={`${accuracy}%`} icon={<CircleCheck size={15} />} tone="green" valueClass="text-[#16a36a]" />
          </div>
        </div>

        <div className="min-w-0 space-y-5">
          <PCard
            title="Scanned Pallet / Cart Details"
            action={
              <PTag tone="green" check>
                Verified
              </PTag>
            }>
            <div className="flex gap-3">
              <div className="relative h-[80px] w-[96px] shrink-0 overflow-hidden rounded-xl bg-muted">
                <Image src={pallet.photo} alt="Scanned pallet" fill sizes="96px" className="object-cover" />
              </div>
              <dl className="min-w-0 flex-1 space-y-1.5 text-[0.8rem]">
                {[
                  ['Pallet ID', pallet.id],
                  ['Pallet Type', pallet.type],
                  ['Storage Bin', pallet.bin],
                  ['Scan Time', pallet.scanTime],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2">
                    <dt className="text-ink-3">{k}</dt>
                    <dd className="text-right font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </PCard>

          <PCard title="Exception Resolution Summary" action={<PTag tone="orange">{data.exceptions.length} Exceptions</PTag>}>
            <div className="space-y-3">
              {data.exceptions.map(x => {
                const sub = x.title.startsWith('Substitution');
                return (
                  <div key={x.title} className="flex items-start gap-3 rounded-2xl border border-line bg-muted/40 p-3">
                    <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', sub ? 'bg-blue-soft text-[#2f5bd3]' : 'bg-orange-soft text-brand')}>{sub ? <ArrowLeftRight size={14} /> : <AlertTriangle size={14} />}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.82rem] font-bold">{x.title}</p>
                      <p className="mt-0.5 text-[0.74rem] text-ink-2">{x.note}</p>
                    </div>
                    <PTag tone="green" check>
                      {x.status}
                    </PTag>
                  </div>
                );
              })}
            </div>
          </PCard>

          <PCard
            title="Completion Checklist"
            action={
              <PTag tone={done === checks.length ? 'green' : 'orange'}>
                {done} / {checks.length}
              </PTag>
            }>
            <div className="space-y-3">
              {data.checklist.map((c, i) => (
                <PCheck key={c} checked={checks[i]} onChange={v => setChecks(list => list.map((x, j) => (j === i ? v : x)))} className="text-[0.84rem] text-ink-2">
                  {c}
                </PCheck>
              ))}
            </div>
          </PCard>

          <PCard title="Notes" note="(Optional)">
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value.slice(0, MAX_NOTES))}
              maxLength={MAX_NOTES}
              rows={3}
              aria-label="Picking notes"
              placeholder="Add picking notes, remarks or special instructions for packing..."
              className="w-full resize-none rounded-xl border border-line bg-surface px-3 py-2.5 text-[0.84rem] outline-none placeholder:text-ink-3 focus:border-brand"
            />
            <p className={cn('mt-1 text-right text-[0.74rem]', notes.length >= MAX_NOTES ? 'text-red' : 'text-ink-3')}>
              {notes.length} / {MAX_NOTES}
            </p>
          </PCard>
        </div>
      </div>

      {/* ---------- Actions ---------- */}
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button type="button" onClick={() => router.push(PP.exceptions)} className={pbtn('outline-orange')}>
          <AlertTriangle size={15} /> Raise Exception
        </button>
        <span className="flex-1" />
        <button type="button" onClick={saveDraft} disabled={busy !== null} className={pbtn('white')}>
          {busy === 'draft' ? 'Saving…' : 'Save Draft'}
        </button>
        <button type="button" onClick={send} disabled={busy !== null} className={pbtn('orange')}>
          {busy === 'send' ? 'Sending…' : 'Send to Packing'} <ArrowRight size={15} />
        </button>
      </div>
    </>
  );
}

function Row({l, n}: {l: ReviewLine; n: number}) {
  const variance = l.picked - l.requested;
  return (
    <tr className="border-t border-line">
      <td className="py-3.5 pr-2 pl-5 text-ink-2">{n}</td>
      <td className="px-2 py-3.5">
        <div className="flex items-center gap-3">
          <Thumb emoji={l.emoji} />
          <div className="min-w-0">
            <p className="font-bold">{l.name}</p>
            <p className="text-[0.76rem] text-ink-2">
              SKU: {l.sku} <span className="mx-1 text-ink-3">|</span> {l.pack}
            </p>
          </div>
        </div>
      </td>
      <td className="px-2 py-3.5 whitespace-nowrap">
        {l.requested} {l.unit}
      </td>
      <td className="px-2 py-3.5 whitespace-nowrap">
        {l.picked} {l.unit}
      </td>
      <td className="px-2 py-3.5">
        {variance ? (
          <PTag tone="red">
            {variance > 0 ? '+' : ''}
            {variance} {l.unit}
          </PTag>
        ) : (
          <span className="text-ink-3">—</span>
        )}
      </td>
      <td className="py-3.5 pr-5 pl-2 text-right">
        {l.status === 'shortfall' ? (
          <PTag tone="orange">
            <AlertTriangle size={11} /> Shortfall
          </PTag>
        ) : l.status === 'substituted' ? (
          <PTag tone="blue">
            <ArrowLeftRight size={11} /> Substituted
          </PTag>
        ) : (
          <PTag tone="green" check>
            Picked (Exact)
          </PTag>
        )}
      </td>
    </tr>
  );
}

const Field = ({k, v}: {k: string; v: ReactNode}) => (
  <div className="min-w-0">
    <dt className="text-[0.74rem] text-ink-3">{k}</dt>
    <dd className="mt-1 text-[0.86rem] font-semibold">{v}</dd>
  </div>
);

const Meta = ({icon, k, v}: {icon: ReactNode; k: string; v: string}) => (
  <div className="flex items-start gap-2.5">
    <span className="mt-0.5 text-ink-3">{icon}</span>
    <div>
      <p className="text-[0.74rem] text-ink-3">{k}</p>
      <p className="text-[0.86rem] font-semibold">{v}</p>
    </div>
  </div>
);

const CHIP = {grey: 'border-line text-ink', green: 'border-green/30 bg-green-soft text-[#128a5c]', orange: 'border-brand/30 bg-orange-soft text-[#e2551b]', blue: 'border-blue/30 bg-blue-soft text-[#2f5bd3]'};
function Chip({on, onClick, tone, children}: {on: boolean; onClick: () => void; tone: keyof typeof CHIP; children: ReactNode}) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn('rounded-full border px-3 py-1.5 text-[0.76rem] font-semibold transition', CHIP[tone], on && 'ring-2 ring-brand/40')}>
      {children}
    </button>
  );
}

function Kpi({label, value, note, icon, tone = 'orange', valueClass}: {label: string; value: ReactNode; note?: string; icon: ReactNode; tone?: 'orange' | 'blue' | 'green'; valueClass?: string}) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-2 rounded-2xl border border-line bg-surface p-3.5 shadow-card">
      <div className="min-w-0">
        <p className="text-[0.74rem] leading-tight text-ink-3">{label}</p>
        <p className={cn('mt-1 text-[1.2rem] font-bold', valueClass)}>{value}</p>
        {note ? <p className="text-[0.7rem] text-ink-3">{note}</p> : null}
      </div>
      <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', tone === 'blue' ? 'bg-blue-soft text-[#2f5bd3]' : tone === 'green' ? 'bg-green-soft text-[#16a36a]' : 'bg-orange-soft text-brand')}>{icon}</span>
    </div>
  );
}
