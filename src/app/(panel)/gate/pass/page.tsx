'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {Banner, DetailRows, GateHeader, GateSteps, GateTabs, Panel, SampleFooter} from '@/components/inbound/InboundParts';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {downloadBlob, makePdf, printHtml} from '@/lib/pdf';
import {inboundRepository} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const time = (v: string) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('en-US', {hour: '2-digit', minute: '2-digit'});
};

/** Figma W5.07 "Gate Pass". */
export default function GatePassPage() {
  const router = useRouter();
  const res = useResource(inboundRepository.gatePass);
  const [busy, setBusy] = useState(false);
  const head = <GateHeader code="W5.07" title="Gate Pass" subtitle="Issue the inward gate pass and hand the cleared vehicle over to receiving." />;
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  if (!d) return <div className="space-y-5">{head}<PageSkeleton /></div>;
  const f = d.entry.form;
  const left: [string, string][] = [
    ['Vehicle number', f.vehicle],
    ['Driver', f.driver],
    ['Mobile', f.mobile],
    ['Entry time', time(f.arrival)],
    ['Gross weight', `${fmt(d.gross)} kg`],
    ['Assigned bay', f.bay],
  ];
  const right: [string, string][] = [
    ['Shipment', f.shipment],
    ['Purchase order', f.po],
    ['Delivery challan', d.pass.challan],
    ['Declared cargo', `${fmt(d.cargoKg)} kg`],
    ['Verified by', d.pass.verifiedBy],
    ['Receiving status', 'Awaiting unload'],
  ];
  const chips = [
    {label: 'Gate approved', cls: d.approved ? 'bg-green-soft text-green' : 'bg-amber-soft text-amber'},
    {label: d.issued ? 'Pass issued' : 'Pass ready', cls: d.issued ? 'bg-green-soft text-green' : 'bg-amber-soft text-amber'},
    {label: 'Receiving pending', cls: 'bg-blue-soft text-blue'},
    {label: 'Exit tare pending', cls: 'bg-orange-soft text-[#c2410c] dark:text-orange'},
  ];

  const issue = async () => {
    if (d.issued) return true;
    try {
      await inboundRepository.issuePass();
      return true;
    } catch (e) {
      toast.error('Cannot issue pass', (e as Error).message);
      return false;
    }
  };
  const print = async () => {
    if (!(await issue())) return;
    const rows = [...left, ...right].map(([k, v]) => `<tr><td>${k}</td><td><b>${v}</b></td></tr>`).join('');
    const ok = printHtml(`Gate pass ${d.pass.id}`, `<div class="bar"></div><p class="muted">FarmX / INWARD GATE PASS</p><h1>${d.pass.id}</h1><p class="muted">${d.pass.warehouse} · ${d.pass.date}</p><table>${rows}</table>`);
    if (!ok) toast.error('Pop-up blocked', 'Allow pop-ups to print the gate pass.');
    res.retry();
  };
  const pdf = async () => {
    if (!(await issue())) return;
    downloadBlob(
      makePdf([
        {text: 'FarmX / INWARD GATE PASS', size: 9, color: [0.06, 0.48, 0.33]},
        {text: d.pass.id, size: 20, bold: true},
        {text: `${d.pass.warehouse}  -  ${d.pass.date}`, size: 9, color: [0.42, 0.45, 0.5]},
        {rule: true},
        ...[...left, ...right].map(([k, v]) => ({text: k, right: v})),
      ]),
      `${d.pass.id}.pdf`,
    );
    toast.success('Gate pass downloaded', `${d.pass.id}.pdf`);
    res.retry();
  };

  return (
    <div className="space-y-5">
      {head}
      <GateTabs />
      <GateSteps current={4} />

      <Panel className="rise">
        {d.approved ? (
          <Banner tone="green" title="Gate entry approved">
            All applicable compliance checks passed. Inward gate pass is ready to issue.
          </Banner>
        ) : (
          <Banner tone="amber" title="Gate entry not approved yet" action={<Button size="sm" href="/gate/documents">Verify documents</Button>}>
            Finish document verification before issuing the pass.
          </Banner>
        )}
      </Panel>

      <Panel className={cn('rise', !d.approved && 'opacity-60')}>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[0.9rem] font-semibold tracking-wide text-green uppercase">FarmX / Inward gate pass</p>
            <h2 className="mt-1 text-[clamp(1.6rem,3vw,2.1rem)] leading-tight font-bold tracking-tight">{d.pass.id}</h2>
            <p className="mt-1 text-[0.95rem] text-ink-2">
              {d.pass.warehouse} • {d.pass.date}
            </p>
          </div>
          <span className={cn('mt-6 rounded-md px-2 py-1 text-[0.8rem] font-bold tracking-wide', d.approved ? 'bg-green-soft text-green' : 'bg-amber-soft text-amber')}>{d.approved ? 'APPROVED' : 'PENDING'}</span>
        </div>
        <div className="mt-4 grid gap-x-6 gap-y-3 md:grid-cols-2 md:pr-[4%]">
          <DetailRows rows={left} />
          <DetailRows rows={right} />
        </div>
        <div className="mt-4">
          <Banner tone="green" title="Gate pass QR reference">
            {d.pass.id} · Scan at the receiving desk (prototype reference).
          </Banner>
        </div>
        <div className="mt-4 grid gap-3 sm:ml-auto sm:max-w-[620px] sm:grid-cols-[1fr_1fr_1.25fr]">
          <Button variant="soft" className="!bg-surface-2 !text-ink" disabled={!d.approved} onClick={print}>
            Print gate pass
          </Button>
          <Button variant="soft" className="!bg-surface-2 !text-ink" disabled={!d.approved} onClick={pdf}>
            Download PDF
          </Button>
          <Button
            disabled={!d.approved}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await issue();
              setBusy(false);
              if (ok) router.push('/receiving/verify/SHP-2026-101');
            }}>
            Proceed to receiving
          </Button>
        </div>
      </Panel>

      <Panel className="rise">
        <h2 className="text-[1.25rem] font-semibold">Receiving handover</h2>
        <p className="mt-0.5 text-[0.9rem] text-ink-2">Receiving uses the pass and shipment reference to begin unloading.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {chips.map(c => (
            <span key={c.label} className={cn('rounded-md px-3 py-1.5 text-[0.82rem] font-semibold', c.cls)}>
              {c.label}
            </span>
          ))}
        </div>
      </Panel>

      <div className="flex flex-wrap justify-end gap-6 px-2">
        <Link href="/gate/entry" className="text-[0.95rem] font-semibold hover:text-brand">
          View entry details
        </Link>
        <Link href="/gate" className="text-[0.95rem] font-semibold hover:text-brand">
          Gate dashboard
        </Link>
      </div>
      <SampleFooter />
    </div>
  );
}
