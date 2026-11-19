'use client';
import {useMemo, useState} from 'react';
import {Download, Filter} from 'lucide-react';
import {AlertsSwitch} from '@/components/dashboard/AlertsSwitch';
import {SubPageHeader} from '@/components/dashboard/Hero';
import {OrdersTable} from '@/components/dashboard/OrdersTable';
import {Card, EmptyState, ErrorState, PageSkeleton, PillTabs} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';

export default function OrderAlertsPage() {
  const res = useResource(warehouseRepository.orders);
  const [tab, setTab] = useState<string>('all');
  const d = res.data;
  const rows = useMemo(() => (d?.orders ?? []).filter(o => tab === 'all' || o.status === tab), [d, tab]);
  return (
    <>
      <SubPageHeader title="Alerts" count="46 Active" subtitle="Operational alerts, assignments and completed handoffs." />
      <AlertsSwitch />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <Card pad={false} className="rise overflow-hidden">
          <div className="flex items-center gap-3 border-b border-line p-3">
            <div className="min-w-0 flex-1">
              <PillTabs tabs={d.tabs} value={tab} onChange={setTab} />
            </div>
            <button onClick={() => toast.info('Filters', 'Filter by warehouse from the top bar.')} aria-label="Filters" className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-muted">
              <Filter size={17} />
            </button>
            <button onClick={() => toast.success('Export queued', `${rows.length} orders`)} aria-label="Download" className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-muted">
              <Download size={17} />
            </button>
          </div>
          {rows.length ? <OrdersTable orders={rows} note={d.note} /> : <EmptyState title="No orders in this stage" />}
        </Card>
      )}
    </>
  );
}
