'use client';
import {Bar, humanize, KpiTile, TCard, TeamHero, TeamTabs, TTable, TTd, TYPE_LABEL} from '@/components/team/TeamKit';
import {useDashScope} from '@/components/dashboard/useDash';
import {ApiErrorState, ComingSoon} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {useLoad} from '@/api/useOp';
import {teamRepository as repo} from '@/repositories/team.repository';

function Future({text}: {text: string}) {
  return (
    <div className="grid min-h-[150px] place-items-center text-center">
      <div>
        <ComingSoon />
        <p className="mt-2 text-[0.78rem] text-ink-2">{text}</p>
      </div>
    </div>
  );
}

export default function ProductivityPage() {
  const {warehouseId} = useDashScope();
  const res = useLoad(sig => repo.myStats(warehouseId, {signal: sig}), [warehouseId]);
  const d = res.data;
  const kinds = d ? Object.entries(d.byKind) : [];
  return (
    <div className="min-w-0 space-y-5">
      <TeamHero title="Productivity" subtitle="Your own work today. Team-wide productivity, accuracy and quotas are on the way." onRefresh={res.retry} />
      <TeamTabs active="shifts" />
      {res.status === 'error' && !d ? <ApiErrorState error={res.error} onRetry={res.retry} /> : null}
      {!d && res.status !== 'error' ? <PageSkeleton /> : null}
      {d ? (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiTile label="Assigned to me" value={d.assigned} hint={d.day} />
            <KpiTile label="Done" value={d.done} />
            <KpiTile label="Completion" value={d.completionPct === null ? '—' : `${d.completionPct}%`} />
            <KpiTile label="Accuracy" value={<ComingSoon />} hint="Not measured yet" />
          </div>
          <TCard title="My tasks by type">
            <TTable head={['Type', 'Assigned', 'Done', 'Completion']} minW={480}>
              {kinds.map(([k, v]) => {
                const pct = v.assigned ? Math.round((v.done / v.assigned) * 100) : null;
                return (
                  <tr key={k}>
                    <TTd className="font-medium">{TYPE_LABEL[k] ?? humanize(k)}</TTd>
                    <TTd>{v.assigned}</TTd>
                    <TTd>{v.done}</TTd>
                    <TTd>
                      <span className="flex items-center gap-2">
                        <Bar pct={pct ?? 0} className="w-24" />
                        <b>{pct === null ? '—' : `${pct}%`}</b>
                      </span>
                    </TTd>
                  </tr>
                );
              })}
              {!kinds.length ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-ink-3">
                    No tasks today.
                  </td>
                </tr>
              ) : null}
            </TTable>
          </TCard>
        </>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <TCard title="Weekly trend">
          <Future text="Daily completion history has no route yet." />
        </TCard>
        <TCard title="Top performers">
          <Future text="Team productivity ranking has no route yet." />
        </TCard>
      </div>
      <TCard title="Staff productivity">
        <Future text="Tasks per hour, accuracy and rating per staff member have no route yet." />
      </TCard>
    </div>
  );
}
