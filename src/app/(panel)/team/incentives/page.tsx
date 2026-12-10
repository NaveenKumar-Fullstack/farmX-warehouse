'use client';
import {useState} from 'react';
import {Lock, ShieldCheck} from 'lucide-react';
import {Tag} from '@/components/refill/RefillKit';
import {KpiTile, Person, TCard, TeamHero, TeamTabs, TTable, TTd, WithTeam} from '@/components/team/TeamKit';
import {cn, inr} from '@/lib/hooks';
import {teamRepository} from '@/repositories/team.repository';
import {toast} from '@/store';

export default function IncentivesPage() {
  const [busy, setBusy] = useState(false);
  return (
    <WithTeam>
      {(d, reload) => {
        const sc = d.scheme;
        const rows = d.staff.map(s => {
          const eligible = s.status === 'Active' && s.productivity >= sc.threshold;
          const amount = eligible ? s.completed * sc.perTask + (s.accuracy >= 98 ? sc.accuracyBonus : 0) : 0;
          return {s, eligible, amount};
        });
        const eligible = rows.filter(r => r.eligible);
        const toggle = async () => {
          setBusy(true);
          try {
            const n = await teamRepository.setIncentives(!sc.enabled);
            toast.success(n.enabled ? 'Incentive scheme enabled' : 'Incentive scheme disabled', n.enabled ? 'Eligible staff are now visible.' : 'Payout calculations are paused.');
            reload();
          } catch (e) {
            toast.error('Could not update the scheme', e instanceof Error ? e.message : undefined);
          } finally {
            setBusy(false);
          }
        };
        return (
          <>
            <TeamHero title="Incentives" subtitle="Productivity-linked incentives for warehouse staff — only if enabled by Super Admin." onRefresh={reload} />
            <TeamTabs active="shifts" />

            <section className="flex flex-wrap items-center gap-4 rounded-[20px] border border-amber/40 bg-amber-soft/50 p-4 shadow-card">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-amber shadow-card">
                <ShieldCheck size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[0.92rem] font-bold">Only if enabled by Super Admin</p>
                <p className="text-[0.76rem] text-ink-2">
                  Scheme for {sc.period}: {inr(sc.perTask)} per completed task, {inr(sc.accuracyBonus)} accuracy bonus at ≥98%, minimum productivity {sc.threshold}%. Warehouse Manager can view eligibility; payouts are approved by Super Admin.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={sc.enabled}
                disabled={busy}
                onClick={toggle}
                className="inline-flex items-center gap-2.5 text-[0.8rem] font-semibold disabled:opacity-60">
                <span className={cn('relative h-6 w-11 rounded-full transition', sc.enabled ? 'bg-brand' : 'bg-line-strong')}>
                  <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', sc.enabled ? 'left-[22px]' : 'left-0.5')} />
                </span>
                {sc.enabled ? 'Scheme enabled' : 'Scheme disabled'}
              </button>
            </section>

            {sc.enabled ? (
              <>
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                  <KpiTile label="Eligible Staff" value={eligible.length} hint={`of ${d.staff.length} on roster`} />
                  <KpiTile label="Estimated Payout" value={inr(eligible.reduce((a, r) => a + r.amount, 0))} hint={sc.period} />
                  <KpiTile label="Per Task" value={inr(sc.perTask)} hint="Completed & verified" />
                  <KpiTile label="Min. Productivity" value={`${sc.threshold}%`} hint="Eligibility threshold" />
                </div>
                <TCard title="Eligible staff">
                  <TTable head={['Employee', 'Role', 'Productivity', 'Accuracy', 'Tasks done', 'Estimated incentive', 'Status']} minW={760}>
                    {rows.map(({s, eligible: ok, amount}) => (
                      <tr key={s.id}>
                        <TTd>
                          <Person name={s.name} />
                        </TTd>
                        <TTd>{s.role}</TTd>
                        <TTd>{s.productivity}%</TTd>
                        <TTd>{s.accuracy}%</TTd>
                        <TTd>{s.completed}</TTd>
                        <TTd className="font-semibold">{ok ? inr(amount) : '—'}</TTd>
                        <TTd>
                          <Tag tone={ok ? 'green' : 'grey'}>{ok ? 'Eligible' : s.status === 'On leave' ? 'On leave' : 'Below threshold'}</Tag>
                        </TTd>
                      </tr>
                    ))}
                  </TTable>
                </TCard>
              </>
            ) : (
              <TCard>
                <div className="grid place-items-center gap-2 py-12 text-center">
                  <span className="grid size-12 place-items-center rounded-full bg-muted text-ink-3">
                    <Lock size={20} />
                  </span>
                  <p className="text-[0.95rem] font-bold">Incentives are not enabled</p>
                  <p className="max-w-[420px] text-[0.8rem] text-ink-2">Super Admin has not enabled the incentive scheme for this warehouse. Eligibility and payout estimates appear here once it is switched on.</p>
                </div>
              </TCard>
            )}
          </>
        );
      }}
    </WithTeam>
  );
}
