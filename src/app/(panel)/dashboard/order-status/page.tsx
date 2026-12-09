'use client';
import Link from 'next/link';
import {ArrowUpRight, Check} from 'lucide-react';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {Chip, FLink, IconStat, Panel} from '@/components/dashboard/DashKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {commandRepository} from '@/repositories/command.repository';

export default function OrderStatusPage() {
  const res = useResource(commandRepository.orderStatus);
  const d = res.data;
  return (
    <>
      <DashHero title="Order Status" subtitle="Real-time warehouse stock, orders, activities and next actions." onRefresh={res.retry} />
      <DashTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <div className="rise space-y-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {d.kpis.map(k => (
              <IconStat key={k.id} label={k.label} value={k.value} icon={k.icon} color={k.color} />
            ))}
          </div>

          <Panel className="p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[1.07rem] font-semibold">Orders synced from ERP</h3>
              <FLink href="/dashboard/orders" variant="maroon" className="h-[34px] rounded-[10px] text-[0.8rem]">
                View fulfilment
              </FLink>
            </div>
            <div className="thin-scroll mt-5 overflow-x-auto">
              <table className="w-full min-w-[820px] text-left">
                <thead className="bg-table-head text-[0.72rem] font-semibold text-ink-2">
                  <tr>
                    <th className="px-2.5 py-3">ERP Order</th>
                    <th className="px-2.5 py-3">Customer / PIN</th>
                    <th className="px-2.5 py-3">Payment</th>
                    <th className="px-2.5 py-3">Allocated warehouse</th>
                    <th className="px-2.5 py-3">Stage</th>
                    <th className="px-2.5 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="text-[0.88rem] [&>tr]:border-b [&>tr]:border-line">
                  {d.orders.map(o => (
                    <tr key={o.id}>
                      <td className="px-2.5 py-3">
                        <p className="font-semibold">{o.id}</p>
                        <p className="text-[0.8rem] text-ink-3">{o.tag}</p>
                      </td>
                      <td className="px-2.5 py-3">
                        <p className="text-ink-2">{o.customer}</p>
                        <p className="text-[0.78rem] text-ink-3">{o.pin}</p>
                      </td>
                      <td className="px-2.5 py-3">
                        <Chip tone="green" className="text-[0.76rem]">
                          {o.payment} <Check size={12} strokeWidth={3} />
                        </Chip>
                      </td>
                      <td className="px-2.5 py-3 text-ink-2">{o.warehouse}</td>
                      <td className="px-2.5 py-3">
                        <Chip tone={o.tone} className="text-[0.76rem]">
                          {o.stage}
                        </Chip>
                      </td>
                      <td className="px-2.5 py-3">
                        <Link href={`/orders?q=${o.id}`} className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-3.5 text-[0.76rem] font-semibold shadow-card hover:border-line-strong">
                          Open order <ArrowUpRight size={12} strokeWidth={2.6} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
