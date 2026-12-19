'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {Check, ChevronDown, Plus, Search} from 'lucide-react';
import {type FlowConfig, GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {NeedWarehouse} from '@/components/team/TeamKit';
import {useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {ApiErrorState, ComingSoon, Pager} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {useLoad} from '@/api/useOp';
import {useKeyset} from '@/api/useKeyset';
import {cn} from '@/lib/hooks';
import {qrRepository} from '@/repositories/qr.repository';
import {qualityRepository} from '@/repositories/quality.repository';
import {setupRepository, TEMP_LABEL, TYPE_LABEL, type WarehouseStatus, type WarehouseType} from '@/repositories/setup.repository';
import {setupFlowRepository, type FleetRow, type IntegrationState, type NotifChannel, type NotifPref} from '@/repositories/setup-flow.repository';
import {stockRepository} from '@/repositories/stock.repository';
import {teamRepository} from '@/repositories/team.repository';
import {vendorRepository} from '@/repositories/ledger.repository';
import {useScope} from '@/store';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

/** Figma "Warehouse Setup" guided flow (14 / 1 – 12). Step 2 (/setup/storage) is the Warehouses Setup dashboard. */
export const SETUP_FLOW: FlowConfig = {
  module: 'Warehouse Setup',
  num: '14',
  base: '/setup',
  steps: [
    {slug: '', label: 'All Warehouses', code: 'W2.01-W2.04'},
    {slug: 'storage', label: 'Storage / Dock Configuration', code: 'W22.01-W22.02'},
    {slug: 'sku', label: 'SKU & Vendor Master - View', code: 'W22.03-W22.04'},
    {slug: 'logistics', label: 'Logistics / Bin Master', code: 'W22.05-W22.06'},
    {slug: 'reasons', label: 'Reason Codes / Numbering', code: 'W22.07-W22.08'},
    {slug: 'labels', label: 'Labels / Printers / Devices', code: 'W22.09-W22.10'},
    {slug: 'users', label: 'Users & Permissions - View', code: 'W23.01-W23.02'},
    {slug: 'approvals', label: 'Approval Rules - View', code: 'W23.03-W23.04'},
    {slug: 'audit', label: 'Audit Log', code: 'W23.05'},
    {slug: 'notifications', label: 'Notifications & Language', code: 'W23.07-W23.08'},
    {slug: 'system', label: 'System / Offline Status', code: 'W23.09'},
    {slug: 'integrations', label: 'Integration Status', code: 'W25.01-W25.07'},
  ],
  prevOut: {label: 'Pending Approval Requests', href: '/team/approvals'},
  nextOut: null,
};

const humanize = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');
const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—');
const kg = (v: string | null) => (v === null ? '—' : `${Math.round(Number(v)).toLocaleString('en-IN')} kg`);
const field = 'h-10 rounded-xl border border-line bg-surface px-3 text-[0.84rem] outline-none focus:border-brand';

function Box<T>({res, children}: {res: {status: string; data?: T; error?: unknown; retry: () => void}; children: (d: T) => React.ReactNode}) {
  if (res.status === 'error' && res.data === undefined) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (res.data === undefined) return <PageSkeleton />;
  return <>{children(res.data)}</>;
}
function Empty({cols, text}: {cols: number; text: string}) {
  return (
    <tr>
      <td colSpan={cols} className="py-6 text-center text-[0.82rem] text-ink-3">
        {text}
      </td>
    </tr>
  );
}

/* ---------------- 14 / 1 All Warehouses ---------------- */
const STATUS_TONE: Record<WarehouseStatus, StatusTone> = {SETUP: 'orange', ACTIVE: 'green', LIMITED: 'amber', INACTIVE: 'grey'};
export function AllWarehousesScreen() {
  const can = useCan();
  const router = useRouter();
  const setWarehouse = useScope(x => x.setWarehouse);
  const [q, setQ] = useState('');
  const [type, setType] = useState<WarehouseType | ''>('');
  const [status, setStatus] = useState<WarehouseStatus | ''>('');
  const query = q.trim() || undefined;
  const list = useKeyset((cursor, sig) => setupRepository.list({q: query, ...(type ? {type} : {}), ...(status ? {status} : {})}, cursor, {signal: sig}), [query, type, status]);
  const sum = useLoad(sig => setupRepository.summary({signal: sig}), []);
  const s = sum.data;
  return (
    <GFPage cfg={SETUP_FLOW} slug="" section="All Warehouses" sectionSub="Mother warehouses and depots, their status and setup progress.">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ['Warehouses', s?.total],
          ['Active', s?.byStatus.ACTIVE],
          ['In setup', s?.byStatus.SETUP],
          ['Limited / inactive', s ? s.byStatus.LIMITED + s.byStatus.INACTIVE : undefined],
          ['Capacity used', s ? (s.capacityUsedPct === null ? '—' : `${s.capacityUsedPct}%`) : undefined],
        ].map(([l, v]) => (
          <div key={String(l)} className="rounded-2xl border border-line bg-surface p-3.5 shadow-card">
            <p className="text-[0.76rem] text-ink-3">{l}</p>
            <p className="text-[1.35rem] font-bold">{v ?? '—'}</p>
          </div>
        ))}
      </div>
      <GFCard
        title="Warehouse list"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
              <input aria-label="Search warehouses" value={q} onChange={e => setQ(e.target.value)} placeholder="Code, name or city" className={cn(field, 'w-[180px] pl-8')} />
            </label>
            <select aria-label="Type" value={type} onChange={e => setType(e.target.value as WarehouseType | '')} className={field}>
              <option value="">All types</option>
              <option value="MOTHER">Mother</option>
              <option value="DEPOT">Depot</option>
            </select>
            <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value as WarehouseStatus | '')} className={field}>
              <option value="">All statuses</option>
              {(['SETUP', 'ACTIVE', 'LIMITED', 'INACTIVE'] as const).map(x => (
                <option key={x} value={x}>
                  {humanize(x)}
                </option>
              ))}
            </select>
            {can('warehouse.create') ? (
              <Link href="/setup/add" className={cn(orangeBtn, 'inline-flex items-center gap-1.5 px-4')}>
                <Plus size={15} /> Add warehouse
              </Link>
            ) : null}
          </div>
        }>
        {list.status === 'error' && !list.items.length ? (
          <ApiErrorState error={list.error} onRetry={list.retry} />
        ) : list.status === 'loading' && !list.items.length ? (
          <PageSkeleton />
        ) : (
          <>
            <RTable head={['Warehouse', 'Type', 'City / state', 'Manager', 'Capacity', 'Setup', 'Status', '']}>
              {list.items.map(w => (
                <tr key={w.id}>
                  <RTd>
                    <b>{w.name}</b>
                    <p className="text-[0.7rem] text-ink-3">{w.code}</p>
                  </RTd>
                  <RTd>{TYPE_LABEL[w.type]}</RTd>
                  <RTd>
                    {w.city}
                    {w.stateName ? `, ${w.stateName}` : ''}
                  </RTd>
                  <RTd>{w.manager?.fullName ?? '—'}</RTd>
                  <RTd>{kg(w.capacityKg)}</RTd>
                  <RTd>
                    {w.setup.done}/{w.setup.total}
                    {w.reviewPending ? <p className="text-[0.7rem] text-amber">Imported data to confirm</p> : null}
                  </RTd>
                  <RTd>
                    <Tag tone={STATUS_TONE[w.status]}>{humanize(w.status)}</Tag>
                  </RTd>
                  <RTd>
                    {w.status === 'SETUP' && can('warehouse.configure') ? <SmallBtn href={`/setup/add?id=${w.id}`}>Continue setup</SmallBtn> : <SmallBtn onClick={() => (setWarehouse(w.id), router.push('/setup/storage'))}>Configure</SmallBtn>}
                  </RTd>
                </tr>
              ))}
              {!list.items.length ? <Empty cols={8} text="No warehouses match." /> : null}
            </RTable>
            {list.next ? (
              <button type="button" disabled={list.status === 'loading'} onClick={list.loadMore} className="mt-3 w-full rounded-xl border border-line py-2 text-[0.82rem] font-semibold text-ink-2 hover:border-brand hover:text-brand">
                {list.status === 'loading' ? 'Loading…' : 'Load more'}
              </button>
            ) : null}
          </>
        )}
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 14 / 3 – 5 master data ---------------- */
const fleetName = (r: FleetRow) => String(r.name ?? r.regNo ?? r.code ?? r.id);
const fleetCode = (r: FleetRow) => String(r.code ?? r.regNo ?? '—');
const fleetKind = (r: FleetRow) => String(r.type ?? r.vehicleClass ?? r.corridorName ?? '—');
const fleetStatus = (r: FleetRow) => String(r.availability ?? r.status ?? (r.active === false ? 'INACTIVE' : r.active === true ? 'ACTIVE' : '—'));

function SkuMaster() {
  const {warehouseId} = useDashScope();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const text = q.trim().length >= 2 ? q.trim() : undefined;
  const products = useLoad(sig => stockRepository.products({q: text, warehouseId, sort: 'name'}, page, limit, {signal: sig}), [text, warehouseId, page, limit]);
  const vendors = useKeyset((cursor, sig) => vendorRepository.list({}, cursor, {signal: sig}), []);
  return (
    <>
      <GFCard
        title="SKU master"
        action={
          <input
            aria-label="Search SKUs"
            value={q}
            onChange={e => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="SKU or name"
            className={cn(field, 'w-[180px]')}
          />
        }>
        <Box res={products}>
          {d => (
            <>
              <RTable head={['SKU', 'Name', 'Brand', 'Pack', 'Available', 'Reorder level']}>
                {d.items.map(p => (
                  <tr key={p.variantId}>
                    <RTd>{p.sku}</RTd>
                    <RTd>{p.name}</RTd>
                    <RTd>{p.brandName ?? '—'}</RTd>
                    <RTd>{p.packLabel}</RTd>
                    <RTd>{p.available}</RTd>
                    <RTd>{p.reorderLevel}</RTd>
                  </tr>
                ))}
                {!d.items.length ? <Empty cols={6} text="No SKUs match." /> : null}
              </RTable>
              <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} sizes={[20, 50, 100]} />
            </>
          )}
        </Box>
      </GFCard>
      <GFCard title="Vendor master">
        {vendors.status === 'error' && !vendors.items.length ? (
          <ApiErrorState error={vendors.error} onRetry={vendors.retry} />
        ) : (
          <>
            <RTable head={['Code', 'Name', 'GSTIN', 'Phone', 'Ownership']}>
              {vendors.items.map(v => (
                <tr key={v.id}>
                  <RTd>{v.code}</RTd>
                  <RTd>{v.name}</RTd>
                  <RTd>{v.gstin ?? '—'}</RTd>
                  <RTd>{v.phone ?? '—'}</RTd>
                  <RTd>{humanize(v.ownership)}</RTd>
                </tr>
              ))}
              {vendors.status !== 'loading' && !vendors.items.length ? <Empty cols={5} text="No vendors." /> : null}
            </RTable>
            {vendors.next ? (
              <button type="button" onClick={vendors.loadMore} className="mt-3 w-full rounded-xl border border-line py-2 text-[0.82rem] font-semibold text-ink-2 hover:border-brand">
                Load more
              </button>
            ) : null}
          </>
        )}
      </GFCard>
    </>
  );
}
function FleetCard({title, res}: {title: string; res: {status: string; data?: FleetRow[]; error?: unknown; retry: () => void}}) {
  return (
    <GFCard title={title}>
      <Box res={res}>
        {rows => (
          <RTable head={['Code', 'Name', 'Class / type', 'Status']}>
            {rows.map(r => (
              <tr key={String(r.id)}>
                <RTd>{fleetCode(r)}</RTd>
                <RTd>{fleetName(r)}</RTd>
                <RTd>{humanize(fleetKind(r))}</RTd>
                <RTd>
                  <Tag>{humanize(fleetStatus(r))}</Tag>
                </RTd>
              </tr>
            ))}
            {!rows.length ? <Empty cols={4} text="None yet." /> : null}
          </RTable>
        )}
      </Box>
    </GFCard>
  );
}
function LogisticsMaster() {
  const {warehouseId} = useDashScope();
  const carriers = useLoad(sig => setupFlowRepository.carriers({signal: sig}), []);
  const vehicles = useLoad(sig => setupFlowRepository.vehicles(warehouseId, {signal: sig}), [warehouseId]);
  const routes = useLoad(sig => setupFlowRepository.routes(warehouseId, {signal: sig}), [warehouseId]);
  return (
    <>
      <FleetCard title="Carriers" res={carriers} />
      <FleetCard title="Vehicles" res={vehicles} />
      <FleetCard title="Routes" res={routes} />
      <GFCard title="Bin master">
        <NeedWarehouse what="The bin master">{id => <BinMaster warehouseId={id} />}</NeedWarehouse>
      </GFCard>
    </>
  );
}
function BinMaster({warehouseId}: {warehouseId: string}) {
  const bins = useKeyset((cursor, sig) => setupRepository.bins(warehouseId, {}, cursor, {signal: sig}), [warehouseId]);
  if (bins.status === 'error' && !bins.items.length) return <ApiErrorState error={bins.error} onRetry={bins.retry} />;
  return (
    <>
      <RTable head={['Bin', 'Zone / rack', 'Type', 'Temperature', 'Units', 'Free', 'Status']}>
        {bins.items.map(b => (
          <tr key={b.id}>
            <RTd>{b.code}</RTd>
            <RTd>
              {b.zoneCode} / {b.rackCode}
            </RTd>
            <RTd>{humanize(b.binType)}</RTd>
            <RTd>{TEMP_LABEL[b.temperatureClass] ?? b.temperatureClass}</RTd>
            <RTd>
              {b.usedUnits}
              {b.maxUnits === null ? '' : ` / ${b.maxUnits}`}
            </RTd>
            <RTd>{Math.round(b.availablePct)}%</RTd>
            <RTd>
              <Tag tone={b.status === 'ACTIVE' ? 'green' : 'grey'}>{humanize(b.status)}</Tag>
            </RTd>
          </tr>
        ))}
        {bins.status !== 'loading' && !bins.items.length ? <Empty cols={7} text="No bins yet." /> : null}
      </RTable>
      {bins.next ? (
        <button type="button" onClick={bins.loadMore} className="mt-3 w-full rounded-xl border border-line py-2 text-[0.82rem] font-semibold text-ink-2 hover:border-brand">
          Load more
        </button>
      ) : null}
    </>
  );
}
function ReasonsMaster() {
  const look = useLoad(sig => setupFlowRepository.stockLookups({signal: sig}), []);
  const nums = useLoad(sig => setupFlowRepository.numbering({signal: sig}), []);
  return (
    <>
      <GFCard title="Reason codes">
        <Box res={look}>
          {d => (
            <RTable head={['Code', 'Label', 'Used for']}>
              {(
                [
                  ['Stock adjustment', d.adjustmentReasons],
                  ['Quality review', d.qualityReviewReasons],
                  ['Relabel', d.relabelReasons],
                  ['Variance resolution', d.varianceResolutions],
                ] as const
              ).flatMap(([use, list]) =>
                list.map(c => (
                  <tr key={use + c.code}>
                    <RTd>{c.code}</RTd>
                    <RTd>{c.label}</RTd>
                    <RTd>{use}</RTd>
                  </tr>
                )),
              )}
            </RTable>
          )}
        </Box>
      </GFCard>
      <GFCard title="Document numbering">
        <Box res={nums}>
          {rows => (
            <RTable head={['Series', 'Prefix', 'Next number (example)', 'Resets']}>
              {rows.map(n => (
                <tr key={n.key}>
                  <RTd>{n.label}</RTd>
                  <RTd>{n.prefix}</RTd>
                  <RTd className="font-mono">{n.example}</RTd>
                  <RTd>{n.resetsEvery === 'DAY' ? 'Daily' : 'Monthly'}</RTd>
                </tr>
              ))}
            </RTable>
          )}
        </Box>
      </GFCard>
    </>
  );
}
export function MasterScreen({slug}: {slug: 'sku' | 'logistics' | 'reasons'}) {
  const title = {sku: 'SKU & Vendor Master - View', logistics: 'Logistics / Bin Master', reasons: 'Reason Codes / Numbering'}[slug];
  return (
    <GFPage cfg={SETUP_FLOW} slug={slug} section={title} sectionSub="Master records are visible for reference; changes are made in the central console." sectionSmall>
      {slug === 'sku' ? <SkuMaster /> : slug === 'logistics' ? <LogisticsMaster /> : <ReasonsMaster />}
    </GFPage>
  );
}

/* ---------------- 14 / 6 Labels / Printers / Devices ---------------- */
function DevicesBody({warehouseId}: {warehouseId: string}) {
  const can = useCan();
  const print = useLoad(sig => (can('inventory.view') ? qrRepository.settings(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const sensors = useLoad(sig => (can('cold_chain.view') ? qualityRepository.devices({warehouseId, limit: 100}, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const scales = useLoad(sig => (can('gate.view') ? setupRepository.scales(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  return (
    <>
      <GFCard title="Label printers" action={can('labels.manage') ? <SmallBtn href="/qr-label/print">Print settings</SmallBtn> : null}>
        <Box res={print}>
          {p =>
            p === null ? (
              <p className="text-[0.82rem] text-ink-3">Needs inventory.view.</p>
            ) : (
              <RTable head={['Printer', 'Format', 'Default']}>
                {(p.print.printers ?? []).map(x => (
                  <tr key={x.id}>
                    <RTd>{x.name}</RTd>
                    <RTd>{x.format.toUpperCase()}</RTd>
                    <RTd>{p.print.defaultPrinterId === x.id ? <Check size={14} className="text-green" /> : '—'}</RTd>
                  </tr>
                ))}
                {!(p.print.printers ?? []).length ? <Empty cols={3} text="No printers configured." /> : null}
              </RTable>
            )
          }
        </Box>
      </GFCard>
      <GFCard title="Cold-chain sensors and gateways">
        <Box res={sensors}>
          {s =>
            s === null ? (
              <p className="text-[0.82rem] text-ink-3">Needs cold_chain.view.</p>
            ) : (
              <RTable head={['Device', 'Kind', 'Model', 'Last reading', 'Calibrated until', 'Status']}>
                {s.items.map(d => (
                  <tr key={d.id}>
                    <RTd>
                      <b>{d.name}</b>
                      <p className="text-[0.7rem] text-ink-3">{d.code}</p>
                    </RTd>
                    <RTd>{humanize(d.kind)}</RTd>
                    <RTd>{d.model ?? '—'}</RTd>
                    <RTd>
                      {when(d.lastReadingAt)}
                      {d.lastTempC === null ? '' : ` · ${d.lastTempC} °C`}
                    </RTd>
                    <RTd>{d.calibratedUntil ? new Date(d.calibratedUntil).toLocaleDateString('en-IN') : '—'}</RTd>
                    <RTd>
                      <Tag tone={d.status === 'ACTIVE' ? 'green' : 'grey'}>{humanize(d.status)}</Tag>
                    </RTd>
                  </tr>
                ))}
                {!s.items.length ? <Empty cols={6} text="No sensors registered." /> : null}
              </RTable>
            )
          }
        </Box>
      </GFCard>
      <GFCard title="Weighbridge scales">
        <Box res={scales}>
          {rows =>
            rows === null ? (
              <p className="text-[0.82rem] text-ink-3">Needs gate.view.</p>
            ) : (
              <RTable head={['Scale', 'Max capacity', 'Capture', 'Calibration', 'Last weighed', 'Status']}>
                {rows.map(x => (
                  <tr key={x.id}>
                    <RTd>
                      <b>{x.name}</b>
                      <p className="text-[0.7rem] text-ink-3">{x.code}</p>
                    </RTd>
                    <RTd>{x.maxCapacityKg.toLocaleString('en-IN')} kg</RTd>
                    <RTd>{x.captureMethodLabel}</RTd>
                    <RTd>
                      <Tag tone={x.calibration === 'VALID' ? 'green' : 'red'}>{humanize(x.calibration)}</Tag>
                    </RTd>
                    <RTd>{when(x.lastWeighedAt)}</RTd>
                    <RTd>{humanize(x.status)}</RTd>
                  </tr>
                ))}
                {!rows.length ? <Empty cols={6} text="No scales configured." /> : null}
              </RTable>
            )
          }
        </Box>
      </GFCard>
      <p className="text-[0.74rem] text-ink-3">Scanner health and live device connectivity have no route yet.</p>
    </>
  );
}
export function DevicesScreen() {
  return (
    <GFPage cfg={SETUP_FLOW} slug="labels" section="Labels / Printers / Devices" sectionSub="Label printers, cold-chain sensors and weighbridge scales." sectionSmall>
      <NeedWarehouse what="Devices">{id => <DevicesBody warehouseId={id} />}</NeedWarehouse>
      <Link href="/qr-label" className={cn(orangeBtn, 'inline-flex px-5')}>
        QR generation
      </Link>
    </GFPage>
  );
}

/* ---------------- 14 / 7 & 8 Users & Permissions / Approval Rules ---------------- */
function RolesMatrix() {
  const res = useLoad(sig => teamRepository.roles({signal: sig}), []);
  return (
    <Box res={res}>
      {d => (
        <>
          <GFCard title="Access matrix">
            <RTable head={['Module', ...d.roles.map(r => r.name)]}>
              {d.moduleCatalog.map(m => (
                <tr key={m.module}>
                  <RTd>{m.label}</RTd>
                  {d.roles.map(r => (
                    <RTd key={r.id}>{r.modules[m.module] ? <Tag tone="green">Allowed</Tag> : <span className="text-ink-3">—</span>}</RTd>
                  ))}
                </tr>
              ))}
            </RTable>
          </GFCard>
          <GFCard title="Role templates">
            <RTable head={['Role', 'Description', 'Permissions', 'Staff', 'Warehouses']}>
              {d.roles.map(r => (
                <tr key={r.id}>
                  <RTd className="font-semibold">{r.name}</RTd>
                  <RTd>{r.description ?? '—'}</RTd>
                  <RTd>{r.permissions.length}</RTd>
                  <RTd>{r.usage.staffCount}</RTd>
                  <RTd>{r.usage.warehouseCount}</RTd>
                </tr>
              ))}
            </RTable>
            <p className="mt-3 text-[0.74rem] text-ink-3">{d.editInCentralConsole ? 'Roles are edited in the central console.' : 'Roles are read-only here.'}</p>
          </GFCard>
        </>
      )}
    </Box>
  );
}
export function AccessScreen({slug}: {slug: 'users' | 'approvals'}) {
  const title = slug === 'users' ? 'Users & Permissions - View' : 'Approval Rules - View';
  return (
    <GFPage cfg={SETUP_FLOW} slug={slug} section={title} sectionSub={slug === 'users' ? 'Which modules each warehouse role can use.' : 'Who approves what, and above which value.'} sectionSmall>
      {slug === 'users' ? (
        <RolesMatrix />
      ) : (
        <GFCard title="Approval rules">
          <div className="grid place-items-center gap-2 py-12 text-center">
            <ComingSoon />
            <p className="max-w-[440px] text-[0.8rem] text-ink-2">The approval matrix is managed in the central console; a panel view of it has no route yet.</p>
          </div>
        </GFCard>
      )}
    </GFPage>
  );
}

/* ---------------- 14 / 9 Audit Log ---------------- */
const ymd = (d: Date) => d.toISOString().slice(0, 10);
export function AuditScreen() {
  const {warehouseId} = useDashScope();
  const [from, setFrom] = useState(() => ymd(new Date(Date.now() - 29 * 864e5)));
  const [to, setTo] = useState(() => ymd(new Date()));
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const et = entityType.trim() || undefined;
  const res = useLoad(sig => setupFlowRepository.audit({warehouseId, from, to, entityType: et, page, limit}, {signal: sig}), [warehouseId, from, to, et, page, limit]);
  const reset = () => setPage(1);
  return (
    <GFPage cfg={SETUP_FLOW} slug="audit" section="Audit Log" sectionSub="Who changed what, when, across the warehouses you can see (at most 92 days at a time).">
      <GFCard
        title="System audit"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <input aria-label="From" type="date" value={from} max={to} onChange={e => (setFrom(e.target.value), reset())} className={field} />
            <input aria-label="To" type="date" value={to} min={from} onChange={e => (setTo(e.target.value), reset())} className={field} />
            <input aria-label="Entity type" value={entityType} onChange={e => (setEntityType(e.target.value), reset())} placeholder="Entity type, e.g. warehouse" className={cn(field, 'w-[190px]')} />
          </div>
        }>
        <Box res={res}>
          {d => (
            <>
              <RTable head={['Time', 'Actor', 'Event', 'Entity', 'Reference', 'Reason']}>
                {d.items.map(a => (
                  <tr key={a.id}>
                    <RTd>{when(a.at)}</RTd>
                    <RTd>{a.actor?.name ?? (a.actor ? '—' : 'System')}</RTd>
                    <RTd>{a.event}</RTd>
                    <RTd>{a.entityType}</RTd>
                    <RTd className="font-mono text-[0.72rem]">{a.entityRef ?? '—'}</RTd>
                    <RTd>{a.reason ?? '—'}</RTd>
                  </tr>
                ))}
                {!d.items.length ? <Empty cols={6} text="No audit events in this range." /> : null}
              </RTable>
              <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} sizes={[20, 50, 100]} />
            </>
          )}
        </Box>
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 14 / 10 Notifications & Language ---------------- */
const CHANNELS: {key: 'push' | 'email' | 'sms'; ch: NotifChannel; label: string}[] = [
  {key: 'push', ch: 'PUSH', label: 'Push'},
  {key: 'email', ch: 'EMAIL', label: 'Email'},
  {key: 'sms', ch: 'SMS', label: 'SMS'},
];
function Toggle({on, disabled, onChange, label}: {on: boolean; disabled?: boolean; onChange: () => void; label: string}) {
  return (
    <label className={cn('relative inline-flex items-center', disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer')}>
      <input type="checkbox" aria-label={label} checked={on} disabled={disabled} onChange={onChange} className="peer sr-only" />
      <span className={cn('grid size-[18px] place-items-center rounded-[5px] border transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand', on ? 'border-brand bg-brand text-white' : 'border-line-strong bg-surface')}>
        {on ? <Check size={12} strokeWidth={3} /> : null}
      </span>
    </label>
  );
}
export function NotificationsScreen() {
  const res = useLoad(sig => setupFlowRepository.notifPrefs({signal: sig}), []);
  const [edits, setEdits] = useState<Record<string, boolean>>({});
  const w = useWrite();
  const val = (p: NotifPref, k: 'push' | 'email' | 'sms') => edits[`${p.category}.${k}`] ?? p[k];
  const changes = (res.data ?? []).flatMap(p => CHANNELS.filter(c => edits[`${p.category}.${c.key}`] !== undefined && edits[`${p.category}.${c.key}`] !== p[c.key]).map(c => ({category: p.category, channel: c.ch, enabled: edits[`${p.category}.${c.key}`]!})));
  return (
    <GFPage cfg={SETUP_FLOW} slug="notifications" section="Notifications & Language" sectionSub="Your own alert channels per category. In-app notifications are always on." sectionSmall>
      <GFCard title="Preferences">
        <label className="block max-w-[320px]">
          <span className="mb-1.5 block text-[0.72rem] font-semibold">Language</span>
          <span className="relative block">
            <select value="en" disabled className="h-10 w-full appearance-none rounded-lg border border-line bg-surface px-3 pr-9 text-[0.84rem] outline-none">
              <option value="en">English</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
          </span>
          <span className="mt-1 block text-[0.7rem] text-ink-3">Only English is offered for now.</span>
        </label>
        <div className="mt-5">
          <Box res={res}>
            {rows => (
              <RTable head={['Category', ...CHANNELS.map(c => c.label)]}>
                {rows.map(p => (
                  <tr key={p.category}>
                    <RTd>
                      {humanize(p.category)}
                      {p.mandatory ? <p className="text-[0.7rem] text-ink-3">Always delivered</p> : null}
                    </RTd>
                    {CHANNELS.map(c => (
                      <RTd key={c.key}>
                        <Toggle label={`${p.category} ${c.label}`} on={val(p, c.key)} disabled={p.mandatory || w.busy} onChange={() => setEdits(e => ({...e, [`${p.category}.${c.key}`]: !val(p, c.key)}))} />
                      </RTd>
                    ))}
                  </tr>
                ))}
              </RTable>
            )}
          </Box>
          <p className="mt-2 text-[0.7rem] text-ink-3">SMS is only used for high and critical alerts.</p>
        </div>
        <button
          type="button"
          disabled={w.busy || !changes.length}
          onClick={async () => {
            const r = await w.run(k => setupFlowRepository.saveNotifPrefs(changes, k), {success: 'Preferences saved', reload: res.retry});
            if (r) {
              setEdits({});
              res.retry();
            }
          }}
          className={cn(orangeBtn, 'mt-4 px-5')}>
          {w.busy ? 'Saving…' : changes.length ? `Save ${changes.length} change${changes.length > 1 ? 's' : ''}` : 'Save preferences'}
        </button>
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 14 / 11 & 12 System / Offline Status, Integration Status ---------------- */
const INT_TONE: Record<IntegrationState, StatusTone> = {CONNECTED: 'green', DEGRADED: 'amber', NOT_CONFIGURED: 'grey', NOT_AVAILABLE: 'grey'};
function SyncCard() {
  const res = useLoad(sig => setupFlowRepository.sync({signal: sig}), []);
  return (
    <GFCard title="Sync status" action={<SmallBtn onClick={res.retry}>Refresh</SmallBtn>}>
      <Box res={res}>
        {s => (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ['Health', <Tag key="h" tone={s.healthy ? 'green' : 'red'}>{s.healthy ? 'Healthy' : 'Lagging'}</Tag>],
              ['Events waiting', s.eventsPending],
              ['Oldest waiting', s.oldestPendingAgeSec ? `${s.oldestPendingAgeSec}s` : '—'],
              ['Storefront stock published', when(s.storefrontPublishedAt)],
            ].map(([l, v]) => (
              <div key={String(l)} className="rounded-xl border border-line p-3">
                <p className="text-[0.72rem] text-ink-3">{l}</p>
                <div className="mt-1 text-[1rem] font-bold">{v}</div>
              </div>
            ))}
          </div>
        )}
      </Box>
      <p className="mt-3 text-[0.72rem] text-ink-3">Offline scan queues live on each handheld; the panel has no view of them yet.</p>
    </GFCard>
  );
}
export function IntegrationScreen({slug}: {slug: 'system' | 'integrations'}) {
  const can = useCan();
  const {warehouseId} = useDashScope();
  const res = useLoad(sig => setupFlowRepository.integrations(warehouseId, {signal: sig}), [warehouseId]);
  return (
    <GFPage
      cfg={SETUP_FLOW}
      slug={slug}
      section={slug === 'system' ? 'System / Offline Status' : 'System / Offline / Integration Status'}
      sectionSub="Sync status, ERP, payments, e-way bills, IoT sensors, printers and messaging."
      sectionSmall>
      {can('fulfilment.view') ? <SyncCard /> : null}
      <GFCard title="Integration health" action={<SmallBtn onClick={res.retry}>Refresh</SmallBtn>}>
        <Box res={res}>
          {rows => (
            <RTable head={['Integration', 'Purpose', 'Last OK', 'Note', 'Status']}>
              {rows.map(x => (
                <tr key={x.key}>
                  <RTd className="font-semibold">{x.label}</RTd>
                  <RTd>{x.purpose}</RTd>
                  <RTd>{when(x.lastOkAt)}</RTd>
                  <RTd className="text-ink-2">{x.note ?? '—'}</RTd>
                  <RTd>
                    <Tag tone={INT_TONE[x.state]}>{humanize(x.state)}</Tag>
                  </RTd>
                </tr>
              ))}
            </RTable>
          )}
        </Box>
        <p className="mt-3 text-[0.72rem] text-ink-3">Connection tests have no route yet; states are read live.</p>
      </GFCard>
    </GFPage>
  );
}
