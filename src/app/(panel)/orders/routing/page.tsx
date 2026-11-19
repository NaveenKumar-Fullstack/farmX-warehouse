'use client';
import {useMemo, useState} from 'react';
import {ArrowRight, Check, CirclePlus, Download, FlaskConical, GitBranch, GripVertical, History, Info, ListOrdered, MoreVertical, Play, RefreshCw, Search, ShieldCheck, SlidersHorizontal, ToggleLeft, Warehouse, Zap} from 'lucide-react';
import {Box, OpsHead, SelectPill, Tag, downloadCsv} from '@/components/ops/OpsKit';
import {Icon} from '@/components/ui/Icon';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Rule = OpsDb['routing']['rules'][number];
type Tab = 'rules' | 'sim' | 'fallback' | 'history';
const blank = (): Rule => ({id: `r${Date.now()}`, name: '', tag: 'CUSTOM', desc: '', icon: 'target', conditions: [''], primary: 'HYD-Central (CW01)', fallback: 'Central WH (CW01)', enabled: true, pin: [0, 0], cold: false, minTons: 0});
const now = () => new Date().toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'});

function Toggle({on, onChange, label}: {on: boolean; onChange: () => void; label: string}) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={onChange} className={cn('relative h-6 w-11 rounded-full transition', on ? 'bg-green' : 'bg-line-strong')}>
      <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
    </button>
  );
}

export default function RoutingRulesPage() {
  const {data: d, update, status, error, retry} = useOps('routing');
  const [tab, setTab] = useState<Tab>('rules');
  const [q, setQ] = useState('');
  const [prio, setPrio] = useState('all');
  const [stat, setStat] = useState('all');
  const [edit, setEdit] = useState<Rule | null>(null);
  const [menu, setMenu] = useState('');
  const [drag, setDrag] = useState('');
  const [throttle, setThrottle] = useState(false);
  const [flow, setFlow] = useState(false);
  const [sim, setSim] = useState({pin: '500032', tons: '0.5', cold: false, stock: true});
  const [simResult, setSimResult] = useState<{rule?: Rule; trace: string[]} | null>(null);

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (d?.rules ?? [])
      .map((r, i) => ({r, rank: i + 1}))
      .filter(({r, rank}) => (stat === 'all' || (stat === 'on' ? r.enabled : !r.enabled)) && (prio === 'all' || (prio === 'top' ? rank <= 3 : rank > 3)) && (!n || `${r.name} ${r.desc} ${r.primary} ${r.conditions.join(' ')}`.toLowerCase().includes(n)));
  }, [d, q, prio, stat]);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  const active = d.rules.filter(r => r.enabled).length;
  const log = (change: string) => ({at: now(), by: 'FM FarmX Admin', change});

  const toggle = (r: Rule) => {
    update(x => ({...x, rules: x.rules.map(y => (y.id === r.id ? {...y, enabled: !y.enabled} : y)), history: [log(`${r.name} ${r.enabled ? 'disabled' : 'enabled'}`), ...x.history]}));
    toast.success(`${r.name} ${r.enabled ? 'disabled' : 'enabled'}`);
  };
  const reorder = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    update(x => {
      const list = [...x.rules];
      const from = list.findIndex(r => r.id === fromId);
      const [moved] = list.splice(from, 1);
      list.splice(list.findIndex(r => r.id === toId), 0, moved!);
      return {...x, rules: list, history: [log(`${moved!.name} moved to rank ${list.indexOf(moved!) + 1}`), ...x.history]};
    });
  };
  const move = (id: string, dir: -1 | 1) => {
    const i = d.rules.findIndex(r => r.id === id);
    const j = i + dir;
    if (j < 0 || j >= d.rules.length) return;
    reorder(id, d.rules[j]!.id);
  };
  const saveRule = () => {
    if (!edit) return;
    if (edit.name.trim().length < 3) return toast.error('Name the rule');
    const conditions = edit.conditions.map(c => c.trim()).filter(Boolean);
    if (!conditions.length) return toast.error('Add at least one condition');
    const pinCond = conditions.find(c => /^PIN:/i.test(c));
    const nums = pinCond?.match(/\d{6}/g)?.map(Number);
    const rule = {...edit, name: edit.name.trim(), conditions, pin: nums && nums.length >= 2 ? [nums[0]!, nums[1]!] : nums?.length === 1 ? [nums[0]!, nums[0]!] : [0, 0]};
    const exists = d.rules.some(r => r.id === rule.id);
    update(x => ({...x, rules: exists ? x.rules.map(r => (r.id === rule.id ? rule : r)) : [...x.rules, rule], history: [log(`${exists ? 'Edited' : 'Added'} rule “${rule.name}”`), ...x.history]}));
    toast.success(exists ? 'Rule saved' : 'Rule added', rule.name);
    setEdit(null);
  };
  const runSim = () => {
    const pin = Number(sim.pin);
    if (!/^\d{6}$/.test(sim.pin)) return toast.error('Enter a 6-digit PIN');
    const tons = Number(sim.tons) || 0;
    const trace: string[] = [];
    let hit: Rule | undefined;
    d.rules.forEach((r, i) => {
      if (hit) return;
      if (!r.enabled) return void trace.push(`Rank ${i + 1} ${r.name}: skipped (disabled)`);
      const pinOk = !r.pin[0] || (pin >= r.pin[0] && pin <= r.pin[1]);
      const coldOk = !r.cold || sim.cold;
      const tonsOk = !r.minTons || tons >= r.minTons;
      const stockOk = r.id !== 'r2' || sim.stock;
      const generic = !r.pin[0] && !r.cold && !r.minTons && r.id !== 'r2';
      const ok = pinOk && coldOk && tonsOk && stockOk && !(generic && r.id === 'r3' && tons > 0.8);
      trace.push(`Rank ${i + 1} ${r.name}: ${ok ? 'MATCH' : `no match (${!pinOk ? 'PIN' : !coldOk ? 'not cold' : !tonsOk ? 'load' : !stockOk ? 'stock' : 'value'})`}`);
      if (ok) hit = r;
    });
    if (!hit) trace.push('No rule matched → Zero-failure fallback: Central WH (CW01)');
    setSimResult({rule: hit, trace});
  };

  const TABS: [Tab, string, typeof GitBranch, number?][] = [
    ['rules', 'Routing Rules', GitBranch, d.rules.length],
    ['sim', 'Rule Simulation', Play],
    ['fallback', 'Fallback Rules', GitBranch],
    ['history', 'Rule History', History],
  ];

  return (
    <div className="rise space-y-5">
      <OpsHead
        crumbs={['Core Operations', 'Order Fulfilment', 'Routing Rules Engine']}
        title={
          <span className="flex flex-wrap items-baseline gap-3">
            Routing Rules Engine <span className="text-[0.9rem] font-normal text-ink-2">| Configure node-selection rules by PIN code, stock, SLA, cost and cold capability</span>
          </span>
        }
        actions={
          <>
            <button onClick={() => setTab('history')} className="inline-flex h-10 items-center gap-2 rounded-xl bg-surface px-4 text-[0.88rem] font-semibold shadow-card">
              <History size={16} /> Audit Logs
            </button>
            <Button onClick={() => setEdit(blank())}>
              <CirclePlus size={16} /> + Add Rule
            </Button>
          </>
        }
      />

      <Box className="flex flex-wrap items-center gap-2 p-2">
        {TABS.map(([id, label, I, n]) => (
          <button key={id} onClick={() => setTab(id)} className={cn('inline-flex h-9 items-center gap-2 rounded-lg px-3 text-[0.88rem] font-semibold', tab === id ? 'bg-[#b23a0b] text-white' : 'text-ink-2 hover:bg-muted')}>
            <I size={15} /> {label} {n !== undefined ? <span className={cn('rounded-full px-1.5 text-[0.72rem]', tab === id ? 'bg-white/25' : 'bg-muted')}>{n}</span> : null}
          </button>
        ))}
        <span className="flex-1" />
        <span className="flex items-center gap-3 px-2 text-[0.86rem]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="size-2 rounded-full bg-green" /> {active} Active
          </span>
          <span className="text-ink-3">/</span>
          <span className="inline-flex items-center gap-1.5 text-ink-2">
            <span className="size-2 rounded-full bg-ink-3" /> {d.rules.length - active} Inactive
          </span>
          <span className="text-ink-3">/</span>
          <span className="inline-flex items-center gap-1 font-semibold text-blue">
            <Zap size={14} /> {d.routed} Routed
          </span>
        </span>
      </Box>

      {tab === 'rules' ? (
        <>
          <Box className="flex flex-wrap items-center gap-2 p-3">
            <label className="flex h-11 min-w-0 flex-[1_1_280px] items-center gap-3 rounded-xl bg-blue-soft/70 px-3.5">
              <Search size={17} className="text-ink-2" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search Rule Name, PIN cluster, or Destination WH..." className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none" />
            </label>
            <SelectPill label="Priority" value={prio} onChange={setPrio} options={[['all', 'All'], ['top', 'Top 3'], ['rest', 'Rank 4+']]} />
            <SelectPill label="Status" value={stat} onChange={setStat} options={[['all', 'All'], ['on', 'Enabled Only'], ['off', 'Disabled']]} />
            <button onClick={() => setTab('sim')} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-soft px-4 text-[0.88rem] font-semibold text-blue">
              <FlaskConical size={16} /> Test Matrix
            </button>
            <button onClick={() => (downloadCsv('farmx-routing-rules.csv', ['Rank', 'Rule', 'Tag', 'Conditions', 'Primary', 'Fallback', 'Enabled'], d.rules.map((r, i) => [i + 1, r.name, r.tag, r.conditions.join(' AND '), r.primary, r.fallback, r.enabled ? 'Yes' : 'No'])), toast.success('Rules exported'))} aria-label="Download rules" className="grid size-11 place-items-center rounded-xl bg-surface-2">
              <Download size={17} />
            </button>
            <button onClick={() => (retry(), toast.info('Rules reloaded'))} aria-label="Refresh" className="grid size-11 place-items-center rounded-xl bg-surface-2">
              <RefreshCw size={17} />
            </button>
          </Box>

          <Box className="overflow-hidden">
            {rows.length ? (
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[1040px] text-left text-[0.86rem]">
                  <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                    <tr>
                      <th className="px-4 py-3.5">Order</th>
                      <th className="px-3 py-3.5">Rule Name &amp; Description</th>
                      <th className="px-3 py-3.5 text-center">Priority</th>
                      <th className="px-3 py-3.5">Conditions (Summary)</th>
                      <th className="px-3 py-3.5">Allocated Node / Fallback</th>
                      <th className="px-3 py-3.5 text-center">Status</th>
                      <th className="px-4 py-3.5 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map(({r, rank}) => (
                      <tr
                        key={r.id}
                        draggable
                        onDragStart={() => setDrag(r.id)}
                        onDragOver={e => e.preventDefault()}
                        onDrop={() => (reorder(drag, r.id), setDrag(''))}
                        className={cn('transition', !r.enabled && 'opacity-60', drag === r.id && 'bg-orange-soft/50')}>
                        <td className="px-4 py-4">
                          <span className="flex cursor-grab flex-col items-center text-ink-3" title="Drag to reorder">
                            <button onClick={() => move(r.id, -1)} aria-label={`Move ${r.name} up`} className="text-[0.7rem] hover:text-brand">▲</button>
                            <GripVertical size={16} />
                            <button onClick={() => move(r.id, 1)} aria-label={`Move ${r.name} down`} className="text-[0.7rem] hover:text-brand">▼</button>
                          </span>
                        </td>
                        <td className="max-w-[260px] px-3 py-4">
                          <span className="flex items-start gap-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-soft text-brand">
                              <Icon name={r.icon} size={17} />
                            </span>
                            <span>
                              <span className="flex flex-wrap items-center gap-2 font-semibold">
                                {r.name} <Tag tone={r.tag === 'DRAFT' ? 'grey' : 'blue'}>{r.tag}</Tag>
                              </span>
                              <span className="text-[0.82rem] text-ink-2">{r.desc}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-4 text-center">
                          <span className={cn('inline-block rounded-full px-3 py-1 text-[0.76rem] font-semibold', rank === 1 ? 'bg-orange-soft text-red' : rank === 2 ? 'bg-orange-soft text-[#c2410c]' : 'bg-muted text-ink-2')}>Rank {rank}</span>
                        </td>
                        <td className="max-w-[240px] px-3 py-4">
                          <span className="flex flex-wrap items-center gap-1.5">
                            {r.conditions.map((c, i) => (
                              <span key={c} className="flex items-center gap-1.5">
                                {i ? <span className="text-[0.74rem] font-semibold text-ink-2">AND</span> : null}
                                <span className="rounded-md bg-blue-soft px-2 py-1">{c}</span>
                              </span>
                            ))}
                          </span>
                        </td>
                        <td className="max-w-[220px] px-3 py-4">
                          <span className="flex items-start gap-1.5 font-semibold">
                            <Warehouse size={15} className="mt-0.5 shrink-0 text-green" /> Primary: {r.primary}
                          </span>
                          <span className="pl-5 text-[0.8rem] text-ink-2">Fallback: {r.fallback}</span>
                        </td>
                        <td className="px-3 py-4 text-center">
                          <Toggle on={r.enabled} onChange={() => toggle(r)} label={`${r.name} enabled`} />
                        </td>
                        <td className="relative px-4 py-4">
                          <span className="flex items-center justify-center gap-2">
                            <button onClick={() => setEdit(structuredClone(r))} className="h-8 rounded-lg bg-blue-soft px-3 font-semibold">
                              Edit
                            </button>
                            <button onClick={() => setMenu(menu === r.id ? '' : r.id)} aria-label={`More for ${r.name}`} className="grid size-8 place-items-center rounded-lg hover:bg-muted">
                              <MoreVertical size={16} />
                            </button>
                          </span>
                          {menu === r.id ? (
                            <div className="pop-in absolute right-4 z-20 mt-1 w-44 rounded-xl border border-line bg-surface p-1 shadow-pop">
                              <button onClick={() => (update(x => ({...x, rules: [...x.rules, {...r, id: `r${Date.now()}`, name: `${r.name} (copy)`, enabled: false, tag: 'DRAFT'}], history: [log(`Duplicated “${r.name}”`), ...x.history]})), setMenu(''), toast.success('Rule duplicated'))} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">
                                Duplicate
                              </button>
                              <button onClick={() => (setSim(s => ({...s, pin: r.pin[0] ? String(r.pin[0]) : s.pin, cold: r.cold, tons: r.minTons ? String(r.minTons) : s.tons})), setTab('sim'), setMenu(''))} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">
                                Test this rule
                              </button>
                              <button onClick={() => (update(x => ({...x, rules: x.rules.filter(y => y.id !== r.id), history: [log(`Deleted “${r.name}”`), ...x.history]})), setMenu(''), toast.success('Rule deleted'))} className="block w-full rounded-lg px-3 py-2 text-left text-red hover:bg-red-soft">
                                Delete
                              </button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No rules match" />
            )}
            <div className="flex flex-wrap items-center gap-3 bg-blue-soft/40 px-5 py-3 text-[0.86rem] text-ink-2">
              <Info size={15} /> <span className="flex-1">Drag handles to reorder priority rank in real-time execution chain.</span>
              Showing 1 - {rows.length} of {d.rules.length} rules
            </div>
          </Box>

          <div className="grid gap-5 xl:grid-cols-[1.9fr_1fr]">
            <Box className="p-5">
              <div className="flex flex-wrap items-center gap-2">
                <ListOrdered size={19} className="text-brand" />
                <p className="flex-1 text-[1.15rem] font-semibold">Rule Hierarchy Logic &amp; Decision Tree</p>
                <span className="rounded-md bg-blue-soft px-2 py-1 text-[0.74rem] font-semibold tracking-wider">EVALUATION CASCADE</span>
              </div>
              <p className="mt-1 text-[0.88rem] text-ink-2">When an inbound sales order is validated, the FarmX engine scans available fulfillment nodes through strict sequential evaluation gates.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {d.steps.map((s, i) => (
                  <div key={s.n} className={cn('flex flex-col rounded-xl p-3', i === 4 ? 'bg-orange-soft' : 'bg-surface-2')}>
                    <div className="flex items-center justify-between">
                      <b className={cn('text-[1.1rem]', i === 0 || i === 4 ? 'text-brand' : i === 1 || i === 3 ? 'text-blue' : '')}>{s.n}</b>
                      <Icon name={s.icon} size={16} className="text-brand" />
                    </div>
                    <p className="mt-1 font-semibold">{s.title}</p>
                    <p className="flex-1 text-[0.78rem] text-ink-2">{s.body}</p>
                    <p className={cn('mt-3 text-[0.7rem] font-bold', i === 2 ? 'text-ink-2' : i % 2 ? 'text-blue' : 'text-brand')}>{s.foot} →</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[0.84rem] text-ink-2">
                <ShieldCheck size={15} className="text-brand" /> <span className="flex-1">Zero-Failure Guarantee: Unmatched criteria dynamically fall back to Central WH (CW01).</span>
                <button onClick={() => setFlow(true)} className="font-semibold text-brand">
                  View Flow Architecture →
                </button>
              </div>
            </Box>
            <Box className="flex flex-col p-5">
              <div className="flex items-center justify-between">
                <p className="text-[1.15rem] font-semibold">Node Load Factor</p>
                <Tag tone={d.nodes.some(n => n.pct > 85) ? 'amber' : 'green'}>{d.nodes.some(n => n.pct > 85) ? 'WATCH' : 'BALANCED'}</Tag>
              </div>
              <p className="text-[0.84rem] text-ink-2">Live fulfillment allocation across active regional warehouses</p>
              <ul className="mt-3 flex-1 space-y-3">
                {d.nodes.map(n => (
                  <li key={n.name}>
                    <p className="flex justify-between gap-2 text-[0.8rem] font-semibold">
                      <span>{n.name}</span>
                      <span>
                        {n.pct}% cap ({n.note})
                      </span>
                    </p>
                    <div className="mt-1 h-1.5 rounded-full bg-muted">
                      <div className="h-full rounded-full" style={{width: `${n.pct}%`, background: n.pct > 85 ? 'var(--red)' : n.tone === 'orange' ? 'var(--brand)' : 'var(--blue)'}} />
                    </div>
                  </li>
                ))}
              </ul>
              <button onClick={() => setThrottle(true)} className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-soft font-semibold">
                <SlidersHorizontal size={16} /> Adjust Node Routing Throttles
              </button>
            </Box>
          </div>
        </>
      ) : null}

      {tab === 'sim' ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
          <Box className="space-y-4 p-5">
            <p className="text-[1.1rem] font-semibold">Simulate an order</p>
            <label className="block">
              <span className="mb-1.5 block text-[0.86rem] font-semibold">Delivery PIN</span>
              <input value={sim.pin} onChange={e => setSim({...sim, pin: e.target.value.replace(/\D/g, '').slice(0, 6)})} className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3 outline-none focus:border-brand" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[0.86rem] font-semibold">Consignment load (Tons)</span>
              <input type="number" min={0} step={0.1} value={sim.tons} onChange={e => setSim({...sim, tons: e.target.value})} className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3 outline-none focus:border-brand" />
            </label>
            {(
              [
                ['cold', 'Cold chain required (2°C – 8°C)'],
                ['stock', 'Primary node has full stock'],
              ] as const
            ).map(([k, l]) => (
              <label key={k} className="flex items-center justify-between gap-3 text-[0.9rem]">
                {l}
                <Toggle on={sim[k]} onChange={() => setSim({...sim, [k]: !sim[k]})} label={l} />
              </label>
            ))}
            <Button className="w-full" onClick={runSim}>
              <Play size={16} /> Run simulation
            </Button>
          </Box>
          <Box className="p-5">
            <p className="text-[1.1rem] font-semibold">Result</p>
            {simResult ? (
              <>
                <div className={cn('mt-3 rounded-xl p-4', simResult.rule ? 'bg-green-soft' : 'bg-amber-soft')}>
                  <p className="text-[0.8rem] font-semibold tracking-wider text-ink-2 uppercase">Routed to</p>
                  <p className="text-[1.2rem] font-bold">{simResult.rule ? simResult.rule.primary : 'Central WH (CW01)'}</p>
                  <p className="text-[0.86rem] text-ink-2">{simResult.rule ? `Matched “${simResult.rule.name}” · fallback ${simResult.rule.fallback}` : 'Zero-failure default node'}</p>
                </div>
                <ol className="mt-4 space-y-1.5 text-[0.86rem]">
                  {simResult.trace.map(t => (
                    <li key={t} className={cn('flex items-center gap-2', t.includes('MATCH') ? 'font-semibold text-green' : 'text-ink-2')}>
                      {t.includes('MATCH') ? <Check size={14} /> : <ArrowRight size={14} />} {t}
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <EmptyState title="Run a simulation" body="See which rule and node an order would be routed to." />
            )}
          </Box>
        </div>
      ) : null}

      {tab === 'fallback' ? (
        <Box className="overflow-hidden">
          <table className="w-full text-left text-[0.9rem]">
            <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
              <tr>
                <th className="px-5 py-3">When</th>
                <th className="px-3 py-3">Then</th>
                <th className="px-5 py-3">Fallback node</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {d.fallback.map(f => (
                <tr key={f.when}>
                  <td className="px-5 py-3.5 font-medium">{f.when}</td>
                  <td className="px-3 py-3.5 text-ink-2">{f.then}</td>
                  <td className="px-5 py-3.5">
                    <Tag tone="blue">{f.node}</Tag>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Box>
      ) : null}

      {tab === 'history' ? (
        <Box className="p-5">
          <ol className="relative space-y-4 border-l-2 border-line pl-5">
            {d.history.map(h => (
              <li key={`${h.at}${h.change}`} className="relative">
                <span className="absolute top-1.5 -left-[27px] size-3 rounded-full bg-brand ring-4 ring-surface" />
                <p className="font-semibold">{h.change}</p>
                <p className="text-[0.84rem] text-ink-2">
                  {h.at} · {h.by}
                </p>
              </li>
            ))}
          </ol>
        </Box>
      ) : null}

      <Modal open={!!edit} onClose={() => setEdit(null)} label="Routing rule" className="max-w-lg p-6">
        {edit ? (
          <>
            <p className="text-[1.15rem] font-semibold">{d.rules.some(r => r.id === edit.id) ? 'Edit rule' : 'Add rule'}</p>
            <div className="mt-4 space-y-3">
              {(
                [
                  ['name', 'Rule name'],
                  ['desc', 'Description'],
                  ['primary', 'Primary node'],
                  ['fallback', 'Fallback node'],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className="block">
                  <span className="mb-1 block text-[0.84rem] font-semibold">{l}</span>
                  <input value={edit[k]} onChange={e => setEdit({...edit, [k]: e.target.value})} className="h-10 w-full rounded-lg border border-line bg-surface-2 px-3 outline-none focus:border-brand" />
                </label>
              ))}
              <div>
                <span className="mb-1 block text-[0.84rem] font-semibold">Conditions (AND)</span>
                {edit.conditions.map((c, i) => (
                  <input key={i} value={c} placeholder="e.g. PIN: 500001 – 500099" onChange={e => setEdit({...edit, conditions: edit.conditions.map((x, j) => (j === i ? e.target.value : x))})} className="mb-2 h-10 w-full rounded-lg border border-line bg-surface-2 px-3 outline-none focus:border-brand" />
                ))}
                <button onClick={() => setEdit({...edit, conditions: [...edit.conditions, '']})} className="text-[0.84rem] font-semibold text-brand">
                  + Add condition
                </button>
              </div>
              <label className="flex items-center justify-between text-[0.9rem]">
                Cold chain rule
                <Toggle on={edit.cold} onChange={() => setEdit({...edit, cold: !edit.cold})} label="Cold chain" />
              </label>
              <label className="flex items-center justify-between text-[0.9rem]">
                <span className="inline-flex items-center gap-1.5">
                  <ToggleLeft size={16} /> Enabled
                </span>
                <Toggle on={edit.enabled} onChange={() => setEdit({...edit, enabled: !edit.enabled})} label="Enabled" />
              </label>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setEdit(null)}>
                Cancel
              </Button>
              <Button onClick={saveRule}>Save rule</Button>
            </div>
          </>
        ) : null}
      </Modal>
      <Modal open={throttle} onClose={() => setThrottle(false)} label="Node throttles" className="max-w-md p-6">
        <p className="text-[1.15rem] font-semibold">Node routing throttles</p>
        <p className="text-[0.86rem] text-ink-2">Cap how much of new demand each node may take.</p>
        <ul className="mt-4 space-y-4">
          {d.nodes.map((n, i) => (
            <li key={n.name}>
              <p className="flex justify-between text-[0.86rem] font-semibold">
                {n.name} <span>{n.pct}%</span>
              </p>
              <input type="range" min={0} max={100} value={n.pct} onChange={e => update(x => ({...x, nodes: x.nodes.map((y, j) => (j === i ? {...y, pct: Number(e.target.value)} : y))}))} className="w-full accent-[var(--brand)]" aria-label={`${n.name} throttle`} />
            </li>
          ))}
        </ul>
        <Button className="mt-5 w-full" onClick={() => (setThrottle(false), toast.success('Throttles saved'))}>
          Done
        </Button>
      </Modal>
      <Modal open={flow} onClose={() => setFlow(false)} label="Flow" className="max-w-xl p-6">
        <p className="text-[1.15rem] font-semibold">Flow architecture</p>
        <ol className="mt-4 space-y-2">
          {['Sales order validated', ...d.steps.map(s => `${s.title}: ${s.body}`), 'Pick list released to the selected node'].map((t, i) => (
            <li key={t} className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-2 text-[0.9rem]">
              <span className="grid size-6 place-items-center rounded-full bg-brand text-[0.74rem] font-bold text-white">{i + 1}</span> {t}
            </li>
          ))}
        </ol>
      </Modal>
    </div>
  );
}
