'use client';
import Image from 'next/image';
import {ClipboardCheck, FileText, RefreshCw, RotateCcw, Truck} from 'lucide-react';
import {GFCard, GFKpi, GFPage, GFSteps, GFTabs} from '@/components/flow/GuidedFlowKit';
import {RETURNS_FLOW, ReturnRegister, WithReturns} from '@/components/returns/ReturnsFlow';

const KPI_ICON = {requests: RotateCcw, truck: Truck, qc: ClipboardCheck, credit: FileText} as const;

export default function ReturnRequestsPage() {
  return (
    <WithReturns>
      {d => {
        const hero = (
          <>
            <section className="grid overflow-hidden rounded-[20px] border border-line bg-surface shadow-card md:grid-cols-[1.75fr_1fr]">
              <div className="p-5">
                <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-brand">
                  <span className="grid size-3.5 place-items-center rounded-sm bg-green text-[0.5rem] text-white">✓</span> FarmX Warehouse · Returns &amp; Reverse Logistics
                </p>
                <h2 className="mt-1.5 text-[1.7rem] font-bold tracking-tight">Returns &amp; Reverse Logistics</h2>
                <p className="mt-1 text-[0.72rem] text-ink-2">Return request → RTO / reverse pickup → dock receiving → QC → disposition → credit note / RTV.</p>
                <div className="mt-3 flex gap-2 text-[0.72rem] font-semibold">
                  <span className="rounded-md bg-muted px-2.5 py-1">Mother WH – Eluru</span>
                  <span className="rounded-md bg-orange-soft px-2.5 py-1 text-brand">Today</span>
                </div>
              </div>
              <div className="relative hidden min-h-[150px] md:block">
                <Image src="/Warehouse Isometric Exterior.png" alt="" fill sizes="420px" className="object-cover" />
                <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-2.5 py-1 text-[0.72rem] text-ink-2 backdrop-blur">
                  10 Dec 2026, 10:42 AM (2 min ago) <RefreshCw size={11} />
                </span>
              </div>
            </section>
            <GFTabs cfg={RETURNS_FLOW} />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {d.kpis.map(k => {
                const Icon = KPI_ICON[k.icon];
                return <GFKpi key={k.label} label={k.label} value={k.value} hint={k.hint} icon={<Icon size={16} />} />;
              })}
            </div>
            <GFCard title="Reverse logistics journey">
              <GFSteps steps={d.timeline} />
            </GFCard>
          </>
        );
        return (
          <GFPage cfg={RETURNS_FLOW} slug="" hero={hero}>
            <GFCard title="Return requests">
              <ReturnRegister list={d.returns} />
            </GFCard>
          </GFPage>
        );
      }}
    </WithReturns>
  );
}
