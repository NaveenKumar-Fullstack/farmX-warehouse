'use client';
import {useLoad} from '@/api/useOp';
import {AlertsPanel} from '@/components/dashboard/AlertsPanel';
import {SubPageHeader} from '@/components/dashboard/Hero';
import {nf, useDashScope} from '@/components/dashboard/useDash';
import {ORDER_ALERT_TYPES, dashboardRepository as R} from '@/repositories/dashboard.repository';

/**
 * Order alerts: the alerts list limited to the order-related types (delayed shipments,
 * re-delivery, invoice). The backend has no ORDER alert type; this mapping was agreed in Prompt 01.
 */
export default function OrderAlertsPage() {
  const {warehouseId} = useDashScope();
  const counts = useLoad(sig => R.alertCounts({warehouseId}, {signal: sig}), [warehouseId]);
  const live = counts.data ? ORDER_ALERT_TYPES.reduce((n, t) => n + (counts.data?.byType[t] ?? 0), 0) : null;
  return (
    <>
      <SubPageHeader title="Order Alerts" count={live === null ? undefined : `${nf(live)} live`} subtitle="Delayed dispatches, re-deliveries and invoice problems for the selected warehouse." />
      <div className="rise">
        <AlertsPanel types={ORDER_ALERT_TYPES} title="Order alerts" />
      </div>
    </>
  );
}
