'use client';
import {useRouter} from 'next/navigation';
import {useRef, useState} from 'react';
import {Check, ChevronDown, FileUp} from 'lucide-react';
import {type FlowConfig, GFCard, GFModal, GFPage} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {Access, DeviceStatus, IntegrationStatus, MasterRow} from '@/mocks/setup-flow.mock';
import {setupRepository} from '@/repositories/setup.repository';
import {setupFlowRepository} from '@/repositories/setup-flow.repository';
import {toast} from '@/store';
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

const useFlow = () => useResource(setupFlowRepository.data);
const Loading = ({res}: {res: {status: string; error?: unknown; retry: () => void}}) => (res.status === 'error' ? <ErrorState error={res.error as Error} onRetry={res.retry} /> : <PageSkeleton />);
const wrapCode = (s: string) => s.replace(/^FX-(?=(FD|BIO))/, 'FX-\n').replace(/^(SCN|TEMP)-/, '$1-\n').replace(/^PLT-0/, 'PLT-0\n');

/* ---------------- 14 / 1 All Warehouses ---------------- */
const DOCS = ['GST registration', 'Address proof', 'Warehouse agreement', 'Banking proof'];
export function AllWarehousesScreen() {
  const router = useRouter();
  const res = useResource(setupRepository.warehouses);
  const [form, setForm] = useState({name: 'New C&F Branch', type: 'C&F', pins: '534001, 534002, 534003', gstin: ''});
  const [files, setFiles] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const pick = useRef<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const configure = () => {
    const pins = form.pins.split(',').map(p => p.trim()).filter(Boolean);
    if (!form.name.trim()) return setErr('Enter the warehouse name.');
    if (!pins.length || pins.some(p => !/^\d{6}$/.test(p))) return setErr('Service PIN codes must be 6-digit numbers, comma separated.');
    if (form.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(form.gstin.toUpperCase())) return setErr('GSTIN must be a valid 15-character GST number.');
    setErr('');
    const q = new URLSearchParams({name: form.name.trim(), type: form.type, pins: pins.join(','), ...(form.gstin ? {gstin: form.gstin.toUpperCase()} : {})});
    router.push(`/setup/add?${q}`);
  };
  const field = 'h-11 w-full rounded-xl border border-line bg-surface px-3 text-[0.86rem] outline-none focus:border-brand';
  return (
    <GFPage cfg={SETUP_FLOW} slug="" section="All Warehouses" sectionSub="Register and filter Mother Warehouse / C&F locations and service PIN codes.">
      <GFCard title="Warehouse list">
        <RTable head={['Warehouse', 'Type', 'Service PINs', 'Capacity', 'Status']}>
          {d.warehouses.map(w => (
            <tr key={w.name}>
              <RTd>{w.name}</RTd>
              <RTd>{w.type}</RTd>
              <RTd>{w.pins.join(', ')}</RTd>
              <RTd>{w.capacity}</RTd>
              <RTd>
                <Tag tone={w.status === 'Active' ? 'blue' : 'orange'}>{w.status}</Tag>
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
      <GFCard title="Add / configure warehouse">
        <div className="grid gap-x-3 gap-y-3 md:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[0.72rem] font-semibold">Warehouse name</span>
            <input value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} className={field} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.72rem] font-semibold">Type</span>
            <span className="relative block">
              <select value={form.type} onChange={e => setForm(f => ({...f, type: e.target.value}))} className={cn(field, 'appearance-none pr-9')}>
                {['C&F', 'Mother Warehouse', 'Regional hub', 'Cold store'].map(o => (
                  <option key={o}>{o}</option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
            </span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.72rem] font-semibold">Service PIN codes (comma separated)</span>
            <input value={form.pins} onChange={e => setForm(f => ({...f, pins: e.target.value}))} className={field} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.72rem] font-semibold">GSTIN / firm ID</span>
            <input value={form.gstin} placeholder="GSTIN / firm ID" onChange={e => setForm(f => ({...f, gstin: e.target.value}))} className={field} />
          </label>
        </div>
        <p className="mt-3 rounded-xl border border-[#ffe0c7] bg-[#fff8f2] px-3.5 py-4 text-[0.6rem] text-[#c2410c] dark:border-line dark:bg-muted">Upload firm documents: GST, address proof, agreement and banking information. These are separate from ASN / GRN documents.</p>
        <input
          ref={input}
          type="file"
          hidden
          accept=".pdf,.jpg,.jpeg,.png"
          onChange={e => {
            const f = e.target.files?.[0];
            const key = pick.current;
            e.target.value = '';
            if (!f || !key) return;
            if (f.size > 10 * 1024 * 1024) return toast.error('File too large', 'Maximum 10 MB per document.');
            setFiles(x => ({...x, [key]: f.name}));
            toast.success('Document attached', `${key} · ${f.name}`);
          }}
        />
        <div className="mt-2 grid md:grid-cols-2 md:gap-x-3">
          {DOCS.map(doc => (
            <button
              key={doc}
              type="button"
              onClick={() => ((pick.current = doc), input.current?.click())}
              className="flex h-[78px] items-center gap-2 border-b border-line px-3 text-left text-[0.86rem] hover:bg-muted/40">
              <span className="flex-1">{doc}</span>
              {files[doc] ? (
                <span className="inline-flex max-w-[55%] items-center gap-1 truncate text-[0.74rem] text-green">
                  <Check size={13} /> {files[doc]}
                </span>
              ) : (
                <FileUp size={15} className="text-ink-3" />
              )}
            </button>
          ))}
        </div>
        {err ? <p className="mt-3 rounded-lg bg-red-soft px-3 py-2 text-[0.8rem] text-red">{err}</p> : null}
        <button type="button" onClick={configure} className={cn(orangeBtn, 'mt-3 px-6')}>
          Configure racks / cold storage
        </button>
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 14 / 3 – 5 master data ---------------- */
export function MasterScreen({slug}: {slug: 'sku' | 'logistics' | 'reasons'}) {
  const res = useFlow();
  const [row, setRow] = useState<MasterRow | null>(null);
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const title = {sku: 'SKU & Vendor Master - View', logistics: 'Logistics / Bin Master', reasons: 'Reason Codes / Numbering'}[slug];
  const sku = slug === 'sku';
  return (
    <GFPage cfg={SETUP_FLOW} slug={slug} section={title} sectionSub="Master records are visible for reference; sensitive changes require authorized role." sectionSmall>
      <GFCard title="Master data">
        <RTable head={sku ? ['Code', 'Name', 'Vendor', 'UOM', 'Category / class', 'Status', 'Action'] : ['Code', 'Name', 'Category / class', 'Status', 'Action']}>
          {d.master.map(m => (
            <tr key={m.code}>
              <RTd className="whitespace-pre-line">{wrapCode(m.code)}</RTd>
              <RTd>{m.name}</RTd>
              {sku ? <RTd>{m.vendor}</RTd> : null}
              {sku ? <RTd>{m.uom}</RTd> : null}
              <RTd>{m.category}</RTd>
              <RTd>
                <Tag>{m.status}</Tag>
              </RTd>
              <RTd>
                <SmallBtn onClick={() => setRow(m)}>View</SmallBtn>
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
      <GFModal
        open={!!row}
        title="Master Record"
        confirmLabel="Close"
        note="Read-only for the Warehouse Manager. Changes to master data require an authorized Super Admin role."
        onClose={() => setRow(null)}
        onConfirm={() => setRow(null)}
        rows={row ? [['Code', row.code], ['Name', row.name], ['Vendor', row.vendor ?? '—'], ['UOM', row.uom ?? '—'], ['Category / class', row.category], ['Status', row.status]] : []}
      />
    </GFPage>
  );
}

/* ---------------- 14 / 6 Labels / Printers / Devices ---------------- */
const DEVICE_TONE: Record<DeviceStatus, StatusTone> = {Ready: 'green', Available: 'green', Disconnected: 'blue'};
export function DevicesScreen() {
  const router = useRouter();
  const res = useFlow();
  const [busy, setBusy] = useState('');
  const d = res.data;
  if (!d) return <Loading res={res} />;
  return (
    <GFPage cfg={SETUP_FLOW} slug="labels" section="Labels / Printers / Devices" sectionSub="Printer connectivity, QR configuration, Bluetooth sensors and scanner health." sectionSmall>
      <div>
        <GFCard title="Connected hardware">
          <RTable head={['Device', 'Type', 'Location', 'Status']}>
            {d.devices.map(x => (
              <tr
                key={x.id}
                className={cn(x.status === 'Disconnected' && 'cursor-pointer hover:bg-muted/40')}
                title={x.status === 'Disconnected' ? 'Click to reconnect' : undefined}
                onClick={async () => {
                  if (x.status !== 'Disconnected' || busy) return;
                  setBusy(x.id);
                  try {
                    await setupFlowRepository.reconnect(x.id);
                    toast.success('Device reconnected', `${x.id} · ${x.type}`);
                    res.retry();
                  } finally {
                    setBusy('');
                  }
                }}>
                <RTd className="whitespace-pre-line">{wrapCode(x.id)}</RTd>
                <RTd>{x.type}</RTd>
                <RTd>{x.location}</RTd>
                <RTd>
                  <Tag tone={DEVICE_TONE[x.status]}>{busy === x.id ? 'Reconnecting…' : x.status}</Tag>
                </RTd>
              </tr>
            ))}
          </RTable>
        </GFCard>
        <button type="button" onClick={() => router.push('/qr-label')} className={cn(orangeBtn, 'px-5')}>
          QR generation
        </button>
      </div>
    </GFPage>
  );
}

/* ---------------- 14 / 7 & 8 Users & Permissions / Approval Rules ---------------- */
export function AccessScreen({slug}: {slug: 'users' | 'approvals'}) {
  const res = useFlow();
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const title = slug === 'users' ? 'Users & Permissions - View' : 'Approval Rules - View';
  const T = ({a}: {a: Access}) => <Tag tone="blue">{a}</Tag>;
  return (
    <GFPage cfg={SETUP_FLOW} slug={slug} section={title} sectionSub="Permission-based view of Warehouse Manager, Picker, QC and Super Admin controls." sectionSmall>
      <GFCard title="Access matrix">
        <RTable head={['Action', 'Warehouse Manager', 'Picker', 'Super Admin']}>
          {d.access.map(a => (
            <tr key={a.action}>
              <RTd>{a.action}</RTd>
              <RTd>
                <T a={a.manager} />
              </RTd>
              <RTd>
                <T a={a.picker} />
              </RTd>
              <RTd>
                <T a={a.admin} />
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 14 / 9 Audit Log ---------------- */
export function AuditScreen() {
  const res = useFlow();
  const d = res.data;
  if (!d) return <Loading res={res} />;
  return (
    <GFPage cfg={SETUP_FLOW} slug="audit" section="Audit Log" sectionSub="Record stock exceptions, document updates, user actions and approvals.">
      <GFCard title="System audit">
        <RTable head={['Time', 'Actor', 'Event', 'Reference']}>
          {d.audit.map((a, i) => (
            <tr key={`${a.ref}-${i}`}>
              <RTd>{a.time}</RTd>
              <RTd>{a.actor}</RTd>
              <RTd>{a.event}</RTd>
              <RTd className="whitespace-pre-line">{wrapCode(a.ref)}</RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 14 / 10 Notifications & Language ---------------- */
export function NotificationsScreen() {
  const res = useFlow();
  const [lang, setLang] = useState<string | null>(null);
  const [on, setOn] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const language = lang ?? d.language;
  const enabled = on ?? d.enabled;
  return (
    <GFPage cfg={SETUP_FLOW} slug="notifications" section="Notifications & Language" sectionSub="Manage system notifications, email / WhatsApp preferences and display language." sectionSmall>
      <GFCard title="Preferences">
        <label className="block">
          <span className="mb-1.5 block text-[0.72rem] font-semibold">Language</span>
          <span className="relative block">
            <select value={language} onChange={e => setLang(e.target.value)} className="h-10 w-full appearance-none rounded-lg border border-line bg-surface px-3 pr-9 text-[0.84rem] outline-none focus:border-brand">
              {d.languages.map(o => (
                <option key={o}>{o}</option>
              ))}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
          </span>
        </label>
        <ul className="mt-4 space-y-2.5">
          {d.items.map(item => {
            const c = enabled.includes(item);
            return (
              <li key={item}>
                <label className="flex cursor-pointer items-center gap-3 text-[0.84rem]">
                  <input type="checkbox" checked={c} onChange={() => setOn(c ? enabled.filter(x => x !== item) : [...enabled, item])} className="peer sr-only" />
                  <span className={cn('grid size-[18px] place-items-center rounded-[5px] border transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand', c ? 'border-brand bg-brand text-white' : 'border-line-strong bg-surface')}>{c ? <Check size={12} strokeWidth={3} /> : null}</span>
                  {item}
                </label>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await setupFlowRepository.savePrefs(language, enabled);
              toast.success('Preferences saved', `${language} · ${enabled.length} alert types on`);
              setLang(null);
              setOn(null);
              res.retry();
            } finally {
              setBusy(false);
            }
          }}
          className={cn(orangeBtn, 'mt-4 px-5')}>
          {busy ? 'Saving…' : 'Save preferences'}
        </button>
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 14 / 11 & 12 System / Offline Status, Integration Status ---------------- */
const INT_TONE: Record<IntegrationStatus, StatusTone> = {Connected: 'blue', Demo: 'blue', Pending: 'orange', Ready: 'green'};
export function IntegrationScreen({slug}: {slug: 'system' | 'integrations'}) {
  const res = useFlow();
  const [busy, setBusy] = useState('');
  const d = res.data;
  if (!d) return <Loading res={res} />;
  return (
    <GFPage
      cfg={SETUP_FLOW}
      slug={slug}
      section={slug === 'system' ? 'System / Offline Status' : 'System / Offline / Integration Status'}
      sectionSub="Monitor sync status, offline scans, ERP, payments, gateway and IoT connectivity."
      sectionSmall>
      <GFCard title="Integration health">
        <RTable head={['Integration', 'Purpose', 'Status']}>
          {d.integrations.map(x => (
            <tr
              key={x.name}
              className="cursor-pointer hover:bg-muted/40"
              title="Click to test the connection"
              onClick={async () => {
                if (busy) return;
                setBusy(x.name);
                try {
                  const s = await setupFlowRepository.testIntegration(x.name);
                  toast.success('Connection test passed', `${x.name} · ${s}`);
                  res.retry();
                } finally {
                  setBusy('');
                }
              }}>
              <RTd>{x.name}</RTd>
              <RTd>{x.purpose}</RTd>
              <RTd>
                <Tag tone={INT_TONE[x.status]}>{busy === x.name ? 'Testing…' : x.status}</Tag>
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
    </GFPage>
  );
}
