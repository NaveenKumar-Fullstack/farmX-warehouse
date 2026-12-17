'use client';
import {ShieldCheck} from 'lucide-react';
import {TCard, TeamHero, TeamTabs} from '@/components/team/TeamKit';
import {ComingSoon} from '@/components/ui/ApiStates';

export default function IncentivesPage() {
  return (
    <div className="min-w-0 space-y-5">
      <TeamHero title="Incentives" subtitle="Productivity-linked incentives for warehouse staff — only if enabled by Super Admin." />
      <TeamTabs active="shifts" />
      <section className="flex flex-wrap items-center gap-4 rounded-[20px] border border-amber/40 bg-amber-soft/50 p-4 shadow-card">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-amber shadow-card">
          <ShieldCheck size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.92rem] font-bold">Only if enabled by Super Admin</p>
          <p className="text-[0.76rem] text-ink-2">The incentive scheme, eligibility and payout estimates have no backend route yet.</p>
        </div>
        <ComingSoon />
      </section>
      <TCard title="Eligible staff">
        <div className="grid place-items-center gap-2 py-12 text-center">
          <ComingSoon />
          <p className="max-w-[420px] text-[0.8rem] text-ink-2">Eligibility and estimated incentives will appear here once the backend offers them.</p>
        </div>
      </TCard>
    </div>
  );
}
