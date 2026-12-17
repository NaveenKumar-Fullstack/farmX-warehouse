'use client';
import {useEffect, useState} from 'react';
import {AlarmClockOff, Filter, SlidersHorizontal} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Donut} from '@/components/charts';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {OwnershipCards} from '@/components/dashboard/OwnershipCards';
import {Block, money, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {ComingSoon, Pager} from '@/components/ui/ApiStates';
import {Badge, Card, CardHeader, Progress, Table, Td, Th, TONE_BG, TONE_HEX} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {dashboardRepository as R, type OwnerType, type OwnershipVendor} from '@/repositories/dashboard.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

const MIX_TONE: Record<OwnerType, StatusTone> = {FARMX: 'blue', SOR: 'purple', JIT: 'amber'};
const RISK_TONE: Record<string, StatusTone> = {HIGH: 'red', MEDIUM: 'amber', LOW: 'blue', NONE: 'green'};
const bucketTone = (fromDays: number): StatusTone => (fromDays >= 90 ? 'red' : fromDays >= 60 ? 'amber' : 'green');
const bucketLabel = (b: {fromDays: number; toDays: number | null}) => (b.toDays === null ? `${b.fromDays}+ days` : `${b.fromDays}–${b.toDays} days`);

export default function OwnershipPage() {
  const {warehouseId} = useDashScope();
  const [tick, setTick] = useState(0);
  const [owner, setOwner] = useState<'SOR' | 'JIT'>('SOR');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<OwnershipVendor[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const kpis = useLoad(sig => R.ownershipKpis({warehouseId}, {signal: sig}), [warehouseId, tick]);
  const ageing = useLoad(sig => R.ownershipAgeing({warehouseId, owner: 'SOR'}, {signal: sig}), [warehouseId, tick]);
  const vendors = useLoad(
    async sig => {
      const p = await R.ownershipVendors({warehouseId, owner, ...(query ? {q: query} : {})}, undefined, {signal: sig});
      setRows(p.items);
      setCursor(p.meta.nextCursor ?? null);
      return p;
    },
    [warehouseId, owner, query, tick],
  );
  const loadMore = async () => {
    if (!cursor) return;
    setMore(true);
    try {
      const p = await R.ownershipVendors({warehouseId, owner, ...(query ? {q: query} : {})}, cursor);
      setRows(r => [...r, ...p.items]);
      setCursor(p.meta.nextCursor ?? null);
    } catch (e) {
      toast.error('Could not load more', errorMessage(e));
    } finally {
      setMore(false);
    }
  };

  return (
    <>
      <DashHero title="Ownership (SOR / Purchase)" subtitle="Sale-or-return and purchased stock, consignment ageing and vendor settlement." onRefresh={() => setTick(t => t + 1)} />
      <DashTabs />
      <div className="rise space-y-5">
        <Block s={kpis} h="h-40">
          {k => <OwnershipCards kpis={k} />}
        </Block>

        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader
              title="Ownership Mix"
              subtitle="Inventory share by custody title"
              action={
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-[0.78rem] font-medium text-ink-2">
                  <SlidersHorizontal size={13} />
                  {kpis.data?.valueBasis ?? 'Aggregated'}
                </span>
              }
            />
            <Block s={kpis} h="h-48">
              {k => {
                const slices = (['FARMX', 'SOR', 'JIT'] as const).map(o => ({label: k[o].label, value: k[o].onHand, tone: MIX_TONE[o], sub: money(k[o].value)}));
                const total = slices.reduce((s, x) => s + x.value, 0);
                return (
                  <>
                    <div className="flex flex-col items-center gap-6 sm:flex-row">
                      <Donut slices={slices} center={nf(total)} sub="TOTAL STOCK" size={180} thickness={26} />
                      <ul className="w-full space-y-3">
                        {(['FARMX', 'SOR', 'JIT'] as const).map(o => (
                          <li key={o} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
                            <span className={cn('size-3 rounded-full', TONE_BG[MIX_TONE[o]])} />
                            <span className="min-w-0 flex-1">
                              <span className="block font-semibold">{k[o].label}</span>
                              <span className="text-[0.76rem] text-ink-3">{money(k[o].value)}</span>
                            </span>
                            <span className="text-right">
                              <b className="block">{pctText(k[o].pctOfTotal)}</b>
                              <span className="text-[0.74rem] text-ink-3">
                                {nf(k[o].onHand)} {k.unit}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="mt-5 grid grid-cols-2 gap-3 text-[0.84rem]">
                      <div className="rounded-xl bg-surface-2 p-3">
                        <p className="text-ink-3">Title pending</p>
                        <p className="font-semibold">
                          {nf(k.titlePending.units)} {k.unit} · {money(k.titlePending.value)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-surface-2 p-3">
                        <p className="text-ink-3">Ageing risk</p>
                        <p className="font-semibold">
                          {nf(k.ageingRisk.units)} {k.unit} · {money(k.ageingRisk.value)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-[0.78rem] text-ink-3">{k.note}</p>
                  </>
                );
              }}
            </Block>
          </Card>
          <Card>
            <CardHeader
              title="Ageing & Return"
              subtitle="SOR stock by days in custody"
              action={
                ageing.data?.returnDue ? (
                  <Badge tone="red">
                    <AlarmClockOff size={13} />
                    {nf(ageing.data.returnDue.units)} return due
                  </Badge>
                ) : null
              }
            />
            <Block s={ageing} h="h-48">
              {a => (
                <>
                  <div className="space-y-3">
                    {a.buckets.map(b => {
                      const tone = bucketTone(b.fromDays);
                      return (
                        <div key={b.key} className={cn('rounded-xl p-3', tone === 'red' ? 'bg-red-soft' : 'bg-surface-2')}>
                          <div className="flex flex-wrap items-center gap-2 text-[0.88rem]">
                            <span className="size-2 rounded-full" style={{background: TONE_HEX[tone]}} />
                            <b className={tone === 'red' ? 'text-red' : ''}>{bucketLabel(b)}</b>
                            <span className="text-[0.78rem] text-ink-3">
                              {nf(b.skus)} SKUs · {money(b.value)}
                            </span>
                            <b className={cn('ml-auto', tone === 'red' && 'text-red')}>{nf(b.units)} units</b>
                          </div>
                          <Progress value={b.sharePct ?? 0} color={TONE_HEX[tone]} className="mt-2.5 h-1.5" />
                        </div>
                      );
                    })}
                  </div>
                  {a.returnDue ? (
                    <p className="mt-4 text-[0.82rem] text-ink-2">
                      Return due after {a.returnDue.afterDays} days ({a.returnDue.basis}): {nf(a.returnDue.units)} units · {money(a.returnDue.value)}
                    </p>
                  ) : null}
                  <p className="mt-2 flex items-center gap-2 text-[0.82rem] text-ink-3">
                    Return consignment (RTV) <ComingSoon />
                  </p>
                </>
              )}
            </Block>
          </Card>
        </div>

        <Card pad={false} className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 card-pad">
            <div className="min-w-0 flex-1">
              <h3 className="text-[1.15rem] font-semibold">Ownership by Vendor</h3>
              <p className="text-[0.86rem] text-ink-3">Vendor-owned stock liability and ageing</p>
            </div>
            <div className="flex rounded-xl border border-line p-1">
              {(['SOR', 'JIT'] as const).map(o => (
                <button key={o} onClick={() => setOwner(o)} aria-pressed={owner === o} className={cn('h-8 rounded-lg px-3 text-[0.86rem] font-semibold', owner === o ? 'bg-maroon text-white' : 'text-ink-2')}>
                  {o}
                </button>
              ))}
            </div>
            <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 sm:w-72">
              <Filter size={15} className="text-ink-3" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Filter vendor name, code or GSTIN" aria-label="Filter vendors" className="min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none" />
            </label>
          </div>
          <Block s={vendors} h="h-48">
            {() => (
              <Table
                head={
                  <tr>
                    <Th>Vendor entity</Th>
                    <Th className="text-right">Active SKUs</Th>
                    <Th className="text-right">Units</Th>
                    <Th className="text-right">Stock value</Th>
                    <Th className="text-right">Ageing &gt; 60 days</Th>
                    <Th className="text-right">Return due</Th>
                    <Th className="text-center">Risk</Th>
                  </tr>
                }>
                {rows.map(v => (
                  <tr key={v.vendor.id ?? v.vendor.name ?? 'unknown'} className={cn(v.risk === 'HIGH' ? 'bg-red-soft/50' : 'hover:bg-surface-2')}>
                    <Td>
                      <p className="text-[0.98rem] font-medium">{v.vendor.name ?? 'Unknown vendor'}</p>
                      <p className="text-[0.78rem] text-ink-3">
                        {v.vendor.code ?? '—'}
                        {v.vendor.gstin ? ` • GSTIN ${v.vendor.gstin}` : ''}
                      </p>
                    </Td>
                    <Td className="text-right">{nf(v.activeSkus)}</Td>
                    <Td className="text-right">{nf(v.units)}</Td>
                    <Td className="text-right">{money(v.value)}</Td>
                    <Td className="text-right">{nf(v.ageingOver60)}</Td>
                    <Td className="text-right">{v.returnDue ? <Badge tone="red">{nf(v.returnDue)}</Badge> : <span className="text-ink-3">—</span>}</Td>
                    <Td className="text-center">{v.risk ? <Badge tone={RISK_TONE[v.risk] ?? 'grey'}>{v.risk === 'NONE' ? 'None' : v.risk.charAt(0) + v.risk.slice(1).toLowerCase()}</Badge> : '—'}</Td>
                  </tr>
                ))}
                {!rows.length ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-ink-3">
                      No vendor-owned stock{query ? ' matches this filter' : ''}.
                    </td>
                  </tr>
                ) : null}
              </Table>
            )}
          </Block>
          <div className="px-5 pb-4">
            <Pager meta={{nextCursor: cursor, limit: 20}} page={1} limit={20} onLoadMore={loadMore} loading={more} />
          </div>
        </Card>
      </div>
    </>
  );
}
