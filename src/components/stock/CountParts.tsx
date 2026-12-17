'use client';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {label, nf, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {Pill} from '@/components/inventory/InvKit';
import {dashboardRepository} from '@/repositories/dashboard.repository';
import {ABC, COUNT_TYPES, FREQUENCIES, countRepository as C, type Abc, type CountDetail, type CountStatus, type CountType, type Frequency, type Schedule} from '@/repositories/inventory-count.repository';
import {gridBins, storageRepository} from '@/repositories/storage.repository';
import {stockRepository, type ProductRow} from '@/repositories/stock.repository';
import type {StatusTone} from '@/types';

export const COUNT_TONE: Record<CountStatus, StatusTone> = {
  SCHEDULED: 'blue',
  FROZEN: 'sky',
  IN_PROGRESS: 'orange',
  VARIANCE: 'red',
  RECOUNT: 'amber',
  PENDING_APPROVAL: 'purple',
  COMPLETED: 'green',
  CANCELLED: 'grey',
};
export const CountPill = ({status, paused}: {status: CountStatus; paused?: boolean}) => (
  <Pill tone={paused ? 'amber' : COUNT_TONE[status]} dot>
    {paused ? 'Paused' : label(status)}
  </Pill>
);
const TYPE_LABEL: Record<CountType, string> = {BIN: 'Selected bins', RACK: 'A rack', ZONE: 'A zone', SKU: 'One SKU (every bin holding it)', ABC: 'An ABC class'};

/** Warehouse operators (GET fulfilment/operators) as a team picker; the first picked leads. */
export function CounterPicker({value, onChange, single, exclude}: {value: string[]; onChange: (ids: string[]) => void; single?: boolean; exclude?: string[]}) {
  const {warehouseId} = useDashScope();
  const ops = useLoad(sig => (warehouseId ? dashboardRepository.operators({warehouseId}, {signal: sig}) : Promise.resolve([])), [warehouseId]);
  const list = (ops.data ?? []).filter(o => !exclude?.includes(o.userId));
  if (single)
    return (
      <select value={value[0] ?? ''} onChange={e => onChange(e.target.value ? [e.target.value] : [])} className={fieldCls} aria-label="Counter">
        <option value="">{ops.status === 'loading' ? 'Loading…' : 'Pick a counter'}</option>
        {list.map(o => (
          <option key={o.userId} value={o.userId}>
            {o.name ?? o.userId} · {o.roleLabel ?? '—'}
            {o.onShift ? ' · on shift' : ''}
          </option>
        ))}
      </select>
    );
  return (
    <div className="thin-scroll max-h-44 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
      {list.map(o => {
        const on = value.includes(o.userId);
        return (
          <label key={o.userId} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[0.86rem] hover:bg-muted">
            <input type="checkbox" checked={on} onChange={() => onChange(on ? value.filter(x => x !== o.userId) : [...value, o.userId])} className="size-4 accent-[var(--brand)]" />
            <span className="flex-1">
              {o.name ?? o.userId} <span className="text-ink-3">· {o.roleLabel ?? '—'}</span>
            </span>
            {value[0] === o.userId ? <span className="text-[0.72rem] font-semibold text-brand">Lead</span> : o.onShift ? <span className="text-[0.72rem] text-green">on shift</span> : null}
          </label>
        );
      })}
      {!list.length ? <p className="px-1 py-2 text-[0.84rem] text-ink-3">{ops.status === 'loading' ? 'Loading…' : 'No team members found for this warehouse.'}</p> : null}
    </div>
  );
}

/** Create a count (POST counts): scope by bin / rack / zone / SKU / ABC, team, blind, due. */
export function CreateCountModal({onClose, onDone}: {onClose: () => void; onDone: (c: CountDetail) => void}) {
  const {warehouseId} = useDashScope();
  const grid = useLoad(sig => (warehouseId ? storageRepository.grid({warehouseId}, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const [type, setType] = useState<CountType>('ZONE');
  const [zoneId, setZone] = useState('');
  const [rackId, setRack] = useState('');
  const [binIds, setBins] = useState<string[]>([]);
  const [abc, setAbc] = useState<Abc>('A');
  const [text, setText] = useState('');
  const [product, setProduct] = useState<ProductRow | null>(null);
  const [team, setTeam] = useState<string[]>([]);
  const [blind, setBlind] = useState(true);
  const [due, setDue] = useState('');
  const [remarks, setRemarks] = useState('');
  const write = useWrite();
  const found = useLoad(sig => (type === 'SKU' && text.trim().length >= 2 && !product ? stockRepository.search(text.trim(), warehouseId, {signal: sig}) : Promise.resolve([] as ProductRow[])), [type, text, product, warehouseId]);
  const zones = grid.data?.zones ?? [];
  const racks = zones.flatMap(z => z.racks.map(r => ({...r, zone: z})));
  const bins = grid.data ? gridBins(grid.data).filter(b => !zoneId || b.zone.id === zoneId) : [];
  const save = async () => {
    const errs: Record<string, string> = {};
    if (!warehouseId) errs.warehouseId = 'Pick a warehouse in the header.';
    const scope = type === 'BIN' ? {binIds} : type === 'RACK' ? {rackId} : type === 'ZONE' ? {zoneId} : type === 'SKU' ? {variantId: product?.variantId} : {abcClass: abc};
    if (Object.values(scope).some(v => !v || (Array.isArray(v) && !v.length))) errs.scope = 'Choose what to count.';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const r = await write.run(
      key =>
        C.create(
          {
            warehouseId: warehouseId!,
            countType: type,
            scope: scope as never,
            ...(team.length ? {counterId: team[0], counterIds: team} : {}),
            blind,
            ...(due ? {dueAt: new Date(`${due}T18:00:00`).toISOString()} : {}),
            ...(remarks.trim() ? {remarks: remarks.trim()} : {}),
          },
          key,
        ),
      {success: 'Count created'},
    );
    if (r) onDone(r);
  };
  return (
    <FieldModal open title="Create Count Plan" sub="Creates a SCHEDULED count. Freeze it when the team is ready to count." primary="Create count" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Count" required>
        <select value={type} onChange={e => setType(e.target.value as CountType)} className={fieldCls} aria-label="Count type">
          {COUNT_TYPES.map(t => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </select>
      </FlowField>
      {type === 'ZONE' || type === 'BIN' ? (
        <FlowField label="Zone" required={type === 'ZONE'}>
          <select value={zoneId} onChange={e => (setZone(e.target.value), setBins([]))} className={fieldCls} aria-label="Zone">
            <option value="">{grid.status === 'loading' ? 'Loading…' : type === 'BIN' ? 'All zones' : 'Pick…'}</option>
            {zones.map(z => (
              <option key={z.id} value={z.id}>
                {z.code} · {z.name}
              </option>
            ))}
          </select>
        </FlowField>
      ) : null}
      {type === 'RACK' ? (
        <FlowField label="Rack" required>
          <select value={rackId} onChange={e => setRack(e.target.value)} className={fieldCls} aria-label="Rack">
            <option value="">Pick…</option>
            {racks.map(r => (
              <option key={r.id} value={r.id}>
                {r.zone.code} · {r.code} ({r.bins.length} bins)
              </option>
            ))}
          </select>
        </FlowField>
      ) : null}
      {type === 'BIN' ? (
        <FlowField label={`Bins (${binIds.length} picked, max 500)`} required>
          <div className="thin-scroll grid max-h-40 grid-cols-3 gap-1 overflow-y-auto rounded-lg border border-line p-2 text-[0.82rem]">
            {bins.map(b => (
              <label key={b.id} className="flex items-center gap-1.5">
                <input type="checkbox" checked={binIds.includes(b.id)} onChange={() => setBins(s => (s.includes(b.id) ? s.filter(x => x !== b.id) : s.length < 500 ? [...s, b.id] : s))} className="accent-[var(--brand)]" />
                <span className="font-mono">{b.code}</span>
              </label>
            ))}
          </div>
        </FlowField>
      ) : null}
      {type === 'SKU' ? (
        <FlowField label="Product" required>
          {product ? (
            <div className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[0.9rem]">
              <span className="flex-1">
                {product.name} <span className="font-mono text-ink-3">{product.sku}</span>
              </span>
              <button type="button" onClick={() => (setProduct(null), setText(''))} className="text-[0.84rem] font-semibold text-brand">
                Change
              </button>
            </div>
          ) : (
            <>
              <input value={text} onChange={e => setText(e.target.value)} placeholder="SKU or product name" className={fieldCls} aria-label="Product" />
              {(found.data ?? []).length ? (
                <ul className="mt-1 max-h-40 overflow-y-auto rounded-lg border border-line">
                  {found.data!.map(p => (
                    <li key={p.variantId}>
                      <button type="button" onClick={() => setProduct(p)} className="w-full px-3 py-2 text-left text-[0.86rem] hover:bg-muted">
                        {p.name} <span className="font-mono text-ink-3">{p.sku}</span> · {nf(p.physical)}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
        </FlowField>
      ) : null}
      {type === 'ABC' ? (
        <FlowField label="ABC class" required>
          <select value={abc} onChange={e => setAbc(e.target.value as Abc)} className={fieldCls} aria-label="ABC class">
            {ABC.map(a => (
              <option key={a} value={a}>
                Class {a}
              </option>
            ))}
          </select>
        </FlowField>
      ) : null}
      <FlowField label="Count team (first = lead)">
        <CounterPicker value={team} onChange={setTeam} />
      </FlowField>
      <label className="flex items-center gap-2 text-[0.88rem]">
        <input type="checkbox" checked={blind} onChange={e => setBlind(e.target.checked)} className="size-4 accent-[var(--brand)]" /> Blind count (counters do not see the system quantity)
      </label>
      <FlowField label="Due date">
        <input type="date" value={due} onChange={e => setDue(e.target.value)} className={fieldCls} aria-label="Due date" />
      </FlowField>
      <FlowField label="Remarks">
        <input value={remarks} onChange={e => setRemarks(e.target.value.slice(0, 500))} className={fieldCls} aria-label="Remarks" />
      </FlowField>
    </FieldModal>
  );
}

/** Create or edit a recurring schedule (POST counts/schedules, PUT …/{id} with expectedVersion). */
export function ScheduleModal({schedule, onClose, onDone}: {schedule: Schedule | null; onClose: () => void; onDone: () => void}) {
  const {warehouseId} = useDashScope();
  const grid = useLoad(sig => (warehouseId ? storageRepository.grid({warehouseId}, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const [name, setName] = useState(schedule?.name ?? '');
  const [abcClass, setAbc] = useState<Abc | ''>(schedule?.abcClass ?? 'A');
  const [zoneId, setZone] = useState(schedule?.zoneId ?? '');
  const [frequency, setFreq] = useState<Frequency>(schedule?.frequency ?? 'WEEKLY');
  const [next, setNext] = useState(schedule ? schedule.nextCountAt.slice(0, 16) : '');
  const [blind, setBlind] = useState(schedule?.blind ?? true);
  const [counter, setCounter] = useState<string[]>(schedule?.counterId ? [schedule.counterId] : []);
  const [active, setActive] = useState(schedule?.active ?? true);
  const write = useWrite();
  const save = async () => {
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = 'Name the schedule.';
    if (!next) errs.nextCountAt = 'Pick the first run.';
    if (!abcClass && !zoneId) errs.scope = 'Pick an ABC class or a zone.';
    if (!warehouseId) errs.warehouseId = 'Pick a warehouse in the header.';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const body = {name: name.trim(), abcClass: abcClass || null, zoneId: zoneId || null, frequency, nextCountAt: new Date(next).toISOString(), blind, counterId: counter[0] ?? null, active};
    const r = await write.run(key => (schedule ? C.updateSchedule(schedule.id, schedule.version, body, key) : C.createSchedule({...body, warehouseId: warehouseId!}, key)), {
      success: schedule ? 'Schedule saved' : 'Schedule created',
      reload: onDone,
    });
    if (r) onDone();
  };
  return (
    <FieldModal open title={schedule ? 'Edit schedule' : 'New count schedule'} sub="Each run creates a count (ABC class or zone scope) and re-arms itself." primary="Save schedule" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Name" required>
        <input value={name} onChange={e => setName(e.target.value.slice(0, 80))} placeholder="A-class weekly" className={fieldCls} aria-label="Name" />
      </FlowField>
      <FlowField label="ABC class">
        <select value={abcClass} onChange={e => setAbc(e.target.value as Abc | '')} className={fieldCls} aria-label="ABC class">
          <option value="">—</option>
          {ABC.map(a => (
            <option key={a} value={a}>
              Class {a}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Zone">
        <select value={zoneId} onChange={e => setZone(e.target.value)} className={fieldCls} aria-label="Zone">
          <option value="">—</option>
          {(grid.data?.zones ?? []).map(z => (
            <option key={z.id} value={z.id}>
              {z.code} · {z.name}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Frequency" required>
        <select value={frequency} onChange={e => setFreq(e.target.value as Frequency)} className={fieldCls} aria-label="Frequency">
          {FREQUENCIES.map(f => (
            <option key={f} value={f}>
              {label(f)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Next run" required>
        <input type="datetime-local" value={next} onChange={e => setNext(e.target.value)} className={fieldCls} aria-label="Next run" />
      </FlowField>
      <FlowField label="Counter">
        <CounterPicker single value={counter} onChange={setCounter} />
      </FlowField>
      <label className="flex items-center gap-2 text-[0.88rem]">
        <input type="checkbox" checked={blind} onChange={e => setBlind(e.target.checked)} className="size-4 accent-[var(--brand)]" /> Blind count
      </label>
      <label className="flex items-center gap-2 text-[0.88rem]">
        <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} className="size-4 accent-[var(--brand)]" /> Active
      </label>
    </FieldModal>
  );
}

/** A reason prompt for pause / cancel / unfreeze. */
export function ReasonModal({title, sub, primary, tone, onClose, onSubmit, busy, error}: {title: string; sub: string; primary: string; tone?: 'red'; onClose: () => void; onSubmit: (reason: string) => void; busy: boolean; error?: string}) {
  const [reason, setReason] = useState('');
  return (
    <FieldModal open title={title} sub={sub} primary={primary} onPrimary={() => onSubmit(reason.trim())} onClose={onClose} busy={busy} disabled={reason.trim().length < 5} error={error} tone={tone}>
      <FlowField label="Reason (5+ characters)" required>
        <input value={reason} onChange={e => setReason(e.target.value.slice(0, 500))} className={fieldCls} aria-label="Reason" autoFocus />
      </FlowField>
    </FieldModal>
  );
}
