'use client';
import {useState} from 'react';
import {Tag} from '@/components/refill/RefillKit';
import {Bar, KpiTile, Person, TCard, TeamHero, TeamTabs, TTable, TTd, WithTeam} from '@/components/team/TeamKit';
import {cn} from '@/lib/hooks';
import type {TeamData} from '@/repositories/team.repository';

const SORTS = {productivity: 'Productivity', accuracy: 'Accuracy', completed: 'Tasks done'} as const;
type SortKey = keyof typeof SORTS;

const rating = (p: number) => (p >= 90 ? {t: 'Top performer', tone: 'green' as const} : p >= 80 ? {t: 'On track', tone: 'blue' as const} : {t: 'Needs support', tone: 'orange' as const});

function TrendChart({d}: {d: TeamData}) {
  const {days, completion, productivity} = d.trend;
  const W = 520;
  const H = 170;
  const y = (v: number) => 10 + ((100 - v) / 40) * (H - 32);
  const x = (i: number) => 34 + (i * (W - 50)) / (days.length - 1);
  const path = (v: number[]) => v.map((n, i) => `${i ? 'L' : 'M'}${x(i)},${y(n)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Weekly completion and productivity">
      {[100, 90, 80, 70, 60].map(v => (
        <g key={v}>
          <text x="0" y={y(v) + 3} className="fill-ink-3 text-[9px]">
            {v}%
          </text>
          <line x1="34" x2={W - 10} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray="2 4" />
        </g>
      ))}
      <path d={path(completion)} fill="none" stroke="#ff7a1a" strokeWidth="2" />
      <path d={path(productivity)} fill="none" stroke="#a855f7" strokeWidth="2" />
      {days.map((dy, i) => (
        <g key={dy}>
          <circle cx={x(i)} cy={y(completion[i]!)} r="3" fill="var(--surface)" stroke="#ff7a1a" strokeWidth="1.5">
            <title>{`${dy} · Completion ${completion[i]}%`}</title>
          </circle>
          <circle cx={x(i)} cy={y(productivity[i]!)} r="3" fill="var(--surface)" stroke="#a855f7" strokeWidth="1.5">
            <title>{`${dy} · Productivity ${productivity[i]}%`}</title>
          </circle>
          <text x={x(i)} y={H - 4} textAnchor="middle" className="fill-ink-3 text-[9px]">
            {dy}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function ProductivityPage() {
  const [sort, setSort] = useState<SortKey>('productivity');
  return (
    <WithTeam>
      {(d, reload) => {
        const rows = [...d.staff].sort((a, b) => b[sort] - a[sort]);
        const top = [...d.staff].sort((a, b) => b.productivity - a.productivity).slice(0, 5);
        return (
          <>
            <TeamHero title="Productivity" subtitle="Tasks per hour, accuracy and SLA performance for every staff member." onRefresh={reload} />
            <TeamTabs active="shifts" />
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {d.prodKpis.map(k => (
                <KpiTile key={k.label} label={k.label} value={k.value} hint={k.hint} />
              ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <TCard
                title="Weekly trend"
                action={
                  <span className="flex gap-3 text-[0.7rem] text-ink-2">
                    <span className="flex items-center gap-1">
                      <span className="size-1.5 rounded-full bg-[#ff7a1a]" /> Task completion
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="size-1.5 rounded-full bg-[#a855f7]" /> Productivity
                    </span>
                  </span>
                }>
                <TrendChart d={d} />
              </TCard>
              <TCard title="Top performers">
                <ul className="space-y-3.5">
                  {top.map(s => (
                    <li key={s.id} className="grid grid-cols-[minmax(0,8rem)_1fr_2.6rem] items-center gap-3 text-[0.78rem]">
                      <span className="truncate font-medium">{s.name}</span>
                      <Bar pct={s.productivity} />
                      <span className="text-right font-bold">{s.productivity}%</span>
                    </li>
                  ))}
                </ul>
              </TCard>
            </div>
            <TCard
              title="Staff productivity"
              action={
                <div className="flex gap-1 rounded-xl bg-muted p-1">
                  {(Object.keys(SORTS) as SortKey[]).map(k => (
                    <button key={k} type="button" onClick={() => setSort(k)} className={cn('rounded-lg px-3 py-1.5 text-[0.74rem] font-semibold', sort === k ? 'bg-surface text-brand shadow-card' : 'text-ink-2')}>
                      {SORTS[k]}
                    </button>
                  ))}
                </div>
              }>
              <TTable head={['Employee', 'Role', 'Shift', 'Tasks done', 'Accuracy', 'Productivity', 'Rating']} minW={760}>
                {rows.map(s => {
                  const r = rating(s.productivity);
                  return (
                    <tr key={s.id}>
                      <TTd>
                        <Person name={s.name} />
                      </TTd>
                      <TTd>{s.role}</TTd>
                      <TTd>{s.shift}</TTd>
                      <TTd>
                        {s.completed}/{s.assigned}
                      </TTd>
                      <TTd>{s.accuracy}%</TTd>
                      <TTd>
                        <span className="flex items-center gap-2">
                          <Bar pct={s.productivity} className="w-24" />
                          <b>{s.productivity}%</b>
                        </span>
                      </TTd>
                      <TTd>
                        <Tag tone={r.tone}>{r.t}</Tag>
                      </TTd>
                    </tr>
                  );
                })}
              </TTable>
            </TCard>
          </>
        );
      }}
    </WithTeam>
  );
}
