'use client';
/** 09 / 2 Cold Chain (D-77 W10 / W13, D-78 C22 humidity). */
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {FieldModal} from '@/components/gate/FieldModal';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {ComingSoon} from '@/components/ui/ApiStates';
import {isApiError} from '@/api/errors';
import {toast} from '@/store';
import {qualityRepository as R, type ColdRoom, type ColdDevice, type Excursion, type AlarmPolicy, type StabilityPolicy, type AlarmInput, type StabilityInput} from '@/repositories/quality.repository';
import {QUALITY_FLOW, QK, useQScope, QPill, Tabs, Lookup, Facts, Note, CsvButton, nf, pct, temp, dateText, humanize, btn, primary} from '../QualityFlow';
import {Timeline} from './SamplingScreen';
import {DetailModal, KeyList, Loaded, ReasonModal, Input, Select, MiniFilter, useKeyset, useWrite, errorsText, num, todayYmd, addDaysYmd} from './kit';

type View = 'rooms' | 'excursions' | 'devices' | 'reports' | 'policies' | 'qualification' | 'assets';

export function ColdChainScreen() {
  const [view, setView] = useState<View>('rooms');
  return (
    <GFPage cfg={QUALITY_FLOW} slug="cold-chain" section="Cold Chain" sectionSub="Linked temperature sensors for cold rooms and reefers; excursions move affected lots to quarantine review.">
      <GFCard
        title="Cold-chain sensors"
        action={
          <span className="inline-flex items-center gap-1 text-[0.74rem] text-ink-2">
            Bluetooth pairing <ComingSoon label="Future" />
          </span>
        }>
        <Tabs
          tabs={[
            {key: 'rooms', label: 'Rooms'},
            {key: 'excursions', label: 'Excursions'},
            {key: 'devices', label: 'Devices'},
            {key: 'reports', label: 'Reports & readings'},
            {key: 'policies', label: 'Policies'},
            {key: 'qualification', label: 'Qualification & calibration'},
            {key: 'assets', label: 'Assets & packing'},
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'rooms' ? (
          <Rooms />
        ) : view === 'excursions' ? (
          <Excursions />
        ) : view === 'devices' ? (
          <Devices />
        ) : view === 'reports' ? (
          <Reports />
        ) : view === 'policies' ? (
          <Policies />
        ) : view === 'qualification' ? (
          <Qualification />
        ) : (
          <Assets />
        )}
      </GFCard>
    </GFPage>
  );
}

const PickWh = () => <Note tone="orange">Select one warehouse in the top bar to see this view.</Note>;

/* ── rooms (dashboard + room detail) ── */
function Rooms() {
  const s = useQScope();
  const [room, setRoom] = useState<string | null>(null);
  const res = useLoad(sig => (s.warehouseId ? R.coldDashboard(s.warehouseId, {signal: sig}) : Promise.resolve(undefined)), [s.warehouseId]);
  if (!s.warehouseId) return <PickWh />;
  return (
    <Loaded res={res}>
      {d => (
        <>
          <div className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Open excursions" value={nf(d.excursions.open)} hint={`${nf(d.excursions.recovered)} recovered · ${nf(d.excursions.investigating)} investigating`} />
            <Stat label="Stock on hold (excursions)" value={nf(d.activeHolds)} hint="Open quality holds" />
            <Stat label="Cold orders due" value={nf(d.coldOrdersQueue)} hint="Next 24 h" />
            <Stat
              label="Sensors online"
              value={`${nf(d.deviceHealth.online)} / ${nf(d.deviceHealth.sensors)}`}
              hint={`${nf(d.deviceHealth.neverReported)} never reported · ${nf(d.deviceHealth.calibrationDue30d)} calibration due`}
            />
          </div>
          {d.rooms.length === 0 ? (
            <Note>No cold rooms with active sensors.</Note>
          ) : (
            <RTable head={['Room', 'Class', 'Range', 'Temperature', 'Humidity', 'Occupancy', 'Sensors', 'State']}>
              {d.rooms.map(r => (
                <tr key={r.zoneId} className="cursor-pointer hover:bg-muted/40" onClick={() => setRoom(r.zoneId)}>
                  <RTd className="font-semibold">
                    {r.name} <span className="text-ink-3">{r.code}</span>
                  </RTd>
                  <RTd>{humanize(r.temperatureClass)}</RTd>
                  <RTd>{r.minC === null || r.maxC === null ? '—' : `${r.minC}–${r.maxC} °C`}</RTd>
                  <RTd>{temp(r.tempC)}</RTd>
                  <RTd>{r.humidityPct === null ? '—' : `${r.humidityPct}%`}</RTd>
                  <RTd>{r.occupancy.pct === null ? nf(r.occupancy.units) : `${pct(r.occupancy.pct)} (${nf(r.occupancy.units)})`}</RTd>
                  <RTd>
                    {r.sensors - r.sensorsOffline}/{r.sensors}
                  </RTd>
                  <RTd>
                    <QPill status={r.state} label={r.openExcursion ? `${r.openExcursion.excNo}` : undefined} />
                  </RTd>
                </tr>
              ))}
            </RTable>
          )}
          <p className="mt-2 text-[0.72rem] text-ink-3">As of {dateText(d.asOf, true)}</p>
          {room ? <RoomModal warehouseId={d.warehouseId} zoneId={room} onClose={() => setRoom(null)} /> : null}
        </>
      )}
    </Loaded>
  );
}

function Stat({label, value, hint}: {label: string; value: string; hint?: string}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-3">
      <p className="text-[0.72rem] text-ink-2">{label}</p>
      <p className="mt-0.5 text-[1.3rem] font-bold">{value}</p>
      {hint ? <p className="text-[0.7rem] text-ink-3">{hint}</p> : null}
    </div>
  );
}

function RoomModal({warehouseId, zoneId, onClose}: {warehouseId: string; zoneId: string; onClose: () => void}) {
  const [win, setWin] = useState<'6h' | '24h' | '7d'>('24h');
  const res = useLoad(sig => R.coldRoom(zoneId, {warehouseId, window: win}, {signal: sig}), [zoneId, warehouseId, win]);
  return (
    <DetailModal open wide title={res.data ? `${res.data.name} (${res.data.code})` : 'Cold room'} sub={res.data ? humanize(res.data.temperatureClass) : null} onClose={onClose}>
      <Tabs
        tabs={[
          {key: '6h', label: '6 h'},
          {key: '24h', label: '24 h'},
          {key: '7d', label: '7 days'},
        ]}
        value={win}
        onChange={setWin}
      />
      <Loaded res={res}>
        {r => (
          <>
            <Facts
              rows={[
                ['Limits', r.limits ? `${r.limits.minC}–${r.limits.maxC} °C (hard ${r.limits.hardMinC}–${r.limits.hardMaxC})` : '—'],
                ['Escalation', r.limits ? `warn ${r.limits.warnAfterMin}′ · critical ${r.limits.criticalAfterMin}′ · hold ${r.limits.holdAfterMin}′` : '—'],
                ['Humidity', r.humidityPct === null ? '—' : `${r.humidityPct}%`],
                ['Occupancy', `${nf(r.occupancy.units)} / ${r.capacity.units ? nf(r.capacity.units) : '—'} units`],
              ]}
            />
            <TempChart room={r} />
            <RTable head={['Bay', 'Units', 'Batches']} minW={360}>
              {r.bays.map(b => (
                <tr key={b.binId}>
                  <RTd>{b.code ?? b.binId.slice(0, 8)}</RTd>
                  <RTd>{nf(b.units)}</RTd>
                  <RTd>{nf(b.batches)}</RTd>
                </tr>
              ))}
            </RTable>
            {r.excursions.length ? <ExcursionTable rows={r.excursions} /> : <Note>No excursions in this window.</Note>}
          </>
        )}
      </Loaded>
    </DetailModal>
  );
}

/** Mean temperature per timestamp across the room's sensors, with the limit band. */
function TempChart({room}: {room: ColdRoom}) {
  const pts = room.series;
  if (pts.length < 2) return <Note>Not enough readings to draw a chart.</Note>;
  const byAt = new Map<string, number[]>();
  for (const p of pts) byAt.set(p.at, [...(byAt.get(p.at) ?? []), p.tempC]);
  const rows = [...byAt]
    .map(([at, v]) => ({
      t: Date.parse(at),
      v: v.reduce((a, b) => a + b, 0) / v.length,
    }))
    .sort((a, b) => a.t - b.t);
  const lo = Math.min(...rows.map(r => r.v), room.limits?.minC ?? Infinity) - 1;
  const hi = Math.max(...rows.map(r => r.v), room.limits?.maxC ?? -Infinity) + 1;
  const t0 = rows[0].t;
  const t1 = rows[rows.length - 1].t || t0 + 1;
  const W = 720;
  const H = 180;
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * W;
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full rounded-lg bg-surface-2" role="img" aria-label="Temperature trend">
        {room.limits ? <rect x={0} y={y(room.limits.maxC)} width={W} height={Math.max(0, y(room.limits.minC) - y(room.limits.maxC))} className="fill-green-soft" /> : null}
        <polyline fill="none" strokeWidth={2} className="stroke-brand" points={rows.map(r => `${x(r.t).toFixed(1)},${y(r.v).toFixed(1)}`).join(' ')} />
      </svg>
      <figcaption className="mt-1 flex justify-between text-[0.7rem] text-ink-3">
        <span>{dateText(new Date(t0).toISOString(), true)}</span>
        <span>
          {lo.toFixed(1)}–{hi.toFixed(1)} °C
        </span>
        <span>{dateText(new Date(t1).toISOString(), true)}</span>
      </figcaption>
    </figure>
  );
}

/* ── excursions ── */
const EXC_STATUS = [
  {key: 'ACTIVE', label: 'Active'},
  {key: 'OPEN', label: 'Out of range'},
  {key: 'RECOVERED', label: 'Back in range'},
  {key: 'UNDER_INVESTIGATION', label: 'Investigating'},
  {key: 'CLOSED', label: 'Closed'},
  {key: 'DISMISSED', label: 'Dismissed'},
  {key: '', label: 'All'},
] as const;

function Excursions() {
  const s = useQScope();
  const [status, setStatus] = useState<string>('ACTIVE');
  const [raise, setRaise] = useState(false);
  const list = useKeyset((cursor, signal) => R.excursions({warehouseId: s.warehouseId, status: status || undefined, cursor}, {signal}), [s.warehouseId, status]);
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Tabs tabs={EXC_STATUS} value={status} onChange={setStatus} />
        {s.single && s.can(QK.coldManage) ? (
          <button type="button" className={primary} onClick={() => setRaise(true)}>
            Raise excursion
          </button>
        ) : null}
      </div>
      <KeyList res={list} empty="No excursions.">
        {items => <ExcursionTable rows={items} onChanged={list.reload} />}
      </KeyList>
      {raise && s.warehouseId ? <RaiseExcursion warehouseId={s.warehouseId} onClose={() => setRaise(false)} onDone={list.reload} /> : null}
    </>
  );
}

function ExcursionTable({rows, onChanged}: {rows: Excursion[]; onChanged?: () => void}) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <RTable head={['Excursion', 'Kind', 'Level', 'Started', 'Minutes out', 'Peak', 'Holds', 'Status']}>
        {rows.map(e => (
          <tr key={e.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(e.id)}>
            <RTd className="font-semibold">{e.excNo}</RTd>
            <RTd>{humanize(e.kind)}</RTd>
            <RTd>
              <QPill status={e.level >= 2 ? 'CRITICAL' : 'PENDING'} label={e.levelLabel} />
            </RTd>
            <RTd>{dateText(e.startedAt, true)}</RTd>
            <RTd>{nf(e.minutesOut)}</RTd>
            <RTd>{temp(e.peakC)}</RTd>
            <RTd>{e.holdIds.length}</RTd>
            <RTd>
              <QPill status={e.status} label={e.statusLabel} />
            </RTd>
          </tr>
        ))}
      </RTable>
      {open ? <ExcursionModal id={open} onClose={() => setOpen(null)} onChanged={onChanged} /> : null}
    </>
  );
}

function ExcursionModal({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged?: () => void}) {
  const s = useQScope();
  const res = useLoad(sig => R.excursion(id, {signal: sig}), [id]);
  const w = useWrite();
  const [step, setStep] = useState<'acknowledge' | 'dismiss' | 'close' | null>(null);
  const reload = () => (res.retry(), onChanged?.());
  const e = res.data;
  const m = e ? s.can(QK.coldManage) : false;
  const st = e?.status;
  return (
    <DetailModal
      open
      wide
      title={e ? `Excursion ${e.excNo}` : 'Excursion'}
      sub={e ? <QPill status={e.status} label={e.statusLabel} /> : null}
      onClose={onClose}
      actions={
        e ? (
          <>
            <CsvButton path={R.excursionCsvPath(e.id)} name={`${e.excNo}.csv`} label="Readings CSV" />
            {m && !e.acknowledgedAt && (st === 'OPEN' || st === 'RECOVERED' || st === 'UNDER_INVESTIGATION') ? (
              <button type="button" className={btn} onClick={() => setStep('acknowledge')}>
                Acknowledge
              </button>
            ) : null}
            {m && st === 'RECOVERED' ? (
              <button
                type="button"
                className={btn}
                disabled={w.busy}
                onClick={async () => {
                  const r = await w.run(k => R.excursionStep(e.id, 'investigate', {expectedVersion: e.version}, k), {
                    success: 'Investigation opened (see Exceptions & Investigation)',
                    reload,
                    onError: err => {
                      if (isApiError(err) && err.status === 409 && (err.details as {reason?: string} | undefined)?.reason === 'INVESTIGATION_EXISTS') {
                        toast.error('An investigation already exists', 'Open it from Exceptions & Investigation.');
                        reload();
                        return true;
                      }
                      return false;
                    },
                  });
                  if (r) reload();
                }}>
                Investigate
              </button>
            ) : null}
            {m && (st === 'OPEN' || st === 'RECOVERED') && e.holdIds.length === 0 ? (
              <button type="button" className={btn} onClick={() => setStep('dismiss')}>
                Dismiss (sensor fault)
              </button>
            ) : null}
            {m && (st === 'RECOVERED' || st === 'UNDER_INVESTIGATION') ? (
              <button type="button" className={primary} onClick={() => setStep('close')}>
                Close
              </button>
            ) : null}
          </>
        ) : null
      }>
      <Loaded res={res}>
        {e => (
          <>
            <Facts
              rows={[
                ['Device', e.device ? `${e.device.name} (${e.device.code})` : '—'],
                ['Kind / level', `${humanize(e.kind)} · ${e.levelLabel}`],
                ['Started / ended', `${dateText(e.startedAt, true)} / ${dateText(e.endedAt, true)}`],
                ['Minutes out of range', nf(e.minutesOut)],
                ['Peak / last', `${temp(e.peakC)} / ${temp(e.lastC)}`],
                ['MKT', temp(e.mktC)],
                ['Quality holds', String(e.holdIds.length)],
                ['Investigation', e.investigationId ? 'Open in Exceptions & Investigation' : '—'],
                ['Acknowledged', e.acknowledgedAt ? dateText(e.acknowledgedAt, true) : '—'],
                ['Reason', e.reason ?? e.closeReason ?? '—'],
              ]}
            />
            {e.status === 'OPEN' && e.holdIds.length ? <Note tone="orange">Stock is on hold: the excursion must recover before it can be investigated or closed.</Note> : null}
            <RTable head={['Hour', 'Min', 'Max', 'Avg', 'Readings']} minW={460}>
              {e.evidence.map(h => (
                <tr key={h.hour}>
                  <RTd>{dateText(h.hour, true)}</RTd>
                  <RTd>{temp(h.minC)}</RTd>
                  <RTd>{temp(h.maxC)}</RTd>
                  <RTd>{temp(h.avgC)}</RTd>
                  <RTd>{nf(h.readings)}</RTd>
                </tr>
              ))}
            </RTable>
            <Timeline
              rows={e.history.map(h => ({
                at: h.createdAt,
                text: humanize(h.action.replace(/^cold_excursion\./, '')),
                note: h.reason,
              }))}
            />
            {step ? (
              <ReasonModal
                open
                title={`${humanize(step)} · ${e.excNo}`}
                label={step === 'acknowledge' ? 'Note' : 'Reason'}
                optional={step === 'acknowledge'}
                primary={humanize(step)}
                tone={step === 'dismiss' ? 'red' : 'brand'}
                success={`Excursion ${step === 'acknowledge' ? 'acknowledged' : step === 'dismiss' ? 'dismissed' : 'closed'}`}
                onClose={() => setStep(null)}
                reload={reload}
                submit={(text, k) => R.excursionStep(e.id, step, step === 'acknowledge' ? {expectedVersion: e.version, note: text || undefined} : {expectedVersion: e.version, reason: text}, k)}
              />
            ) : null}
          </>
        )}
      </Loaded>
    </DetailModal>
  );
}

function RaiseExcursion({warehouseId, onClose, onDone}: {warehouseId: string; onClose: () => void; onDone: () => void}) {
  const sensors = useLoad(sig => R.devices({warehouseId, kind: 'SENSOR', status: 'ACTIVE', limit: 100}, {signal: sig}), [warehouseId]);
  const [deviceId, setDeviceId] = useState('');
  const [tempC, setTempC] = useState('');
  return (
    <ReasonModal
      open
      title="Raise excursion"
      sub="Manual excursion on a sensor (e.g. a reading seen on a display)."
      primary="Raise"
      success="Excursion raised"
      onClose={onClose}
      reload={onDone}
      submit={(reason, k) => R.raiseExcursion({deviceId, tempC: num(tempC) ?? null, reason}, k)}>
      <Select
        label="Sensor"
        value={deviceId}
        onChange={setDeviceId}
        required
        options={[
          {value: '', label: 'Choose a sensor'},
          ...(sensors.data?.items ?? []).map(d => ({
            value: d.id,
            label: `${d.name} (${d.code})`,
          })),
        ]}
      />
      <Input label="Temperature °C" type="number" value={tempC} onChange={setTempC} placeholder="Last reading if empty" />
    </ReasonModal>
  );
}

/* ── devices ── */
function Devices() {
  const s = useQScope();
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [open, setOpen] = useState<string | null>(null);
  const [create, setCreate] = useState(false);
  const list = useKeyset(
    (cursor, signal) =>
      R.devices(
        {
          warehouseId: s.warehouseId,
          kind: kind || undefined,
          status: status || undefined,
          cursor,
        },
        {signal},
      ),
    [s.warehouseId, kind, status],
  );
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-end gap-2">
        <MiniFilter
          label="Kind"
          value={kind}
          onChange={setKind}
          options={[
            {value: '', label: 'All kinds'},
            {value: 'SENSOR', label: 'Sensors'},
            {value: 'GATEWAY', label: 'Gateways'},
          ]}
        />
        <MiniFilter
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            {value: 'ACTIVE', label: 'Active'},
            {value: 'RETIRED', label: 'Retired'},
            {value: '', label: 'All'},
          ]}
        />
        {s.single && s.can(QK.coldManage) ? (
          <button type="button" className={primary} onClick={() => setCreate(true)}>
            Add device
          </button>
        ) : null}
      </div>
      <KeyList res={list} empty="No devices.">
        {items => (
          <RTable head={['Code', 'Name', 'Kind', 'Last reading', 'Temperature', 'Calibrated until', 'Online', 'Status']}>
            {items.map(d => (
              <tr key={d.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(d.id)}>
                <RTd className="font-semibold">{d.code}</RTd>
                <RTd>{d.name}</RTd>
                <RTd>{humanize(d.kind)}</RTd>
                <RTd>{dateText(d.lastReadingAt, true)}</RTd>
                <RTd>{temp(d.lastTempC)}</RTd>
                <RTd>{dateText(d.calibratedUntil)}</RTd>
                <RTd>{d.online ? <QPill status="OK" label="Online" /> : <QPill status="FAILED" label="Offline" />}</RTd>
                <RTd>
                  <QPill status={d.status} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open ? <DeviceModal id={open} onClose={() => setOpen(null)} onChanged={list.reload} /> : null}
      {create && s.warehouseId ? <DeviceForm warehouseId={s.warehouseId} onClose={() => setCreate(false)} onDone={list.reload} /> : null}
    </>
  );
}

function DeviceForm({warehouseId, device, onClose, onDone}: {warehouseId: string; device?: ColdDevice; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [f, setF] = useState({
    kind: device?.kind ?? 'SENSOR',
    code: device?.code ?? '',
    name: device?.name ?? '',
    zoneId: device?.zoneId ?? '',
    gatewayId: device?.gatewayId ?? '',
    model: device?.model ?? '',
    serialNo: device?.serialNo ?? '',
    intervalSeconds: String(device?.intervalSeconds ?? 300),
  });
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({...x, [k]: v}));
  const sensor = f.kind === 'SENSOR';
  return (
    <FieldModal
      open
      title={device ? `Edit ${device.code}` : 'Add device'}
      primary={device ? 'Save' : 'Add device'}
      busy={w.busy}
      disabled={!f.name.trim() || (!device && !f.code.trim())}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const common = {
          name: f.name.trim(),
          zoneId: sensor ? f.zoneId || null : null,
          gatewayId: sensor ? f.gatewayId || null : null,
          model: f.model || null,
          serialNo: f.serialNo || null,
          intervalSeconds: Number(f.intervalSeconds) || undefined,
        };
        const r = await w.run(
          k =>
            device
              ? R.updateDevice(device.id, {expectedVersion: device.version, ...common}, k)
              : R.createDevice(
                  {
                    warehouseId,
                    kind: f.kind as 'SENSOR' | 'GATEWAY',
                    code: f.code.trim(),
                    ...common,
                  },
                  k,
                ),
          {success: device ? 'Device saved' : 'Device added', reload: onDone},
        );
        if (r) {
          onDone();
          onClose();
        }
      }}>
      {!device ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Kind"
            value={f.kind}
            onChange={set('kind')}
            options={[
              {value: 'SENSOR', label: 'Sensor'},
              {value: 'GATEWAY', label: 'Gateway'},
            ]}
            required
          />
          <Input label="Code" value={f.code} onChange={set('code')} required placeholder="A-Z, 0-9, - _" error={w.fieldErrors['body.code']} />
        </div>
      ) : null}
      <Input label="Name" value={f.name} onChange={set('name')} required />
      {sensor ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Cold room (zone ID)" value={f.zoneId} onChange={set('zoneId')} error={w.fieldErrors['body.zoneId']} />
          <Input label="Gateway ID" value={f.gatewayId} onChange={set('gatewayId')} error={w.fieldErrors['body.gatewayId']} />
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Model" value={f.model} onChange={set('model')} />
        <Input label="Serial no." value={f.serialNo} onChange={set('serialNo')} />
        <Input label="Interval (s)" type="number" value={f.intervalSeconds} onChange={set('intervalSeconds')} />
      </div>
    </FieldModal>
  );
}

function DeviceModal({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const s = useQScope();
  const res = useLoad(sig => R.device(id, {signal: sig}), [id]);
  const w = useWrite();
  const [act, setAct] = useState<'edit' | 'retire' | 'reading' | 'calibration' | {revoke: string} | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const reload = () => (res.retry(), onChanged());
  const d = res.data;
  const m = d ? s.can(QK.coldManage) && d.status === 'ACTIVE' : false;
  return (
    <DetailModal
      open
      wide
      title={d ? `${d.name} (${d.code})` : 'Device'}
      sub={d ? <QPill status={d.status} /> : null}
      onClose={onClose}
      actions={
        d && m ? (
          <>
            <button type="button" className={btn} onClick={() => setAct('edit')}>
              Edit
            </button>
            {d.kind === 'SENSOR' ? (
              <>
                <button type="button" className={btn} onClick={() => setAct('reading')}>
                  Manual reading
                </button>
                <button type="button" className={btn} onClick={() => setAct('calibration')}>
                  Add calibration
                </button>
              </>
            ) : (
              <button
                type="button"
                className={btn}
                disabled={w.busy}
                onClick={async () => {
                  const r = await w.run(k => R.issueKey(d.id, k), {
                    success: 'Key issued',
                    reload,
                  });
                  if (r) {
                    setSecret(r.key);
                    reload();
                  }
                }}>
                Issue key
              </button>
            )}
            <button type="button" className={btn} onClick={() => setAct('retire')}>
              Retire
            </button>
          </>
        ) : null
      }>
      <Loaded res={res}>
        {d => (
          <>
            <Facts
              rows={[
                ['Kind', humanize(d.kind)],
                ['Zone', d.zoneId ?? '—'],
                ['Gateway', d.gatewayId ?? '—'],
                ['Model / serial', `${d.model ?? '—'} / ${d.serialNo ?? '—'}`],
                ['Interval', `${d.intervalSeconds} s`],
                ['Calibrated until', dateText(d.calibratedUntil)],
                ['Last reading', `${dateText(d.lastReadingAt, true)} · ${temp(d.lastTempC)}`],
                ['Offline since', dateText(d.offlineSince, true)],
              ]}
            />
            {secret ? (
              <Note tone="orange">
                New key (shown once, send as X-Device-Key): <code className="break-all select-all">{secret}</code>
              </Note>
            ) : null}
            {d.kind === 'GATEWAY' ? (
              <RTable head={['Key', 'Created', 'Last used', 'Revoked', '']} minW={520}>
                {d.keys.map(k => (
                  <tr key={k.id}>
                    <RTd className="font-mono text-[0.74rem]">{k.kid}</RTd>
                    <RTd>{dateText(k.createdAt, true)}</RTd>
                    <RTd>{dateText(k.lastUsedAt, true)}</RTd>
                    <RTd>{dateText(k.revokedAt, true)}</RTd>
                    <RTd>
                      {m && !k.revokedAt ? (
                        <button type="button" className={btn} onClick={() => setAct({revoke: k.kid})}>
                          Revoke
                        </button>
                      ) : null}
                    </RTd>
                  </tr>
                ))}
              </RTable>
            ) : null}
            {act === 'edit' ? <DeviceForm warehouseId={d.warehouseId} device={d} onClose={() => setAct(null)} onDone={reload} /> : null}
            {act === 'retire' ? (
              <ReasonModal
                open
                title={`Retire ${d.code}`}
                primary="Retire"
                tone="red"
                success="Device retired"
                onClose={() => setAct(null)}
                reload={reload}
                submit={(reason, k) => R.retireDevice(d.id, {expectedVersion: d.version, reason}, k)}
              />
            ) : null}
            {act && typeof act === 'object' ? (
              <ReasonModal open title={`Revoke ${act.revoke}`} primary="Revoke" tone="red" success="Key revoked" onClose={() => setAct(null)} reload={reload} submit={(reason, k) => R.revokeKey(act.revoke, reason, k)} />
            ) : null}
            {act === 'reading' ? <ManualReading deviceId={d.id} onClose={() => setAct(null)} onDone={reload} /> : null}
            {act === 'calibration' ? <CalibrationForm deviceId={d.id} onClose={() => setAct(null)} onDone={reload} /> : null}
          </>
        )}
      </Loaded>
    </DetailModal>
  );
}

function ManualReading({deviceId, onClose, onDone}: {deviceId: string; onClose: () => void; onDone: () => void}) {
  const [at, setAt] = useState(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16));
  const [tempC, setTempC] = useState('');
  const [hum, setHum] = useState('');
  return (
    <ReasonModal
      open
      title="Manual reading"
      sub="Checked like a gateway reading: an out-of-range value opens an excursion."
      primary="Record"
      success="Reading recorded"
      onClose={onClose}
      reload={onDone}
      submit={(reason, k) =>
        R.manualReading(
          deviceId,
          {
            at: new Date(at).toISOString(),
            tempC: Number(tempC),
            humidity: num(hum) ?? null,
            reason,
          },
          k,
        )
      }>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Time" type="datetime-local" value={at} onChange={setAt} required />
        <Input label="Temperature °C" type="number" value={tempC} onChange={setTempC} required />
        <Input label="Humidity %" type="number" value={hum} onChange={setHum} />
      </div>
    </ReasonModal>
  );
}

function CalibrationForm({deviceId, onClose, onDone}: {deviceId: string; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [f, setF] = useState({
    calibratedAt: todayYmd(),
    validUntil: addDaysYmd(todayYmd(), 365),
    certificateNo: '',
  });
  const [file, setFile] = useState<File | null>(null);
  return (
    <FieldModal
      open
      title="Add calibration certificate"
      primary="Save"
      busy={w.busy}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(
          async k => {
            const receipt = file ? (await R.uploadDocument(file)).receipt : undefined;
            return R.createCalibration(
              {
                deviceId,
                calibratedAt: f.calibratedAt,
                validUntil: f.validUntil,
                certificateNo: f.certificateNo || null,
                receipt: receipt ?? null,
              },
              k,
            );
          },
          {success: 'Calibration saved'},
        );
        if (r) {
          onDone();
          onClose();
        }
      }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Calibrated on" type="date" value={f.calibratedAt} onChange={v => setF(x => ({...x, calibratedAt: v}))} required />
        <Input label="Valid until" type="date" value={f.validUntil} onChange={v => setF(x => ({...x, validUntil: v}))} required error={w.fieldErrors['body.validUntil']} />
      </div>
      <Input label="Certificate no." value={f.certificateNo} onChange={v => setF(x => ({...x, certificateNo: v}))} />
      <input type="file" accept="application/pdf,image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-[0.8rem]" aria-label="Certificate file" />
    </FieldModal>
  );
}

/* ── reports + readings ── */
function Reports() {
  const s = useQScope();
  const [range, setRange] = useState({
    from: addDaysYmd(todayYmd(), -6),
    to: todayYmd(),
  });
  const report = useLoad(sig => (s.warehouseId ? R.coldReport({warehouseId: s.warehouseId, ...range}, {signal: sig}) : Promise.resolve(undefined)), [s.warehouseId, range.from, range.to]);
  const readings = useKeyset((cursor, signal) => (s.warehouseId ? R.readings({warehouseId: s.warehouseId, ...range, cursor}, {signal}) : Promise.resolve({items: [], meta: {}})), [s.warehouseId, range.from, range.to]);
  if (!s.warehouseId) return <PickWh />;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <label className="text-[0.74rem] text-ink-2">
          From <input type="date" value={range.from} onChange={e => setRange(r => ({...r, from: e.target.value}))} className="h-8 rounded-lg border border-line bg-surface px-2" />
        </label>
        <label className="text-[0.74rem] text-ink-2">
          To <input type="date" value={range.to} onChange={e => setRange(r => ({...r, to: e.target.value}))} className="h-8 rounded-lg border border-line bg-surface px-2" />
        </label>
        <CsvButton path={R.coldReportCsvPath()} query={{warehouseId: s.warehouseId, ...range}} name={`cold-readings-${range.to}.csv`} label="Readings CSV" />
      </div>
      <Loaded res={report}>
        {r => (
          <RTable head={['Device', 'Readings', 'Sync', 'Min', 'Max', 'Avg', 'MKT', 'Excursions', 'Calibrated until']}>
            {r.devices.map(d => (
              <tr key={d.deviceId}>
                <RTd className="font-semibold">
                  {d.name} <span className="text-ink-3">{d.code}</span>
                </RTd>
                <RTd>
                  {nf(d.readings)} / {nf(d.expected)}
                </RTd>
                <RTd>{pct(d.syncPct)}</RTd>
                <RTd>{temp(d.minC)}</RTd>
                <RTd>{temp(d.maxC)}</RTd>
                <RTd>{temp(d.avgC)}</RTd>
                <RTd>{temp(d.mktC)}</RTd>
                <RTd>{nf(d.excursions)}</RTd>
                <RTd>{dateText(d.calibratedUntil)}</RTd>
              </tr>
            ))}
          </RTable>
        )}
      </Loaded>
      <h3 className="mt-4 mb-2 text-[0.86rem] font-semibold">Readings</h3>
      <KeyList res={readings} empty="No readings in this range.">
        {items => (
          <RTable head={['Time', 'Device', 'Temperature', 'Humidity', 'Source', 'Reason']}>
            {items.map(r => (
              <tr key={`${r.deviceId}${r.at}`}>
                <RTd>{dateText(r.at, true)}</RTd>
                <RTd>{r.deviceId.slice(0, 8)}</RTd>
                <RTd>{temp(r.tempC)}</RTd>
                <RTd>{r.humidity === null ? '—' : `${r.humidity}%`}</RTd>
                <RTd>{humanize(r.source)}</RTd>
                <RTd>{r.reason ?? '—'}</RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
    </>
  );
}

/* ── alarm + stability policies ── */
function Policies() {
  const [kind, setKind] = useState<'alarm' | 'stability'>('alarm');
  const [status, setStatus] = useState('');
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Tabs
          tabs={[
            {key: 'alarm', label: 'Alarm policies'},
            {key: 'stability', label: 'Stability policies'},
          ]}
          value={kind}
          onChange={setKind}
        />
        <MiniFilter
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            {value: '', label: 'All'},
            ...['DRAFT', 'ACTIVE', 'SUPERSEDED', 'RETIRED'].map(v => ({
              value: v,
              label: humanize(v),
            })),
          ]}
        />
      </div>
      {kind === 'alarm' ? <AlarmList status={status} /> : <StabilityList status={status} />}
    </>
  );
}

const policyKey = (p: {status: string}) => p.status;

function AlarmList({status}: {status: string}) {
  const s = useQScope();
  const [open, setOpen] = useState<AlarmPolicy | 'new' | null>(null);
  const list = useKeyset((cursor, signal) => R.alarmPolicies({status: status || undefined, cursor}, {signal}), [status]);
  return (
    <>
      {s.can(QK.coldManage) ? (
        <div className="mb-2 flex justify-end">
          <button type="button" className={primary} onClick={() => setOpen('new')}>
            New alarm policy
          </button>
        </div>
      ) : null}
      <KeyList res={list} empty="No alarm policies.">
        {items => (
          <RTable head={['Name', 'Scope', 'Range', 'Hard limits', 'Warn / crit / hold', 'Activated', 'Status']}>
            {items.map(p => (
              <tr key={p.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(p)}>
                <RTd className="font-semibold">{p.name}</RTd>
                <RTd>{p.scopeKey === 'ALL' ? 'Network default' : `Room ${p.scopeKey.slice(0, 8)}`}</RTd>
                <RTd>
                  {p.minC}–{p.maxC} °C
                </RTd>
                <RTd>
                  {p.hardMinC}–{p.hardMaxC} °C
                </RTd>
                <RTd>
                  {p.warnAfterMin}′ / {p.criticalAfterMin}′ / {p.holdAfterMin}′
                </RTd>
                <RTd>{dateText(p.activatedAt)}</RTd>
                <RTd>
                  <QPill status={policyKey(p)} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open === 'new' ? <AlarmForm onClose={() => setOpen(null)} onDone={list.reload} /> : open ? <PolicyModal kind="alarm" policy={open} onClose={() => setOpen(null)} onChanged={list.reload} /> : null}
    </>
  );
}

function StabilityList({status}: {status: string}) {
  const s = useQScope();
  const [open, setOpen] = useState<StabilityPolicy | 'new' | null>(null);
  const list = useKeyset((cursor, signal) => R.stabilityPolicies({status: status || undefined, cursor}, {signal}), [status]);
  return (
    <>
      {s.canGlobal(QK.qa) ? (
        <div className="mb-2 flex justify-end">
          <button type="button" className={primary} onClick={() => setOpen('new')}>
            New stability policy
          </button>
        </div>
      ) : null}
      <KeyList res={list} empty="No stability policies.">
        {items => (
          <RTable head={['Name', 'Scope', 'Range', 'Max excursion', 'Max MKT', 'Logger', 'Coolant', 'Status']}>
            {items.map(p => (
              <tr key={p.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(p)}>
                <RTd className="font-semibold">{p.name}</RTd>
                <RTd>{p.scopeKey.length > 12 ? `SKU ${p.scopeKey.slice(0, 8)}` : humanize(p.scopeKey)}</RTd>
                <RTd>
                  {p.minC}–{p.maxC} °C
                </RTd>
                <RTd>{nf(p.maxExcursionMinutes)} min</RTd>
                <RTd>{temp(p.maxMktC)}</RTd>
                <RTd>{p.requiresLogger ? 'Required' : 'No'}</RTd>
                <RTd>{p.coolant ?? '—'}</RTd>
                <RTd>
                  <QPill status={p.status} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open === 'new' ? <StabilityForm onClose={() => setOpen(null)} onDone={list.reload} /> : open ? <PolicyModal kind="stability" policy={open} onClose={() => setOpen(null)} onChanged={list.reload} /> : null}
    </>
  );
}

/** Policy detail with edit / activate / retire. Activation: maker ≠ activator (server SoD error shown as-is). */
function PolicyModal({kind, policy, onClose, onChanged}: {kind: 'alarm' | 'stability'; policy: AlarmPolicy | StabilityPolicy; onClose: () => void; onChanged: () => void}) {
  const s = useQScope();
  const res = useLoad<AlarmPolicy | StabilityPolicy>(sig => (kind === 'alarm' ? R.alarmPolicy(policy.id, {signal: sig}) : R.stabilityPolicy(policy.id, {signal: sig})), [policy.id, kind]);
  const [act, setAct] = useState<'edit' | 'activate' | 'retire' | null>(null);
  const [sod, setSod] = useState<string | null>(null);
  const reload = () => (res.retry(), onChanged());
  const p = res.data ?? policy;
  const draft = p.status === 'DRAFT';
  const key = kind === 'alarm' ? QK.coldManage : QK.qa;
  const canEdit = kind === 'alarm' ? s.can(key) : s.canGlobal(key);
  const canActivate = s.canGlobal(key);
  return (
    <DetailModal
      open
      title={p.name}
      sub={<QPill status={p.status} />}
      onClose={onClose}
      actions={
        <>
          {draft && canEdit ? (
            <button type="button" className={btn} onClick={() => setAct('edit')}>
              Edit draft
            </button>
          ) : null}
          {(draft && canEdit) || (p.status === 'ACTIVE' && canActivate) ? (
            <button type="button" className={btn} onClick={() => setAct('retire')}>
              Retire
            </button>
          ) : null}
          {draft && canActivate ? (
            <button type="button" className={primary} onClick={() => setAct('activate')}>
              Activate
            </button>
          ) : null}
        </>
      }>
      <Facts
        rows={[
          ['Scope', p.scopeKey],
          ['Range', `${p.minC}–${p.maxC} °C`],
          ...('hardMinC' in p
            ? ([
                ['Hard limits', `${p.hardMinC}–${p.hardMaxC} °C`],
                ['Escalation', `${p.warnAfterMin}′ / ${p.criticalAfterMin}′ / ${p.holdAfterMin}′`],
                ['Spike', p.spikeDeltaC ? `${p.spikeDeltaC} °C in ${p.spikeWithinSec} s` : '—'],
                ['Offline after', `${p.offlineAfterMin} min`],
              ] as [string, string][])
            : ([
                ['Max excursion', `${p.maxExcursionMinutes} min`],
                ['Max MKT', temp(p.maxMktC)],
                ['Logger / coolant', `${p.requiresLogger ? 'Required' : 'No'} / ${p.coolant ?? '—'}`],
                ['Max transit', p.maxTransitHours ? `${p.maxTransitHours} h` : '—'],
              ] as [string, string][])),
          ['Reference', p.reference ?? '—'],
          ['Created', dateText(p.createdAt, true)],
          ['Activated', p.activatedAt ? dateText(p.activatedAt, true) : '—'],
        ]}
      />
      {sod ? <Note tone="red">{sod}</Note> : null}
      {act === 'edit' ? (
        kind === 'alarm' ? (
          <AlarmForm policy={p as AlarmPolicy} onClose={() => setAct(null)} onDone={reload} />
        ) : (
          <StabilityForm policy={p as StabilityPolicy} onClose={() => setAct(null)} onDone={reload} />
        )
      ) : null}
      {act === 'retire' ? (
        <ReasonModal
          open
          title={`Retire ${p.name}`}
          primary="Retire"
          tone="red"
          success="Policy retired"
          onClose={() => setAct(null)}
          reload={reload}
          submit={(reason, k) => (kind === 'alarm' ? R.retireAlarm(p.id, {expectedVersion: p.version, reason}, k) : R.retireStability(p.id, {expectedVersion: p.version, reason}, k))}
        />
      ) : null}
      {act === 'activate' ? <ActivatePolicy kind={kind} p={p} onSod={setSod} onClose={() => setAct(null)} reload={reload} /> : null}
    </DetailModal>
  );
}

function ActivatePolicy({kind, p, onSod, onClose, reload}: {kind: 'alarm' | 'stability'; p: {id: string; name: string; version: number}; onSod: (m: string) => void; onClose: () => void; reload: () => void}) {
  const w = useWrite();
  const [reference, setReference] = useState('');
  const [remarks, setRemarks] = useState('');
  return (
    <FieldModal
      open
      title={`Activate ${p.name}`}
      sub="The current active policy of this scope is superseded. The maker cannot activate their own policy."
      primary="Activate"
      busy={w.busy}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const body = {
          expectedVersion: p.version,
          reference: reference || null,
          remarks: remarks || null,
        };
        const r = await w.run<unknown>(k => (kind === 'alarm' ? R.activateAlarm(p.id, body, k) : R.activateStability(p.id, body, k)), {
          success: 'Policy activated',
          reload,
          onError: e => {
            if (isApiError(e) && e.status === 403) {
              onSod(e.message);
              toast.error('Not allowed', e.message);
              onClose();
              return true;
            }
            return false;
          },
        });
        if (r) {
          reload();
          onClose();
        }
      }}>
      <Input label="Reference" value={reference} onChange={setReference} placeholder="SOP / change ref." />
      <Input label="Remarks" value={remarks} onChange={setRemarks} />
    </FieldModal>
  );
}

function AlarmForm({policy, onClose, onDone}: {policy?: AlarmPolicy; onClose: () => void; onDone: () => void}) {
  const s = useQScope();
  const w = useWrite();
  const init = (n: number | null | undefined, d = '') => (n === null || n === undefined ? d : String(n));
  const [f, setF] = useState({
    name: policy?.name ?? '',
    zoneId: '',
    minC: init(policy?.minC),
    maxC: init(policy?.maxC),
    hardMinC: init(policy?.hardMinC),
    hardMaxC: init(policy?.hardMaxC),
    warnAfterMin: init(policy?.warnAfterMin, '15'),
    criticalAfterMin: init(policy?.criticalAfterMin, '30'),
    holdAfterMin: init(policy?.holdAfterMin, '60'),
    offlineAfterMin: init(policy?.offlineAfterMin, '30'),
    remarks: policy?.remarks ?? '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({...x, [k]: v}));
  const body: Omit<AlarmInput, 'warehouseId' | 'zoneId'> = {
    name: f.name.trim(),
    minC: Number(f.minC),
    maxC: Number(f.maxC),
    hardMinC: Number(f.hardMinC),
    hardMaxC: Number(f.hardMaxC),
    warnAfterMin: Number(f.warnAfterMin),
    criticalAfterMin: Number(f.criticalAfterMin),
    holdAfterMin: Number(f.holdAfterMin),
    offlineAfterMin: Number(f.offlineAfterMin),
    remarks: f.remarks || null,
  };
  return (
    <FieldModal
      open
      title={policy ? `Edit ${policy.name}` : 'New alarm policy'}
      sub={policy ? 'Draft only; the scope cannot change.' : 'Room scope needs the room (zone) of the selected warehouse; a network default needs a global grant.'}
      primary={policy ? 'Save draft' : 'Create draft'}
      busy={w.busy}
      disabled={!f.name.trim() || [f.minC, f.maxC, f.hardMinC, f.hardMaxC].some(v => v === '')}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(
          k =>
            policy
              ? R.updateAlarm(policy.id, {...body, expectedVersion: policy.version}, k)
              : R.createAlarm(
                  {
                    ...body,
                    zoneId: f.zoneId || null,
                    warehouseId: f.zoneId ? (s.warehouseId ?? null) : null,
                  },
                  k,
                ),
          {success: 'Policy saved', reload: onDone},
        );
        if (r) {
          onDone();
          onClose();
        }
      }}>
      <Input label="Name" value={f.name} onChange={set('name')} required />
      {!policy ? <Input label="Room (zone ID)" value={f.zoneId} onChange={set('zoneId')} placeholder="Empty = network default" error={w.fieldErrors['body.zoneId']} /> : null}
      <div className="grid gap-3 sm:grid-cols-4">
        <Input label="Min °C" type="number" value={f.minC} onChange={set('minC')} required />
        <Input label="Max °C" type="number" value={f.maxC} onChange={set('maxC')} required />
        <Input label="Hard min °C" type="number" value={f.hardMinC} onChange={set('hardMinC')} required error={w.fieldErrors['body.hardMinC']} />
        <Input label="Hard max °C" type="number" value={f.hardMaxC} onChange={set('hardMaxC')} required error={w.fieldErrors['body.hardMaxC']} />
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Input label="Warn after (min)" type="number" value={f.warnAfterMin} onChange={set('warnAfterMin')} />
        <Input label="Critical after" type="number" value={f.criticalAfterMin} onChange={set('criticalAfterMin')} error={w.fieldErrors['body.criticalAfterMin']} />
        <Input label="Hold after" type="number" value={f.holdAfterMin} onChange={set('holdAfterMin')} />
        <Input label="Offline after" type="number" value={f.offlineAfterMin} onChange={set('offlineAfterMin')} />
      </div>
      <Input label="Remarks" value={f.remarks} onChange={set('remarks')} />
    </FieldModal>
  );
}

function StabilityForm({policy, onClose, onDone}: {policy?: StabilityPolicy; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [f, setF] = useState({
    name: policy?.name ?? '',
    scopeKey: policy?.scopeKey ?? 'CC_REF',
    minC: String(policy?.minC ?? ''),
    maxC: String(policy?.maxC ?? ''),
    maxExcursionMinutes: String(policy?.maxExcursionMinutes ?? '60'),
    maxMktC: policy?.maxMktC === null || policy?.maxMktC === undefined ? '' : String(policy.maxMktC),
    requiresLogger: policy?.requiresLogger ?? true,
    coolant: policy?.coolant ?? '',
    maxTransitHours: policy?.maxTransitHours ? String(policy.maxTransitHours) : '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({...x, [k]: v}));
  const body: StabilityInput = {
    name: f.name.trim(),
    scopeKey: f.scopeKey.trim(),
    minC: Number(f.minC),
    maxC: Number(f.maxC),
    maxExcursionMinutes: Number(f.maxExcursionMinutes),
    maxMktC: num(f.maxMktC) ?? null,
    requiresLogger: f.requiresLogger,
    coolant: f.coolant || null,
    maxTransitHours: num(f.maxTransitHours) ?? null,
  };
  return (
    <FieldModal
      open
      title={policy ? `Edit ${policy.name}` : 'New stability policy'}
      sub="Scope: a temperature class (AMBIENT, AMB_CTL, CC_REF, CC_FRZ) or a variant ID. QA (global) only."
      primary={policy ? 'Save draft' : 'Create draft'}
      busy={w.busy}
      disabled={!f.name.trim() || f.minC === '' || f.maxC === ''}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(k => (policy ? R.updateStability(policy.id, {...body, expectedVersion: policy.version}, k) : R.createStability(body, k)), {success: 'Policy saved', reload: onDone});
        if (r) {
          onDone();
          onClose();
        }
      }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Name" value={f.name} onChange={set('name')} required />
        <Input label="Scope" value={f.scopeKey} onChange={set('scopeKey')} required error={w.fieldErrors['body.scopeKey']} />
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Input label="Min °C" type="number" value={f.minC} onChange={set('minC')} required />
        <Input label="Max °C" type="number" value={f.maxC} onChange={set('maxC')} required />
        <Input label="Max excursion (min)" type="number" value={f.maxExcursionMinutes} onChange={set('maxExcursionMinutes')} required />
        <Input label="Max MKT °C" type="number" value={f.maxMktC} onChange={set('maxMktC')} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Select
          label="Logger"
          value={f.requiresLogger ? 'yes' : 'no'}
          onChange={v => setF(x => ({...x, requiresLogger: v === 'yes'}))}
          options={[
            {value: 'yes', label: 'Required'},
            {value: 'no', label: 'Not required'},
          ]}
        />
        <Input label="Coolant" value={f.coolant} onChange={set('coolant')} />
        <Input label="Max transit (h)" type="number" value={f.maxTransitHours} onChange={set('maxTransitHours')} />
      </div>
    </FieldModal>
  );
}

/* ── qualifications, calibrations, calendar ── */
function Qualification() {
  const s = useQScope();
  const [add, setAdd] = useState(false);
  const [range] = useState({
    from: todayYmd(),
    to: addDaysYmd(todayYmd(), 90),
  });
  const quals = useKeyset((cursor, signal) => R.qualifications({warehouseId: s.warehouseId, cursor}, {signal}), [s.warehouseId]);
  const cals = useKeyset((cursor, signal) => (s.warehouseId ? R.calibrations({warehouseId: s.warehouseId, cursor}, {signal}) : Promise.resolve({items: [], meta: {}})), [s.warehouseId]);
  const cal = useLoad(sig => R.calendar({warehouseId: s.warehouseId, ...range}, {signal: sig}), [s.warehouseId, range.from]);
  return (
    <div className="space-y-5">
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[0.86rem] font-semibold">Due in the next 90 days</h3>
        </div>
        <Loaded res={cal}>
          {items =>
            items.length === 0 ? (
              <Note>Nothing due.</Note>
            ) : (
              <RTable head={['Due on', 'Item', 'Type', 'State']} minW={460}>
                {items.map(c => (
                  <tr key={`${c.type}${c.refId}`}>
                    <RTd>{c.dueOn}</RTd>
                    <RTd>{c.label}</RTd>
                    <RTd>{humanize(c.type)}</RTd>
                    <RTd>
                      <QPill status={c.state === 'OVERDUE' ? 'EXPIRED' : 'PENDING'} label={humanize(c.state)} />
                    </RTd>
                  </tr>
                ))}
              </RTable>
            )
          }
        </Loaded>
      </section>
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[0.86rem] font-semibold">Room qualifications (IQ / OQ / PQ / mapping)</h3>
          {s.single && s.can(QK.coldManage) ? (
            <button type="button" className={primary} onClick={() => setAdd(true)}>
              Record qualification
            </button>
          ) : null}
        </div>
        <KeyList res={quals} empty="No qualifications recorded.">
          {items => (
            <RTable head={['Kind', 'Room', 'Performed', 'Valid until', 'Result', 'Notes']}>
              {items.map(q => (
                <tr key={q.id}>
                  <RTd className="font-semibold">{q.kind}</RTd>
                  <RTd>{q.zoneId.slice(0, 8)}</RTd>
                  <RTd>{q.performedAt}</RTd>
                  <RTd>{q.validUntil}</RTd>
                  <RTd>
                    <QPill status={q.result} />
                  </RTd>
                  <RTd>{q.notes ?? '—'}</RTd>
                </tr>
              ))}
            </RTable>
          )}
        </KeyList>
      </section>
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[0.86rem] font-semibold">Calibration certificates</h3>
          {s.warehouseId ? <CsvButton path={R.calibrationRegisterPath()} query={{warehouseId: s.warehouseId}} name={`calibration-register-${todayYmd()}.csv`} label="Calibration register CSV" /> : null}
        </div>
        {s.warehouseId ? (
          <KeyList res={cals} empty="No calibrations.">
            {items => (
              <RTable head={['Device', 'Calibrated', 'Valid until', 'Certificate']}>
                {items.map(c => (
                  <tr key={c.id}>
                    <RTd>{c.deviceId.slice(0, 8)}</RTd>
                    <RTd>{c.calibratedAt}</RTd>
                    <RTd>{c.validUntil}</RTd>
                    <RTd>{c.certificateNo ?? '—'}</RTd>
                  </tr>
                ))}
              </RTable>
            )}
          </KeyList>
        ) : (
          <PickWh />
        )}
      </section>
      {add && s.warehouseId ? <QualificationForm warehouseId={s.warehouseId} onClose={() => setAdd(false)} onDone={quals.reload} /> : null}
    </div>
  );
}

function QualificationForm({warehouseId, onClose, onDone}: {warehouseId: string; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [f, setF] = useState({
    zoneId: '',
    kind: 'IQ',
    performedAt: todayYmd(),
    validUntil: addDaysYmd(todayYmd(), 365),
    result: 'PASS',
    notes: '',
  });
  const [file, setFile] = useState<File | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({...x, [k]: v}));
  return (
    <FieldModal
      open
      title="Record qualification"
      primary="Save"
      busy={w.busy}
      disabled={!f.zoneId.trim()}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(
          async k => {
            const receipt = file ? (await R.uploadDocument(file)).receipt : null;
            return R.createQualification(
              {
                warehouseId,
                zoneId: f.zoneId.trim(),
                kind: f.kind,
                performedAt: f.performedAt,
                validUntil: f.validUntil,
                result: f.result as 'PASS' | 'FAIL',
                receipt,
                notes: f.notes || null,
              },
              k,
            );
          },
          {success: 'Qualification recorded'},
        );
        if (r) {
          onDone();
          onClose();
        }
      }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Room (zone ID)" value={f.zoneId} onChange={set('zoneId')} required error={w.fieldErrors['body.zoneId']} />
        <Select label="Kind" value={f.kind} onChange={set('kind')} options={['IQ', 'OQ', 'PQ', 'MAPPING']} />
        <Input label="Performed on" type="date" value={f.performedAt} onChange={set('performedAt')} required />
        <Input label="Valid until" type="date" value={f.validUntil} onChange={set('validUntil')} required error={w.fieldErrors['body.validUntil']} />
        <Select label="Result" value={f.result} onChange={set('result')} options={['PASS', 'FAIL']} />
        <Input label="Notes" value={f.notes} onChange={set('notes')} />
      </div>
      <input type="file" accept="application/pdf,image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-[0.8rem]" aria-label="Report file" />
    </FieldModal>
  );
}

/* ── assets, coolant, packing spec, batch exposure ── */
function Assets() {
  const s = useQScope();
  const kpis = useLoad(sig => (s.warehouseId ? R.assetKpis(s.warehouseId, {signal: sig}) : Promise.resolve(undefined)), [s.warehouseId]);
  const [shipment, setShipment] = useState('');
  const [batch, setBatch] = useState('');
  const [cond, setCond] = useState(false);
  const spec = useLoad(sig => (shipment ? R.packingSpec(shipment, {signal: sig}) : Promise.resolve(undefined)), [shipment]);
  const exp = useLoad(sig => (batch ? R.batchExposure(batch, {signal: sig}) : Promise.resolve(undefined)), [batch]);
  return (
    <div className="space-y-5">
      {s.warehouseId ? (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[0.86rem] font-semibold">Cold-chain assets</h3>
            {s.can(QK.coldManage) ? (
              <button type="button" className={primary} onClick={() => setCond(true)}>
                Condition coolant
              </button>
            ) : null}
          </div>
          <Loaded res={kpis}>
            {k => (
              <Facts
                rows={[
                  ...Object.entries(k.byKind).map(
                    ([kind, by]) =>
                      [
                        humanize(kind),
                        Object.entries(by)
                          .map(([st, n]) => `${humanize(st)} ${n}`)
                          .join(' · ') || '—',
                      ] as [string, string],
                  ),
                  ['Logger calibration', `${k.loggerCalibrationExpired} expired · ${k.loggerCalibrationDue30d} due in 30 d`],
                  ['Coolant', `${k.coolant.conditioned} conditioned · ${k.coolant.notConditioned} not (valid ${k.coolant.validHours} h)`],
                ]}
              />
            )}
          </Loaded>
        </section>
      ) : (
        <PickWh />
      )}
      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-[0.86rem] font-semibold">Cold packing spec of a shipment</h3>
          <Lookup placeholder="Shipment ID" label="Shipment ID" onSubmit={setShipment} />
        </div>
        {shipment ? (
          <Loaded res={spec}>
            {p => (
              <>
                <Facts
                  rows={[
                    ['Shipment', `${p.shipmentNo} · ${humanize(p.status)}`],
                    ['Cold required', p.coldRequired ? 'Yes' : 'No'],
                    ['Range', p.range ? `${p.range.minC}–${p.range.maxC} °C` : p.incompatible ? 'Incompatible lines' : '—'],
                    ['Needs', [p.requirement.shipper && 'shipper', p.requirement.logger && 'logger', p.requirement.seal && 'seal', p.requirement.coolant].filter(Boolean).join(' · ') || '—'],
                    ['Max transit', p.requirement.maxTransitHours ? `${p.requirement.maxTransitHours} h` : '—'],
                    ['Ready', p.ready ? <QPill key="r" status="OK" label="Ready" /> : <QPill key="r" status="PENDING" label="Not ready" />],
                  ]}
                />
                <RTable head={['Box', 'Shipper', 'Logger', 'Seal', 'Coolant', 'Missing']} minW={560}>
                  {p.boxes.map(b => (
                    <tr key={String(b.boxNo)}>
                      <RTd>{String(b.boxNo)}</RTd>
                      <RTd>{b.shipperTag ?? '—'}</RTd>
                      <RTd>{b.loggerSerial ?? '—'}</RTd>
                      <RTd>{b.sealNo ?? '—'}</RTd>
                      <RTd>{b.coolantCount}</RTd>
                      <RTd>{b.missing.length ? b.missing.map(humanize).join(', ') : <QPill status="OK" />}</RTd>
                    </tr>
                  ))}
                </RTable>
              </>
            )}
          </Loaded>
        ) : null}
      </section>
      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-[0.86rem] font-semibold">Batch temperature exposure</h3>
          <Lookup placeholder="Batch ID" label="Batch ID" onSubmit={setBatch} />
        </div>
        {batch ? (
          <Loaded res={exp}>
            {x => (
              <>
                <Facts
                  rows={[
                    ['Batch', x.batchNo],
                    ['Cumulative exposure', `${nf(x.cumulativeMinutes)} min`],
                    ['Excursion MKT', temp(x.excursionMktC)],
                    ['Policy', x.policy ? `${x.policy.name} (max ${x.policy.maxExcursionMinutes} min)` : '—'],
                    ['Status', <QPill key="s" status={x.status === 'EXCEEDED' ? 'FAILED' : x.status === 'WITHIN' ? 'OK' : 'PENDING'} label={humanize(x.status)} />],
                    ['Remaining', x.remainingMinutes === null ? '—' : `${nf(x.remainingMinutes)} min`],
                  ]}
                />
                <RTable head={['At', 'Warehouse', 'Minutes', 'Peak']} minW={420}>
                  {x.excursions.map(e => (
                    <tr key={e.excursionId}>
                      <RTd>{dateText(e.at, true)}</RTd>
                      <RTd>{e.warehouseId.slice(0, 8)}</RTd>
                      <RTd>{nf(e.minutes)}</RTd>
                      <RTd>{temp(e.peakC)}</RTd>
                    </tr>
                  ))}
                </RTable>
              </>
            )}
          </Loaded>
        ) : null}
      </section>
      {cond && s.warehouseId ? <ConditionCoolant warehouseId={s.warehouseId} onClose={() => setCond(false)} onDone={kpis.retry} /> : null}
    </div>
  );
}

function ConditionCoolant({warehouseId, onClose, onDone}: {warehouseId: string; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [tags, setTags] = useState('');
  const [refused, setRefused] = useState<string | null>(null);
  const list = [
    ...new Set(
      tags
        .split(/[\s,]+/)
        .map(t => t.trim().toUpperCase())
        .filter(Boolean),
    ),
  ];
  return (
    <FieldModal
      open
      title="Condition coolant"
      sub="Scan or type gel-pack tags; all-or-nothing, valid 24 h."
      primary={`Condition ${list.length || ''}`}
      busy={w.busy}
      disabled={list.length === 0 || list.length > 200}
      error={refused ?? errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        setRefused(null);
        const r = await w.run(k => R.conditionCoolant({warehouseId, tags: list}, k), {
          success: 'Coolant conditioned',
          onError: e => {
            const d = isApiError(e)
              ? (e.details as
                  | {
                      reason?: string;
                      refused?: {tag: string; reason: string}[];
                    }
                  | undefined)
              : undefined;
            if (d?.reason === 'COOLANT_REFUSED') {
              setRefused(`Refused: ${(d.refused ?? []).map(x => `${x.tag} (${humanize(x.reason)})`).join(', ')}`);
              return true;
            }
            return false;
          },
        });
        if (r) {
          onDone();
          onClose();
        }
      }}>
      <textarea value={tags} onChange={e => setTags(e.target.value)} rows={5} className="w-full rounded-lg border border-line bg-surface-2 p-3 text-[0.86rem]" aria-label="Coolant tags" placeholder="One tag per line" />
    </FieldModal>
  );
}
