'use client';
/** Operational alerts (01.09): server filters, Load more, CSV export, detail drawer with Acknowledge. */
import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {Bell, Download} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {panelLink} from '@/lib/panelLink';
import {ALERT_TYPES, dashboardRepository as R, type AlertFilter, type AlertSeverity, type AlertType, type WmsAlert} from '@/repositories/dashboard.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';
import {Pager} from '../ui/ApiStates';
import {Dropdown} from '../ui/Dropdown';
import {Chip, Drawer, DrawerRow, FBtn, Panel} from './DashKit';
import {Block, ago, label, timeText, useDashScope} from './useDash';
import {useWrite} from './useWrite';

export const SEV_TONE: Record<AlertSeverity, StatusTone> = {CRITICAL: 'red', HIGH: 'orange', MEDIUM: 'amber', LOW: 'blue'};
const STATUS_TABS = [
  {id: 'live', label: 'Open & acknowledged'},
  {id: 'OPEN', label: 'Open'},
  {id: 'ACKNOWLEDGED', label: 'Acknowledged'},
  {id: 'RESOLVED', label: 'Resolved (date range)'},
] as const;
type StatusTab = (typeof STATUS_TABS)[number]['id'];

const Th = ({children, className}: {children?: ReactNode; className?: string}) => <th className={cn('px-4 py-5 font-semibold whitespace-nowrap', className)}>{children}</th>;
const Td = ({children, className}: {children?: ReactNode; className?: string}) => <td className={cn('px-4 py-4', className)}>{children}</td>;

export function AlertsPanel({types, title = 'Operational Alerts', severity: initialSeverity = 'all'}: {types?: readonly AlertType[]; title?: string; severity?: AlertSeverity | 'all'}) {
  const {warehouseId, period} = useDashScope();
  const can = useCan();
  const typeChoices = types ?? ALERT_TYPES;
  const [status, setStatus] = useState<StatusTab>('live');
  const [type, setType] = useState<AlertType | 'all'>('all');
  const [severity, setSeverity] = useState<AlertSeverity | 'all'>(initialSeverity);
  const [rows, setRows] = useState<WmsAlert[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState<WmsAlert | null>(null);
  const [tick, setTick] = useState(0);
  const ack = useWrite();

  const filter: AlertFilter = {
    warehouseId,
    status: status === 'live' ? ['OPEN', 'ACKNOWLEDGED'] : [status],
    type: type === 'all' ? (types ? [...types] : undefined) : [type],
    ...(severity === 'all' ? {} : {severity}),
    ...(status === 'RESOLVED' ? {from: period.from, to: period.to} : {}),
  };
  const list = useLoad(
    async sig => {
      const p = await R.alerts(filter, undefined, {signal: sig});
      setRows(p.items);
      setCursor(p.meta.nextCursor ?? null);
      return p;
    },
    [warehouseId, status, type, severity, period.from, period.to, tick],
  );
  const loadMore = async () => {
    if (!cursor) return;
    setMore(true);
    try {
      const p = await R.alerts(filter, cursor);
      setRows(r => [...r, ...p.items]);
      setCursor(p.meta.nextCursor ?? null);
    } catch (e) {
      toast.error('Could not load more', errorMessage(e));
    } finally {
      setMore(false);
    }
  };
  const exportCsv = async () => {
    try {
      saveFile(await R.alertsCsv(filter), 'farmx-alerts.csv');
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    }
  };
  const acknowledge = async (a: WmsAlert) => {
    const r = await ack.run(key => R.acknowledgeAlert(a.id, key), {success: 'Alert acknowledged', reload: () => setTick(t => t + 1)});
    if (r) {
      setRows(x => x.map(y => (y.id === r.id ? r : y)));
      setOpen(r);
    }
  };

  return (
    <Panel className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="flex flex-1 items-center gap-3 text-[1.3rem] font-semibold">
          <Bell size={20} /> {title}
        </h3>
        <Dropdown value={status} onChange={setStatus} ariaLabel="Alert status" align="right" className="h-[46px] min-w-[9.5rem] justify-between px-4 text-[1.07rem]" options={STATUS_TABS} />
        <Dropdown value={type} onChange={setType} ariaLabel="Alert type" align="right" className="h-[46px] min-w-[9.5rem] justify-between px-4 text-[1.07rem]" options={[{id: 'all' as const, label: 'All types'}, ...typeChoices.map(t => ({id: t, label: label(t)}))]} />
        <Dropdown
          value={severity}
          onChange={setSeverity}
          ariaLabel="Severity"
          align="right"
          className="h-[46px] min-w-[9.5rem] justify-between px-4 text-[1.07rem]"
          options={[{id: 'all' as const, label: 'All severities'}, ...(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map(s => ({id: s, label: label(s)}))]}
        />
        <button onClick={exportCsv} aria-label="Download CSV" title="Download CSV" className="grid size-[46px] place-items-center rounded-xl border border-line text-ink-2 hover:border-line-strong">
          <Download size={17} />
        </button>
      </div>
      {status === 'RESOLVED' ? <p className="mt-3 text-[0.86rem] text-ink-3">Resolved alerts use the date range in the header (at most 92 days).</p> : null}
      <Block s={list} h="h-56" className="mt-5">
        {() => (
          <div className="thin-scroll mt-5 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[820px] text-left">
              <thead className="bg-surface-2 text-[0.9rem] tracking-[0.06em] text-ink-2 uppercase">
                <tr>
                  <Th>Alert</Th>
                  <Th>Product / Order</Th>
                  <Th>Warehouse</Th>
                  <Th>Severity</Th>
                  <Th>Raised</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody className="text-[1.07rem] [&>tr]:border-t [&>tr]:border-line">
                {rows.map(a => (
                  <tr key={a.id} className={cn(a.status !== 'OPEN' && 'opacity-60')}>
                    <Td className="font-semibold">{label(a.type)}</Td>
                    <Td className="text-ink-2">
                      {a.subject.label}
                      <span className="block text-[0.82rem] text-ink-3">{a.detail}</span>
                    </Td>
                    <Td className="text-ink-2">{a.warehouse.code ?? a.warehouse.name ?? '—'}</Td>
                    <Td>
                      <Chip tone={SEV_TONE[a.severity]} className="rounded-md px-2 text-[0.92rem] font-medium">
                        {label(a.severity)}
                      </Chip>
                    </Td>
                    <Td>
                      <Chip tone="amber" className="text-[0.88rem]">
                        {ago(a.raisedAt)}
                      </Chip>
                    </Td>
                    <Td className="text-right">
                      <button onClick={() => setOpen(a)} className="text-[1.07rem] font-semibold text-maroon-ink hover:underline">
                        {a.status === 'OPEN' ? 'View' : label(a.status)}
                      </button>
                    </Td>
                  </tr>
                ))}
                {!rows.length ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-ink-3">
                      No alerts match these filters.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </Block>
      <Pager meta={{nextCursor: cursor, limit: 20}} page={1} limit={20} onLoadMore={loadMore} loading={more} />

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? `${label(open.type)} alert` : ''}>
        {open ? (
          <>
            <DrawerRow>
              {open.subject.label} — {open.detail}
            </DrawerRow>
            <DrawerRow>{open.warehouse.name ?? open.warehouse.code ?? '—'}</DrawerRow>
            <DrawerRow>Raised {timeText(open.raisedAt)}</DrawerRow>
            {open.acknowledgedAt ? <DrawerRow>Acknowledged {timeText(open.acknowledgedAt)}</DrawerRow> : null}
            <div className="flex gap-2 border-b border-line py-5">
              <Chip tone={SEV_TONE[open.severity]}>{label(open.severity)}</Chip>
              <Chip>{label(open.status)}</Chip>
            </div>
            <p className="mt-5 text-[0.95rem] text-ink-2">An alert stays live until its condition clears; acknowledging records that you have seen it.</p>
            <div className="mt-4 flex flex-col gap-3">
              {open.status === 'OPEN' && can('inventory.exception_raise') ? (
                <FBtn variant="maroon" className="h-12 text-[1.07rem]" disabled={ack.busy} onClick={() => void acknowledge(open)}>
                  {ack.busy ? 'Acknowledging…' : 'Acknowledge alert'}
                </FBtn>
              ) : null}
              {open.action?.deepLink ? (
                <Link href={panelLink(open.action.deepLink)} className="flex h-12 items-center justify-center rounded-xl border border-line bg-surface text-[1.07rem] font-semibold hover:border-line-strong">
                  {open.action.label}
                </Link>
              ) : null}
            </div>
          </>
        ) : null}
      </Drawer>
    </Panel>
  );
}
