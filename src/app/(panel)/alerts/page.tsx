'use client';
import {useEffect, useMemo, useState} from 'react';
import {AlertTriangle, ArrowRight, CalendarX2, Download, Filter, MapPin, PackageX, Thermometer, Truck} from 'lucide-react';
import Link from 'next/link';
import {SubPageHeader} from '@/components/dashboard/Hero';
import {AssetImage} from '@/components/ui/AssetImage';
import {Badge, Card, EmptyState, ErrorState, PageSkeleton, PillTabs, Table, Td, Th} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {AlertRow, Severity} from '@/types';
import {MOCK_ALERT_TABS} from '@/constants/mockData';

const TYPE_ICON = {'Low Stock': PackageX, Expiry: CalendarX2, Temperature: Thermometer, Delayed: Truck, Exception: AlertTriangle} as const;
const TYPE_COLOR = {'Low Stock': 'text-brand-deep', Expiry: 'text-brand-deep', Temperature: 'text-red', Delayed: 'text-brand-deep', Exception: 'text-red'} as const;
const SEV: Record<Severity, {tone: 'grey' | 'orange' | 'red'; solid?: boolean}> = {Low: {tone: 'grey'}, Medium: {tone: 'orange'}, High: {tone: 'red'}, Critical: {tone: 'red', solid: true}};

export default function AlertsPage() {
  const res = useResource(warehouseRepository.alerts);
  const [tab, setTab] = useState<string>('all');
  const [sevFilter, setSevFilter] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const d = res.data;
  // Deep link: /alerts?tab=expiry (from reconciliation and other screens).
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab')?.toLowerCase();
    const hit = t ? MOCK_ALERT_TABS.find(x => x.id.toLowerCase() === t || x.label.toLowerCase() === t) : undefined;
    if (hit) setTab(hit.id);
  }, []);
  const rows = useMemo(() => (d?.alerts ?? []).filter(a => (tab === 'all' || a.type === tab) && (!sevFilter || a.severity === 'Critical' || a.severity === 'High')), [d, tab, sevFilter]);

  const act = (a: AlertRow) => {
    setDone(x => [...x, a.id]);
    toast.success(`${a.action} started`, `${a.title} · ${a.warehouse}`);
  };
  const exportCsv = () => {
    const csv = ['Type,Item,Detail,Warehouse,Severity,Raised', ...rows.map(r => [r.type, r.title, r.detail, r.warehouse, r.severity, r.raisedOn].map(v => `"${v.replace(/"/g, '""')}"`).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    const a = Object.assign(document.createElement('a'), {href: url, download: 'farmx-alerts.csv'});
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <SubPageHeader title="Alerts" count="46 Active" subtitle="Operational alerts, assignments and completed handoffs." />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <div className="rise space-y-5">
          <Card pad={false} className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-line p-3">
              <div className="min-w-0 flex-1">
                <PillTabs tabs={d.tabs} value={tab} onChange={setTab} />
              </div>
              <button onClick={() => setSevFilter(s => !s)} aria-pressed={sevFilter} aria-label="Show high and critical only" title="High & critical only" className={cn('grid size-9 place-items-center rounded-lg', sevFilter ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:bg-muted')}>
                <Filter size={17} />
              </button>
              <button onClick={exportCsv} aria-label="Download CSV" className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-muted">
                <Download size={17} />
              </button>
            </div>
            {rows.length ? (
              <Table
                head={
                  <tr>
                    <Th className="text-center">Alert type</Th>
                    <Th>Product / order</Th>
                    <Th>Warehouse</Th>
                    <Th className="text-center">Severity</Th>
                    <Th>Raised on</Th>
                    <Th className="text-center">Action</Th>
                  </tr>
                }>
                {rows.map(a => {
                  const I = TYPE_ICON[a.type];
                  const s = SEV[a.severity];
                  return (
                    <tr key={a.id} className="hover:bg-surface-2">
                      <Td>
                        <span className="flex items-center gap-2 font-medium">
                          <I size={17} className={TYPE_COLOR[a.type]} /> {a.type === 'Delayed' ? 'Delayed Order' : a.type}
                        </span>
                      </Td>
                      <Td className="max-w-[18rem]">
                        <p className="truncate font-semibold">{a.title}</p>
                        <p className={cn('line-clamp-2 text-[0.8rem]', a.red ? 'text-red' : 'text-ink-3')}>{a.detail}</p>
                      </Td>
                      <Td>
                        <span className={cn('inline-flex max-w-[13rem] items-center gap-1.5 truncate', a.inTransit && 'font-semibold text-blue')}>
                          {a.inTransit ? <Truck size={15} /> : <MapPin size={15} className="text-ink-3" />} <span className="truncate">{a.warehouse}</span>
                        </span>
                      </Td>
                      <Td className="text-center">
                        <Badge tone={s.tone} solid={s.solid}>
                          {a.severity}
                        </Badge>
                      </Td>
                      <Td className="whitespace-nowrap text-ink-2">{a.raisedOn}</Td>
                      <Td className="text-center">
                        {done.includes(a.id) ? (
                          <span className="text-[0.82rem] font-semibold text-green">In progress ✓</span>
                        ) : (
                          <button onClick={() => act(a)} className="inline-flex items-center gap-1 rounded-lg bg-blue-soft px-3 py-1.5 text-[0.84rem] font-semibold text-ink hover:brightness-95">
                            {a.action} <ArrowRight size={14} />
                          </button>
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </Table>
            ) : (
              <EmptyState title="No alerts here" body="Everything in this category is clear." />
            )}
          </Card>

          <Card>
            <div className="flex flex-col gap-4 rounded-2xl bg-red-soft p-5 sm:flex-row sm:items-center">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-red text-white">
                <AlertTriangle size={24} />
              </span>
              <div className="flex-1">
                <p className="text-[1.5rem] font-bold text-red">{d.gate.title}</p>
                <p className="text-[0.98rem]">{d.gate.subtitle}</p>
              </div>
              <Link href="/gate/shipments/SHP-2026-001" className="inline-flex h-11 items-center gap-2 rounded-full bg-surface px-5 font-semibold shadow-card hover:shadow-pop">
                View Documents <ArrowRight size={16} />
              </Link>
            </div>
            <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_minmax(0,380px)]">
              <div className="rounded-2xl border border-line p-5">
                <h3 className="mb-4 text-[1.2rem] font-bold">Alert Information</h3>
                <dl className="space-y-3 text-[0.95rem]">
                  {d.gate.info.map(i => (
                    <div key={i.label} className="flex justify-between gap-4">
                      <dt className="text-ink-3">{i.label}</dt>
                      <dd className={cn('text-right font-medium', i.red && 'text-red')}>{i.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="overflow-hidden rounded-2xl">
                <AssetImage name="truckPhoto" sizes="(max-width: 1024px) 100vw, 480px" className="h-full min-h-[220px] w-full object-cover" />
              </div>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
