import type {ReactNode} from 'react';
import {LogoMark} from '../illustrations';
import {ThemeSwitch} from '../layout/Topbar';

const FEATURES = [
  {value: 'FEFO', label: 'Picking by expiry'},
  {value: 'QR', label: 'Unit-level scans'},
  {value: '2–8°C', label: 'Cold-chain checks'},
];

/** Split auth screen (Figma): form on a warm panel, dark brand panel with feature highlights. */
export function AuthLayout({children}: {children: ReactNode}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="flex flex-col bg-[#f4f1ea] px-6 py-6 text-[#111318] dark:bg-[#121418] dark:text-[#f2f4f7] sm:px-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <LogoMark size={34} />
            <div>
              <p className="text-[1rem] leading-tight font-bold">FarmX</p>
              <p className="text-[0.58rem] font-semibold tracking-[0.2em] opacity-60">WAREHOUSE</p>
            </div>
          </div>
          <ThemeSwitch compact />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
        <p className="text-[0.74rem] opacity-50">© 2026 FarmX Agritech · Warehouse access is monitored.</p>
      </div>
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#16181c] p-12 text-white lg:flex">
        <div aria-hidden className="absolute -right-24 -top-24 size-96 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--brand)_30%,transparent),transparent_70%)]" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.03)_1px,transparent_1px)] bg-[size:36px_36px]" />
        <div className="relative">
          <span className="inline-flex rounded-md border border-white/15 px-2.5 py-1 text-[0.66rem] font-semibold tracking-[0.18em] text-white/60 uppercase">Warehouse operations</span>
          <h2 className="mt-6 max-w-md text-[2.1rem] leading-[1.15] font-bold tracking-tight">Every shipment, scan and handoff in one clear workspace.</h2>
          <p className="mt-4 max-w-sm text-[0.95rem] text-white/60">Gate, receiving, FEFO picking, cold chain and dispatch for all FarmX C&F nodes.</p>
        </div>
        <div className="relative grid grid-cols-3 gap-3">
          {FEATURES.map(s => (
            <div key={s.label} className="rounded-xl border border-white/10 bg-white/[.04] p-4">
              <p className="text-[1.25rem] font-bold">{s.value}</p>
              <p className="mt-1 text-[0.74rem] text-white/50">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AuthField({label, error, ...rest}: {label: string; error?: string} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.82rem] font-semibold">{label}</span>
      <input
        {...rest}
        aria-invalid={!!error}
        className={`h-11 w-full rounded-xl border bg-white px-3.5 text-[0.92rem] text-[#111318] outline-none transition placeholder:text-[#9aa0a9] focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_15%,transparent)] dark:bg-[#1b1e24] dark:text-white ${error ? 'border-[var(--red)]' : 'border-[#e4e2dc] dark:border-[#2a2f37]'}`}
      />
      {error ? <span className="mt-1 block text-[0.78rem] text-red">{error}</span> : null}
    </label>
  );
}
