'use client';
import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import type {GridBin} from '@/mocks/storage.mock';
import {binFree, binProduct, storageRepository} from '@/repositories/storage.repository';
import {toast} from '@/store';

export const storageCard = 'rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5';
export const outlineBtn = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-5 text-[0.92rem] font-semibold transition hover:border-brand hover:text-brand disabled:pointer-events-none disabled:opacity-50';
export const primaryBtn = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg brand-gradient px-5 text-[0.92rem] font-semibold text-white transition hover:brightness-105 disabled:pointer-events-none disabled:opacity-50';

/** Breadcrumb "Home / Storage Grid / <page>", title, subtitle and the orange W-code tag. */
export function StorageHeader({page, title, sub, code, action}: {page: string; title: string; sub: string; code?: string; action?: ReactNode}) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-[0.9rem] text-ink-2">
        <Link href="/dashboard" className="hover:text-brand">
          Home
        </Link>{' '}
        /{' '}
        <Link href="/storage" className="hover:text-brand">
          Storage Grid
        </Link>{' '}
        / <span>{page}</span>
      </nav>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.6rem,2.8vw,2rem)] font-semibold tracking-tight">{title}</h1>
          <p className="text-[0.92rem] text-ink-2">{sub}</p>
        </div>
        {code ? <span className="rounded-md bg-orange-soft px-4 py-1 text-[0.8rem] font-semibold text-[#c2410c] dark:text-orange">{code}</span> : null}
        {action}
      </div>
    </>
  );
}

/** Bin transfer: same storage class, same product (or an empty bin), within free space. */
export function TransferModal({bins, initial, onClose, onDone}: {bins: GridBin[]; initial: string; onClose: () => void; onDone: () => void}) {
  const [from, setFrom] = useState(initial);
  const [to, setTo] = useState('');
  const [qty, setQty] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const src = bins.find(b => b.code === from);
  const targets = src ? bins.filter(b => b.code !== src.code && b.storageClass === src.storageClass && binFree(b) > 0 && (!b.used || binProduct(b) === binProduct(src))) : [];
  const submit = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await storageRepository.transfer(from, to, Number(qty));
      toast.success(`Transfer ${r.id} recorded`, `${qty} units ${from} to ${to}`);
      onDone();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <FieldModal open title="Bin transfer" sub="Move stock between two bins of the same storage class." primary="Transfer stock" onPrimary={submit} onClose={onClose} busy={busy} error={err} disabled={!from || !to || !qty}>
      <FlowField label="From bin" required>
        <select
          value={from}
          onChange={e => {
            setFrom(e.target.value);
            setTo('');
            setErr('');
          }}
          className={fieldCls}
          aria-label="From bin">
          <option value="">Select source bin</option>
          {bins
            .filter(b => b.used > 0)
            .map(b => (
              <option key={b.code} value={b.code}>
                {b.code} · {binProduct(b)} · {b.used} units
              </option>
            ))}
        </select>
      </FlowField>
      <FlowField label="To bin" required>
        <select
          value={to}
          onChange={e => {
            setTo(e.target.value);
            setErr('');
          }}
          disabled={!src}
          className={fieldCls}
          aria-label="To bin">
          <option value="">{src ? 'Select destination bin' : 'Choose a source bin first'}</option>
          {targets.map(b => (
            <option key={b.code} value={b.code}>
              {b.code} · {binFree(b)} free{b.used ? ` · ${binProduct(b)}` : ''}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Quantity" required>
        <input
          value={qty}
          onChange={e => {
            setQty(e.target.value.replace(/\D/g, ''));
            setErr('');
          }}
          inputMode="numeric"
          placeholder={src ? `Up to ${src.used}` : 'Units'}
          aria-label="Quantity"
          className={fieldCls}
        />
      </FlowField>
    </FieldModal>
  );
}
