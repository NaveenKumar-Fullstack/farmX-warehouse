'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {Boxes, Check, CircleDot, Cpu, FileText, House, Landmark, MapPin, Pencil, Plus, Settings, ShieldCheck, Truck, UserCog, Users, Warehouse, Wrench} from 'lucide-react';
import {Tag} from '@/components/refill/RefillKit';
import {Field, FieldErr, fieldCls, ghostBtn, NeedWarehouse, TModal} from '@/components/team/TeamKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {DOC_LABEL, setupRepository, TEMP_LABEL, type DockDoor, type DoorInput, type Warehouse as WarehouseRow} from '@/repositories/setup.repository';
import {teamRepository} from '@/repositories/team.repository';
import {useCan} from '@/store/shell';

type Tab = 'storage' | 'pincodes' | 'documents';
const TABS: {id: Tab | 'all'; label: string; href?: string}[] = [
  {id: 'all', label: 'All Warehouse', href: '/setup'},
  {id: 'storage', label: 'Storage Configuration'},
  {id: 'pincodes', label: 'Pincodes & Coverage'},
  {id: 'documents', label: 'Documents & Devices'},
];

const card = 'rounded-2xl border border-line bg-surface shadow-card';
const humanize = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');
const orange = 'inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#ff6a26] to-[#f04a00] px-4 text-[0.84rem] font-semibold text-white disabled:opacity-60';
const td = 'px-4 py-3';

export default function StorageSetupPage() {
  const [tab, setTab] = useState<Tab>('storage');
  return (
    <div className="space-y-5">
      <section className="flex items-center gap-6 overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-[#f3f4f7] to-[#fafbfc] px-7 py-6 shadow-card dark:from-surface dark:to-surface-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.7rem,2.6vw,2.2rem)] leading-tight font-bold tracking-tight text-[#1b2232] dark:text-ink">Warehouses Setup</h1>
          <p className="mt-2 text-[0.95rem] text-ink-2">Storage, warehouses, service PINs, devices and permissions.</p>
        </div>
        <div className="relative hidden h-[104px] w-[190px] shrink-0 overflow-hidden rounded-xl shadow-card sm:block">
          <Image src={`/${encodeURIComponent('Warehouse Isometric Exterior.png')}`} alt="FarmX warehouse building" fill sizes="190px" className="object-cover" priority />
        </div>
      </section>

      <nav role="tablist" className={cn(card, 'no-scrollbar flex gap-1 overflow-x-auto p-1.5')}>
        {TABS.map(t => {
          const on = t.id === tab;
          const cls = cn(
            'inline-flex h-10 shrink-0 items-center rounded-xl px-4 text-[0.92rem] font-semibold transition',
            on ? 'bg-gradient-to-b from-[#ff5a1f] to-[#f03a00] text-white shadow-[0_6px_14px_-6px_rgba(240,58,0,0.7)]' : 'text-ink-2 hover:bg-muted',
          );
          return t.href ? (
            <Link key={t.id} href={t.href} className={cls} role="tab" aria-selected={false}>
              {t.label}
            </Link>
          ) : (
            <button key={t.id} role="tab" aria-selected={on} className={cls} onClick={() => setTab(t.id as Tab)}>
              {t.label}
            </button>
          );
        })}
      </nav>

      <NeedWarehouse what="Storage configuration">{id => (tab === 'storage' ? <StorageBody warehouseId={id} /> : tab === 'pincodes' ? <CoverageBody warehouseId={id} /> : <DocumentsBody warehouseId={id} />)}</NeedWarehouse>
    </div>
  );
}

function Loadable<T>({res, children}: {res: {status: string; data?: T; error?: unknown; retry: () => void}; children: (d: T) => ReactNode}) {
  if (res.status === 'error' && res.data === undefined) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (res.data === undefined) return <PageSkeleton />;
  return <>{children(res.data)}</>;
}
function EmptyRow({cols, text}: {cols: number; text: string}) {
  return (
    <tr>
      <td colSpan={cols} className="px-4 py-6 text-center text-ink-3">
        {text}
      </td>
    </tr>
  );
}

// ── Storage Configuration ───────────────────────────────────────────────────
function StorageBody({warehouseId}: {warehouseId: string}) {
  const can = useCan();
  const wh = useLoad(sig => setupRepository.get(warehouseId, {signal: sig}), [warehouseId]);
  const summary = useLoad(sig => setupRepository.summary({signal: sig}), []);
  const dock = useLoad(sig => setupRepository.dockYard(warehouseId, {signal: sig}), [warehouseId]);
  const zones = useLoad(sig => setupRepository.zones(warehouseId, {signal: sig}), [warehouseId]);
  const scales = useLoad(sig => (can('gate.view') ? setupRepository.scales(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const team = useLoad(sig => teamRepository.members(warehouseId, {signal: sig}), [warehouseId]);
  const roles = useLoad(sig => teamRepository.roles({signal: sig}), []);
  const w = wh.data;
  const kpis: {key: string; label: string; value: number | undefined | null; icon: ReactNode}[] = [
    {key: 'warehouses', label: 'Warehouses', value: summary.data?.total, icon: <House size={19} />},
    {key: 'docks', label: 'Dock doors', value: dock.data?.doors.total, icon: <Truck size={19} />},
    {key: 'equipment', label: 'Weighbridge scales', value: scales.data === null ? null : scales.data?.length, icon: <Settings size={19} />},
    {key: 'users', label: 'Team members', value: team.data?.length, icon: <Users size={19} />},
    {key: 'roles', label: 'Role templates', value: roles.data?.roles.length, icon: <ShieldCheck size={19} />},
  ];
  const step = (k: string) => w?.setup.steps.find(s => s.key === k);
  const config: {key: string; label: string; done: boolean | undefined; icon: ReactNode}[] = [
    {key: 'master', label: 'Warehouse details', done: step('details')?.done, icon: <Warehouse size={15} />},
    {key: 'area', label: 'Service area', done: step('serviceArea')?.done, icon: <MapPin size={15} />},
    {key: 'bins', label: 'Zones, racks & bins', done: zones.data ? zones.data.some(z => z.binCount > 0) : undefined, icon: <Boxes size={15} />},
    {key: 'docks', label: 'Dock doors', done: dock.data ? dock.data.doors.total > 0 : undefined, icon: <Truck size={15} />},
    {key: 'equipment', label: 'Weighbridge', done: scales.data ? scales.data.length > 0 : undefined, icon: <Cpu size={15} />},
    {key: 'users', label: 'Team', done: team.data ? team.data.length > 0 : undefined, icon: <UserCog size={15} />},
  ];
  const pct = summary.data?.capacityUsedPct ?? null;
  const kgText = (v: string | null | undefined) => (v ? Math.round(Number(v)).toLocaleString('en-IN') : '—');
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[180px_minmax(0,1fr)]">
        <RackPhoto />
        <div className="min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {kpis.map(k => (
              <div key={k.key} className={cn(card, 'p-3.5 transition hover:-translate-y-0.5 hover:shadow-pop')}>
                <span className="grid size-10 place-items-center rounded-full border border-line bg-surface text-ink shadow-card">{k.icon}</span>
                <p className="mt-3 truncate text-[0.84rem] text-ink-3">{k.label}</p>
                <p className="text-[1.45rem] leading-tight font-bold tracking-tight">{k.value ?? '—'}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className={cn(card, 'flex flex-col p-4')}>
              <h3 className="text-[0.98rem] leading-snug font-bold">Warehouse Utilization</h3>
              <div className="mt-4 flex flex-1 flex-col items-center gap-4 xl:flex-row xl:items-center">
                <Ring value={pct} />
                <dl className="grid w-full grid-cols-2 gap-3 xl:grid-cols-1">
                  <div>
                    <dt className="text-[0.78rem] text-ink-3">Used Space</dt>
                    <dd className="text-[1.05rem] font-bold">{kgText(summary.data?.usedCapacityKg)}</dd>
                    <dd className="text-[0.76rem] text-ink-3">kg, all warehouses</dd>
                  </div>
                  <div>
                    <dt className="text-[0.78rem] text-ink-3">This warehouse</dt>
                    <dd className="text-[1.05rem] font-bold">{kgText(w?.capacityKg)}</dd>
                    <dd className="text-[0.76rem] text-ink-3">kg capacity</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className={cn(card, 'p-4')}>
              <h3 className="text-[0.98rem] leading-snug font-bold">Configuration Status</h3>
              <ul className="mt-4 space-y-3">
                {config.map(c => (
                  <li key={c.key} className="flex items-center gap-2 text-[0.82rem]">
                    <span className="shrink-0 text-ink-3">{c.icon}</span>
                    <span className="min-w-0 flex-1 truncate text-ink-2">{c.label}</span>
                    <span className={cn('inline-flex shrink-0 items-center gap-0.5 font-semibold', c.done === undefined ? 'text-ink-3' : c.done ? 'text-green' : 'text-amber')}>
                      {c.done ? <Check size={13} strokeWidth={3} /> : null}
                      {c.done === undefined ? '—' : c.done ? 'Done' : 'Pending'}
                    </span>
                  </li>
                ))}
              </ul>
              {w ? (
                <p className="mt-3 text-[0.74rem] text-ink-3">
                  {w.name} · <Tag tone={w.status === 'ACTIVE' ? 'green' : 'orange'}>{humanize(w.status)}</Tag>
                </p>
              ) : null}
            </div>

            <div className={cn(card, 'p-4')}>
              <h3 className="text-[0.98rem] leading-snug font-bold">Quick Setup</h3>
              <div className="mt-4 space-y-2.5">
                {can('warehouse.create') ? (
                  <Link
                    href="/setup/add"
                    className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-b from-[#ff6a26] to-[#f04a00] px-3 text-[0.84rem] font-semibold text-white shadow-[0_6px_14px_-6px_rgba(240,74,0,0.7)] transition hover:brightness-105">
                    <Plus size={17} /> Add Warehouse
                  </Link>
                ) : null}
                {[
                  {href: '/setup/logistics', label: 'Storage Location', icon: <MapPin size={16} />},
                  {href: '/setup/labels', label: 'Equipment', icon: <Wrench size={16} />},
                  {href: '/setup/users', label: 'User & Permissions', icon: <Users size={16} />},
                ].map(b => (
                  <Link key={b.href} href={b.href} className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-[0.84rem] font-semibold text-ink-2 transition hover:border-brand/40 hover:text-brand">
                    <span className="shrink-0 text-brand">{b.icon}</span>
                    <span className="truncate">{b.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <DockDoors warehouseId={warehouseId} onChange={dock.retry} />
      <div className={cn(card, 'overflow-hidden')}>
        <SectionHead icon={<Boxes size={17} />} title="Zones" sub={zones.data ? `${zones.data.length} zones · ${zones.data.reduce((n, z) => n + z.binCount, 0)} bins` : 'Zones, racks and bins'} />
        <Loadable res={zones}>
          {rows => (
            <SimpleTable head={['Zone', 'Temperature', 'Food grade', 'Secure', 'Racks', 'Bins', 'Status']}>
              {rows.map(z => (
                <tr key={z.id} className="hover:bg-surface-2">
                  <td className={cn(td, 'font-semibold')}>
                    {z.code} · {z.name}
                  </td>
                  <td className={td}>{TEMP_LABEL[z.temperatureClass]}</td>
                  <td className={td}>{z.isFoodGrade ? 'Yes' : 'No'}</td>
                  <td className={td}>{z.isSecure ? 'Yes' : 'No'}</td>
                  <td className={td}>{z.rackCount}</td>
                  <td className={td}>{z.binCount}</td>
                  <td className={td}>{humanize(z.status)}</td>
                </tr>
              ))}
              {!rows.length ? <EmptyRow cols={7} text="No zones yet." /> : null}
            </SimpleTable>
          )}
        </Loadable>
      </div>
      {dock.data ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className={cn(card, 'p-4')}>
            <p className="text-[0.78rem] text-ink-3">Staging areas</p>
            <p className="text-[1.2rem] font-bold">{dock.data.staging.count}</p>
            <p className="text-[0.74rem] text-ink-3">{dock.data.staging.totalPallets} pallets</p>
          </div>
          <div className={cn(card, 'p-4')}>
            <p className="text-[0.78rem] text-ink-3">Yard slots</p>
            <p className="text-[1.2rem] font-bold">{dock.data.yard.total}</p>
            <p className="text-[0.74rem] text-ink-3">
              {dock.data.yard.available} free · {dock.data.yard.occupied} occupied · {dock.data.yard.blocked} blocked
            </p>
          </div>
          <div className={cn(card, 'p-4')}>
            <p className="text-[0.78rem] text-ink-3">Unloading capacity today</p>
            {dock.data.unloadingCapacity.length ? (
              dock.data.unloadingCapacity.map(u => (
                <p key={u.unit} className="text-[0.86rem] font-semibold">
                  {u.available} / {u.total} {u.unit.toLowerCase()} free
                </p>
              ))
            ) : (
              <p className="text-[1.2rem] font-bold">—</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

const DOOR_TONE = {AVAILABLE: 'green', BUSY: 'orange', INACTIVE: 'grey', MAINTENANCE: 'amber'} as const;
function DockDoors({warehouseId, onChange}: {warehouseId: string; onChange: () => void}) {
  const can = useCan();
  const res = useLoad(sig => setupRepository.doors(warehouseId, {signal: sig}), [warehouseId]);
  const [edit, setEdit] = useState<DockDoor | 'new' | null>(null);
  const done = () => {
    setEdit(null);
    res.retry();
    onChange();
  };
  return (
    <div className={cn(card, 'overflow-hidden')}>
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand">
          <Truck size={17} />
        </span>
        <div className="flex-1">
          <h3 className="font-bold">Dock doors</h3>
          <p className="text-[0.8rem] text-ink-3">Type, vehicle class, daily capacity and hours</p>
        </div>
        {can('warehouse.configure') ? (
          <button type="button" onClick={() => setEdit('new')} className={ghostBtn}>
            <Plus size={14} /> Add door
          </button>
        ) : null}
      </div>
      <Loadable res={res}>
        {rows => (
          <SimpleTable head={['Door', 'Type', 'Vehicle', 'Capacity / day', 'Equipment', 'Hours', 'Status', '']}>
            {rows.map(d => (
              <tr key={d.id} className="hover:bg-surface-2">
                <td className={cn(td, 'font-semibold')}>
                  {d.code} · {d.name}
                  {d.currentUse ? <p className="text-[0.72rem] font-normal text-ink-3">In use: {d.currentUse.refNo}</p> : null}
                </td>
                <td className={td}>{humanize(d.type)}</td>
                <td className={td}>{humanize(d.vehicleClass)}</td>
                <td className={td}>
                  {d.capacityPerDay} {d.capacityUnit.toLowerCase()}
                </td>
                <td className={td}>{humanize(d.equipment)}</td>
                <td className={td}>{d.opensAt && d.closesAt ? `${d.opensAt}–${d.closesAt}` : 'All day'}</td>
                <td className={td}>
                  <Tag tone={DOOR_TONE[d.displayStatus]}>{humanize(d.displayStatus)}</Tag>
                </td>
                <td className={td}>
                  {can('warehouse.configure') ? (
                    <button type="button" aria-label={`Edit ${d.code}`} onClick={() => setEdit(d)} className="grid size-8 place-items-center rounded-lg border border-line hover:border-brand hover:text-brand">
                      <Pencil size={13} />
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
            {!rows.length ? <EmptyRow cols={8} text="No dock doors yet." /> : null}
          </SimpleTable>
        )}
      </Loadable>
      <TModal open={edit !== null} onClose={() => setEdit(null)} title={edit === 'new' ? 'Add dock door' : 'Edit dock door'} subtitle="Changes apply to new bookings.">
        {edit !== null ? <DoorForm warehouseId={warehouseId} door={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onDone={done} /> : null}
      </TModal>
    </div>
  );
}

function DoorForm({warehouseId, door, onClose, onDone}: {warehouseId: string; door: DockDoor | null; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [f, setF] = useState({
    code: door?.code ?? '',
    name: door?.name ?? '',
    type: door?.type ?? 'UNLOADING',
    vehicleClass: door?.vehicleClass ?? 'TRUCK',
    capacityPerDay: door ? String(Number(door.capacityPerDay)) : '',
    capacityUnit: door?.capacityUnit ?? 'TONNES',
    equipment: door?.equipment ?? 'STANDARD',
    opensAt: door?.opensAt ?? '',
    closesAt: door?.closesAt ?? '',
    status: door?.status ?? 'ACTIVE',
  });
  const set = (k: keyof typeof f) => (e: {target: {value: string}}) => setF(x => ({...x, [k]: e.target.value}));
  const fe = (k: string) => w.fieldErrors[`body.${k}`];
  const save = async () => {
    const body: DoorInput = {
      name: f.name.trim(),
      type: f.type as DoorInput['type'],
      vehicleClass: f.vehicleClass as DoorInput['vehicleClass'],
      capacityPerDay: Number(f.capacityPerDay),
      capacityUnit: f.capacityUnit as DoorInput['capacityUnit'],
      equipment: f.equipment as DoorInput['equipment'],
      opensAt: f.opensAt || null,
      closesAt: f.closesAt || null,
      status: f.status as DoorInput['status'],
    };
    const r = await w.run(
      k => (door ? setupRepository.updateDoor(warehouseId, door.id, {...body, expectedVersion: door.version}, {idempotencyKey: k}) : setupRepository.createDoor(warehouseId, {...body, code: f.code.trim()}, {idempotencyKey: k})),
      {success: door ? 'Dock door saved' : 'Dock door added', reload: onDone},
    );
    if (r) onDone();
  };
  const sel = (k: keyof typeof f, opts: string[]) => (
    <select value={f[k]} onChange={set(k)} className={fieldCls}>
      {opts.map(o => (
        <option key={o} value={o}>
          {humanize(o)}
        </option>
      ))}
    </select>
  );
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Code">
          <input value={f.code} onChange={set('code')} disabled={!!door} className={fieldCls} placeholder="D1" />
          <FieldErr msg={fe('code')} />
        </Field>
        <Field label="Name">
          <input value={f.name} onChange={set('name')} className={fieldCls} />
          <FieldErr msg={fe('name')} />
        </Field>
        <Field label="Type">{sel('type', ['UNLOADING', 'LOADING', 'BOTH'])}</Field>
        <Field label="Vehicle class">{sel('vehicleClass', ['MINI_TRUCK', 'TRUCK', 'HEAVY_TRUCK', 'ANY'])}</Field>
        <Field label="Capacity per day">
          <input inputMode="decimal" value={f.capacityPerDay} onChange={set('capacityPerDay')} className={fieldCls} />
          <FieldErr msg={fe('capacityPerDay')} />
        </Field>
        <Field label="Unit">{sel('capacityUnit', ['TONNES', 'PALLETS'])}</Field>
        <Field label="Equipment">{sel('equipment', ['STANDARD', 'HOPPER', 'CONVEYOR', 'SCALE', 'WEIGHBRIDGE'])}</Field>
        <Field label="Status">{sel('status', ['ACTIVE', 'INACTIVE', 'MAINTENANCE'])}</Field>
        <Field label="Opens at">
          <input type="time" value={f.opensAt} onChange={set('opensAt')} className={fieldCls} />
          <FieldErr msg={fe('opensAt')} />
        </Field>
        <Field label="Closes at">
          <input type="time" value={f.closesAt} onChange={set('closesAt')} className={fieldCls} />
          <FieldErr msg={fe('closesAt')} />
        </Field>
      </div>
      <div className="mt-6 flex justify-between gap-3">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button type="button" disabled={w.busy || !f.name.trim() || !f.capacityPerDay || (!door && !f.code.trim())} onClick={save} className={orange}>
          {w.busy ? 'Saving…' : 'Save door'}
        </button>
      </div>
    </div>
  );
}

// ── Pincodes & Coverage ─────────────────────────────────────────────────────
function CoverageBody({warehouseId}: {warehouseId: string}) {
  const res = useLoad(sig => setupRepository.areas(warehouseId, {signal: sig}), [warehouseId]);
  return (
    <div className={cn(card, 'overflow-hidden')}>
      <Loadable res={res}>
        {d => (
          <>
            <SectionHead icon={<MapPin size={17} />} title="Pincodes & Coverage" sub={`${d.summary.districts} districts · ${d.summary.pinCodes} PIN codes${d.summary.unassignedPins ? ` · ${d.summary.unassignedPins} imported PINs not in a district` : ''}`} />
            <SimpleTable head={['District', 'State', 'PIN codes', 'Range', 'Priority', 'Updated']}>
              {d.areas.map(a => (
                <tr key={a.id} className="hover:bg-surface-2">
                  <td className={cn(td, 'font-semibold')}>{a.district ?? (a.kind === 'IMPORTED' ? 'Imported (no district)' : '—')}</td>
                  <td className={cn(td, 'text-ink-2')}>{a.stateName ?? '—'}</td>
                  <td className={td}>{a.pinCount}</td>
                  <td className={cn(td, 'font-mono text-[0.8rem]')}>{a.firstPin && a.lastPin ? `${a.firstPin}–${a.lastPin}` : '—'}</td>
                  <td className={td}>
                    <Tag tone={a.priority === 'HIGH' ? 'green' : a.priority === 'MEDIUM' ? 'blue' : 'grey'}>{humanize(a.priority)}</Tag>
                  </td>
                  <td className={cn(td, 'text-ink-2')}>{new Date(a.updatedAt).toLocaleDateString('en-IN')}</td>
                </tr>
              ))}
              {!d.areas.length ? <EmptyRow cols={6} text="No service area yet. Orders are routed by PIN, so add one in the warehouse wizard." /> : null}
            </SimpleTable>
            <p className="px-5 py-3 text-[0.74rem] text-ink-3">Delivery radius and delivery days are not stored by the backend yet.</p>
          </>
        )}
      </Loadable>
    </div>
  );
}

// ── Documents & Devices ─────────────────────────────────────────────────────
function DocumentsBody({warehouseId}: {warehouseId: string}) {
  const can = useCan();
  const res = useLoad(sig => setupRepository.get(warehouseId, {signal: sig}), [warehouseId]);
  const scales = useLoad(sig => (can('gate.view') ? setupRepository.scales(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  return (
    <div className="space-y-4">
      <Loadable res={res}>
        {w => (
          <>
            <div className={cn(card, 'overflow-hidden')}>
              <SectionHead icon={<FileText size={17} />} title="Documents" sub={`Firm documents of ${w.name}`} />
              <SimpleTable head={['Document', 'File', 'Size', 'Uploaded', '']}>
                {(['GST_CERTIFICATE', 'ADDRESS_PROOF', 'AGREEMENT'] as const).map(t => {
                  const d = w.documents.find(x => x.docType === t);
                  return (
                    <tr key={t} className="hover:bg-surface-2">
                      <td className={cn(td, 'font-semibold')}>{DOC_LABEL[t]}</td>
                      <td className={cn(td, 'text-ink-2')}>{d?.fileName ?? '—'}</td>
                      <td className={cn(td, 'text-ink-2')}>{d ? `${Math.max(1, Math.round(d.sizeBytes / 1024))} KB` : '—'}</td>
                      <td className={cn(td, 'text-ink-2')}>{d ? new Date(d.uploadedAt).toLocaleDateString('en-IN') : <Tag tone="amber">Missing</Tag>}</td>
                      <td className={td}>
                        {d?.url ? (
                          <a href={d.url} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">
                            Open
                          </a>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </SimpleTable>
              {w.gstin ? <p className="px-5 py-3 text-[0.78rem] text-ink-2">GSTIN {w.gstin}</p> : null}
            </div>
            <BankCard warehouse={w} onSaved={res.retry} />
          </>
        )}
      </Loadable>
      <div className={cn(card, 'overflow-hidden')}>
        <SectionHead icon={<Boxes size={17} />} title="Devices" sub="Weighbridge scales of this warehouse" />
        <Loadable res={scales}>
          {rows =>
            rows === null ? (
              <p className="px-5 py-4 text-[0.82rem] text-ink-3">Needs gate.view.</p>
            ) : (
              <SimpleTable head={['Scale', 'Max capacity', 'Calibration', 'Connection', 'Last weighed', 'Status']}>
                {rows.map(x => (
                  <tr key={x.id} className="hover:bg-surface-2">
                    <td className={cn(td, 'font-semibold')}>
                      {x.code} · {x.name}
                    </td>
                    <td className={td}>{x.maxCapacityKg.toLocaleString('en-IN')} kg</td>
                    <td className={td}>
                      <Tag tone={x.calibration === 'VALID' ? 'green' : 'red'}>{humanize(x.calibration)}</Tag>
                    </td>
                    <td className={cn(td, 'text-ink-2')}>{x.connection === 'NOT_AVAILABLE' ? '—' : humanize(x.connection)}</td>
                    <td className={cn(td, 'text-ink-2')}>{x.lastWeighedAt ? new Date(x.lastWeighedAt).toLocaleString('en-IN') : '—'}</td>
                    <td className={td}>
                      <span className="inline-flex items-center gap-1 text-[0.8rem] font-semibold">
                        <CircleDot size={11} />
                        {humanize(x.status)}
                      </span>
                    </td>
                  </tr>
                ))}
                {!rows.length ? <EmptyRow cols={6} text="No scales configured. Printers and sensors are on the Labels / Devices step." /> : null}
              </SimpleTable>
            )
          }
        </Loadable>
      </div>
    </div>
  );
}

/** Bank account: masked only (holder, IFSC, last 4). The full number is never read by the panel. */
function BankCard({warehouse, onSaved}: {warehouse: WarehouseRow; onSaved: () => void}) {
  const can = useCan();
  const [open, setOpen] = useState(false);
  const b = warehouse.bankAccount;
  return (
    <div className={cn(card, 'overflow-hidden')}>
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand">
          <Landmark size={17} />
        </span>
        <div className="flex-1">
          <h3 className="font-bold">Bank account</h3>
          <p className="text-[0.8rem] text-ink-3">Shown masked. Replacing it needs a reason and is audited.</p>
        </div>
        {can('warehouse.bank_manage') ? (
          <button type="button" onClick={() => setOpen(true)} className={ghostBtn}>
            {b ? 'Replace' : 'Add account'}
          </button>
        ) : null}
      </div>
      <dl className="grid gap-3 px-5 py-4 sm:grid-cols-4">
        {[
          ['Account holder', b?.holderName ?? '—'],
          ['Account number', b ? `•••• ${b.last4}` : '—'],
          ['IFSC', b?.ifsc ?? '—'],
          ['Proof', b ? (b.proofUploaded ? 'Uploaded' : 'Not uploaded') : '—'],
        ].map(([l, v]) => (
          <div key={l}>
            <dt className="text-[0.74rem] text-ink-3">{l}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <TModal open={open} onClose={() => setOpen(false)} title={b ? 'Replace bank account' : 'Add bank account'} subtitle="The account number is sent once and shown masked afterwards.">
        {open ? (
          <BankForm
            warehouseId={warehouse.id}
            version={b?.version ?? 0}
            onClose={() => setOpen(false)}
            onDone={() => {
              setOpen(false);
              onSaved();
            }}
          />
        ) : null}
      </TModal>
    </div>
  );
}
function BankForm({warehouseId, version, onClose, onDone}: {warehouseId: string; version: number; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [f, setF] = useState({holderName: '', accountNumber: '', ifsc: '', reason: ''});
  const [proof, setProof] = useState<File | null>(null);
  const set = (k: keyof typeof f) => (e: {target: {value: string}}) => setF(x => ({...x, [k]: e.target.value}));
  const fe = (k: string) => w.fieldErrors[`body.${k}`];
  const save = async () => {
    const r = await w.run(
      async k => {
        const proofReceipt = proof ? await setupRepository.uploadDocument(proof) : undefined;
        return setupRepository.putBank(warehouseId, {holderName: f.holderName.trim(), accountNumber: f.accountNumber.trim(), ifsc: f.ifsc.trim().toUpperCase(), proofReceipt, expectedVersion: version, reason: f.reason.trim()}, {idempotencyKey: k});
      },
      {success: 'Bank account saved', reload: onDone},
    );
    setF(x => ({...x, accountNumber: ''}));
    if (r) onDone();
  };
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Account holder">
          <input value={f.holderName} onChange={set('holderName')} className={fieldCls} />
          <FieldErr msg={fe('holderName')} />
        </Field>
        <Field label="IFSC">
          <input value={f.ifsc} onChange={set('ifsc')} className={fieldCls} placeholder="SBIN0001234" />
          <FieldErr msg={fe('ifsc')} />
        </Field>
        <Field label="Account number">
          <input value={f.accountNumber} onChange={set('accountNumber')} inputMode="numeric" autoComplete="off" className={fieldCls} />
          <FieldErr msg={fe('accountNumber')} />
        </Field>
        <Field label="Cancelled cheque / passbook (optional)">
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setProof(e.target.files?.[0] ?? null)} className="block w-full text-[0.8rem]" />
        </Field>
      </div>
      <div className="mt-3">
        <Field label="Reason">
          <input value={f.reason} onChange={set('reason')} className={fieldCls} placeholder="Why the account is being added or changed" />
          <FieldErr msg={fe('reason')} />
        </Field>
      </div>
      <div className="mt-6 flex justify-between gap-3">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button type="button" disabled={w.busy || !f.holderName.trim() || !f.accountNumber.trim() || !f.ifsc.trim() || f.reason.trim().length < 3} onClick={save} className={orange}>
          {w.busy ? 'Saving…' : 'Save account'}
        </button>
      </div>
    </div>
  );
}

function Ring({value}: {value: number | null}) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[124px] shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <defs>
          <linearGradient id="util-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ff8a3d" />
            <stop offset="100%" stopColor="#f04a00" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--track)" strokeWidth="12" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="url(#util-ring)" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${((value ?? 0) / 100) * c} ${c}`} className="transition-[stroke-dasharray] duration-700" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-[1.45rem] leading-none font-bold">{value === null ? '—' : `${value}%`}</p>
          <p className="mt-1 text-[0.74rem] text-ink-3">Utilized</p>
        </div>
      </div>
    </div>
  );
}

/** Tall racks "photo": a pallet-racking aisle drawn in SVG with the forklift artwork in front. */
function RackPhoto() {
  const rows = [0, 1, 2, 3, 4];
  return (
    <div className={cn(card, 'hidden p-2.5 lg:block')}>
      <div className="relative h-full min-h-[380px] overflow-hidden rounded-xl bg-gradient-to-b from-[#c9ccd1] via-[#b9bcc2] to-[#8e9197]">
        <svg viewBox="0 0 160 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
          {/* ceiling lights */}
          <rect x="20" y="8" width="40" height="4" rx="2" fill="#fff" opacity="0.8" />
          <rect x="95" y="14" width="34" height="3" rx="1.5" fill="#fff" opacity="0.6" />
          {/* floor */}
          <polygon points="0,330 160,300 160,400 0,400" fill="#9a9a96" />
          {/* rack uprights */}
          {[6, 70, 122].map(x => (
            <rect key={x} x={x} y="40" width="5" height={x === 6 ? 300 : 270} fill="#3a4a63" />
          ))}
          {rows.map(i => {
            const y = 70 + i * 55;
            return (
              <g key={i}>
                <rect x="6" y={y} width="121" height="5" fill="#e0662a" />
                {[12, 34, 54, 78, 98].map((bx, j) => (
                  <rect key={bx} x={bx} y={y - 28 + ((i + j) % 2) * 6} width={18} height={28 - ((i + j) % 2) * 6} rx="1" fill={(i + j) % 3 === 0 ? '#d9b98a' : '#c9a473'} stroke="#a7845a" strokeWidth="0.6" />
                ))}
              </g>
            );
          })}
        </svg>
        <div className="absolute right-2 bottom-3 h-[78px] w-[74px]">
          <Image src={`/${encodeURIComponent('Forklift with Pallets.png')}`} alt="Forklift with pallets" fill sizes="74px" className="object-contain drop-shadow-lg" />
        </div>
      </div>
    </div>
  );
}


function SectionHead({icon, title, sub}: {icon: ReactNode; title: string; sub: string}) {
  return (
    <div className="flex items-center gap-3 border-b border-line px-5 py-4">
      <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand">{icon}</span>
      <div>
        <h3 className="font-bold">{title}</h3>
        <p className="text-[0.8rem] text-ink-3">{sub}</p>
      </div>
    </div>
  );
}

function SimpleTable({head, children}: {head: string[]; children: ReactNode}) {
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full border-collapse text-left text-[0.86rem]">
        <thead className="bg-table-head text-[0.72rem] font-semibold tracking-wider text-ink-2 uppercase">
          <tr>
            {head.map(h => (
              <th key={h} className="px-4 py-3 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}
