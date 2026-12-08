'use client';
/**
 * Lightweight SVG charts (no chart library): grouped bars, donut, line/area, ring.
 * Colours come from tone names so they follow light / dark tokens.
 */
import {useId, useState} from 'react';
import {TONE_HEX} from '@/components/ui/primitives';
import type {SeriesPoint, Slice, StatusTone} from '@/types';

// ── Grouped bars ────────────────────────────────────────────────────────────
export function GroupedBars({
  data,
  toneA = 'green',
  toneB = 'orange',
  height = 230,
  yTicks,
  format = v => String(v),
  labelLast,
}: {
  data: SeriesPoint[];
  toneA?: StatusTone;
  toneB?: StatusTone;
  height?: number;
  yTicks: number[];
  format?: (v: number) => string;
  labelLast?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 420;
  const H = height;
  const left = 34;
  const bottom = 26;
  const top = 18;
  const plotW = W - left - 8;
  const plotH = H - top - bottom;
  const min = yTicks[0]!;
  const max = yTicks[yTicks.length - 1]!;
  const y = (v: number) => top + plotH - ((v - min) / (max - min)) * plotH;
  const group = plotW / data.length;
  const bw = Math.min(16, group / 3.2);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Bar chart">
        {yTicks.map(t => (
          <g key={t}>
            <line x1={left} x2={W - 8} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray="3 4" />
            <text x={left - 8} y={y(t) + 3} textAnchor="end" fontSize="11" fill="var(--ink-3)">
              {format(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = left + group * i + group / 2;
          const last = i === data.length - 1;
          return (
            <g key={d.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={cx - group / 2} y={top} width={group} height={plotH} fill={hover === i ? 'var(--muted)' : 'transparent'} rx={6} />
              <rect className="grow-bar" style={{animationDelay: `${i * 50}ms`}} x={cx - bw - 1.5} y={y(d.a)} width={bw} height={y(min) - y(d.a)} rx={2} fill={TONE_HEX[toneA]} />
              {d.b !== undefined ? <rect className="grow-bar" style={{animationDelay: `${i * 50 + 25}ms`}} x={cx + 1.5} y={y(d.b)} width={bw} height={y(min) - y(d.b)} rx={2} fill={TONE_HEX[toneB]} /> : null}
              {labelLast && last ? (
                <>
                  <rect x={cx - bw - 10} y={y(d.a) - 20} width={36} height={15} rx={4} fill={TONE_HEX[toneA]} />
                  <text x={cx - bw + 8} y={y(d.a) - 9.5} fontSize="9" fontWeight="700" textAnchor="middle" fill="#fff">
                    {format(d.a)}
                  </text>
                  {d.b !== undefined ? (
                    <>
                      <rect x={cx + 1} y={y(d.b) - 18} width={34} height={15} rx={4} fill={TONE_HEX[toneB]} />
                      <text x={cx + 18} y={y(d.b) - 7.5} fontSize="9" fontWeight="700" textAnchor="middle" fill="#fff">
                        {format(d.b)}
                      </text>
                    </>
                  ) : null}
                </>
              ) : null}
              <text x={cx} y={H - 6} fontSize="11" textAnchor="middle" fill={last ? 'var(--ink)' : 'var(--ink-3)'} fontWeight={last ? 700 : 400}>
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null ? (
        <div className="pointer-events-none absolute top-1 right-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[0.76rem] shadow-pop">
          <b>{data[hover]!.label}</b> · <span style={{color: TONE_HEX[toneA]}}>{format(data[hover]!.a)}</span>
          {data[hover]!.b !== undefined ? <span style={{color: TONE_HEX[toneB]}}> / {format(data[hover]!.b!)}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

// ── Donut ───────────────────────────────────────────────────────────────────
export function Donut({slices, size = 170, thickness = 24, center, sub}: {slices: Slice[]; size?: number; thickness?: number; center: string; sub: string}) {
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${center} ${sub}`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={thickness} />
      {slices.map(s => {
        const len = (s.value / total) * c;
        const el = (
          <circle
            key={s.label}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={TONE_HEX[s.tone]}
            strokeWidth={thickness}
            strokeDasharray={`${Math.max(len - 2, 0)} ${c}`}
            strokeDashoffset={-offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            <title>{`${s.label}: ${s.value.toLocaleString('en-IN')}`}</title>
          </circle>
        );
        offset += len;
        return el;
      })}
      <text x="50%" y="48%" textAnchor="middle" fontSize={size / 8.5} fontWeight="700" fill="var(--ink)">
        {center}
      </text>
      <text x="50%" y="60%" textAnchor="middle" fontSize={size / 17} fill="var(--ink-3)" letterSpacing="0.6">
        {sub}
      </text>
    </svg>
  );
}

// ── Line / area ─────────────────────────────────────────────────────────────
export function LineArea({
  data,
  yTicks,
  format = v => String(v),
  tone = 'green',
  threshold,
  height = 220,
  area = true,
  highlightLast,
  peak,
  width = 720,
}: {
  data: SeriesPoint[];
  yTicks: number[];
  format?: (v: number) => string;
  tone?: StatusTone;
  threshold?: number;
  height?: number;
  area?: boolean;
  highlightLast?: boolean;
  /** Pill label over the highest point (e.g. "1,286 Orders"). */
  peak?: (v: number) => string;
  /** Drawing width; lower it for narrow cards so labels stay readable. */
  width?: number;
}) {
  const gid = useId().replace(/:/g, '');
  // Wide drawing area so labels stay ~11px at typical card widths.
  const W = width;
  const H = height;
  const left = 46;
  const top = 24;
  const bottom = 26;
  const plotW = W - left - 44;
  const plotH = H - top - bottom;
  const min = yTicks[0]!;
  const max = yTicks[yTicks.length - 1]!;
  const x = (i: number) => left + (plotW * i) / Math.max(1, data.length - 1);
  const y = (v: number) => top + plotH - ((v - min) / (max - min)) * plotH;
  const pts = data.map((d, i) => [x(i), y(d.a)] as const);
  // Smooth curve (Catmull-Rom → Bézier)
  const path = pts
    .map((p, i) => {
      if (i === 0) return `M ${p[0]} ${p[1]}`;
      const p0 = pts[i - 2] ?? pts[i - 1]!;
      const p1 = pts[i - 1]!;
      const p3 = pts[i + 1] ?? p;
      const c1 = [p1[0] + (p[0] - p0[0]) / 6, p1[1] + (p[1] - p0[1]) / 6];
      const c2 = [p[0] - (p3[0] - p1[0]) / 6, p[1] - (p3[1] - p1[1]) / 6];
      return `C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p[0]} ${p[1]}`;
    })
    .join(' ');
  const color = TONE_HEX[tone];
  const last = pts[pts.length - 1]!;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Line chart">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {yTicks.map(t => (
        <g key={t}>
          <line x1={left} x2={W - 8} y1={y(t)} y2={y(t)} stroke="var(--line)" />
          <text x={left - 8} y={y(t) + 3} textAnchor="end" fontSize="11" fill={threshold === t ? 'var(--red)' : 'var(--ink-3)'} fontWeight={threshold === t ? 700 : 400}>
            {format(t)}
          </text>
        </g>
      ))}
      {threshold !== undefined ? <line x1={left} x2={W - 8} y1={y(threshold)} y2={y(threshold)} stroke="var(--red)" strokeDasharray="5 5" opacity="0.7" /> : null}
      {area ? <path d={`${path} L ${last[0]} ${y(min)} L ${pts[0]![0]} ${y(min)} Z`} fill={`url(#${gid})`} /> : null}
      <path d={path} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r={i === pts.length - 1 && highlightLast ? 6 : 4} fill={color} stroke="var(--surface)" strokeWidth="2">
          <title>{`${data[i]!.label}: ${format(data[i]!.a)}`}</title>
        </circle>
      ))}
      {highlightLast ? (
        <text x={last[0]} y={last[1] - 12} textAnchor="end" fontSize="13" fontWeight="700" fill={color}>
          {format(data[data.length - 1]!.a)}
        </text>
      ) : null}
      {peak
        ? (() => {
            const i = data.reduce((m, d, j) => (d.a > data[m]!.a ? j : m), 0);
            const [px, py] = pts[i]!;
            const label = peak(data[i]!.a);
            const w = label.length * 7.4 + 22;
            return (
              <g>
                <line x1={px} x2={px} y1={py} y2={y(min)} stroke={color} strokeDasharray="3 4" opacity="0.5" />
                <rect x={px - w / 2} y={py - 40} width={w} height={26} rx={13} fill={color} />
                <text x={px} y={py - 23} textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#fff">
                  {label}
                </text>
              </g>
            );
          })()
        : null}
      {data.map((d, i) => (
        <text key={d.label} x={x(i)} y={H - 6} fontSize="11" textAnchor="middle" fill={i === data.length - 1 ? 'var(--ink)' : 'var(--ink-3)'} fontWeight={i === data.length - 1 ? 700 : 400}>
          {d.label}
        </text>
      ))}
    </svg>
  );
}

// ── Ring (percentage) ───────────────────────────────────────────────────────
export function Ring({pct, size = 64, stroke = 7, tone = 'green', label, sub, children, gradient}: {pct: number; size?: number; stroke?: number; tone?: StatusTone; label?: string; sub?: string; children?: React.ReactNode; gradient?: [string, string]}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gid = `ring-${size}-${stroke}`;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" role="img" aria-label={`${pct}%`}>
      {gradient ? (
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={gradient[0]} />
            <stop offset="1" stopColor={gradient[1]} />
          </linearGradient>
        </defs>
      ) : null}
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={gradient ? `url(#${gid})` : TONE_HEX[tone]}
        strokeWidth={stroke}
        strokeLinecap={gradient ? 'butt' : 'round'}
        strokeDasharray={`${(pct / 100) * c} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{transition: 'stroke-dasharray .8s cubic-bezier(.22,1,.36,1)'}}
      />
      {label ? (
        <text x="50%" y={sub ? '47%' : '54%'} textAnchor="middle" fontSize={size / 4.6} fontWeight="700" fill="var(--ink)">
          {label}
        </text>
      ) : null}
      {sub ? (
        <text x="50%" y="62%" textAnchor="middle" fontSize={size / 11} fill="var(--ink-3)">
          {sub}
        </text>
      ) : null}
      {children}
    </svg>
  );
}

/** Small ascending bars (SLA tiles). */
export function MiniBars({values, tone = 'blue'}: {values: number[]; tone?: StatusTone}) {
  return (
    <div className="flex h-12 items-end gap-1.5" aria-hidden>
      {values.map((v, i) => (
        <span key={i} className="grow-bar w-3.5 rounded-sm" style={{height: `${v}%`, background: i === values.length - 1 ? TONE_HEX[tone] : 'var(--track)', animationDelay: `${i * 60}ms`}} />
      ))}
    </div>
  );
}

/** Donut with arbitrary colours (Stock by Status). */
export function ColorDonut({parts, center, sub, size = 180, thickness = 20}: {parts: {label: string; value: number; color: string}[]; center: string; sub: string; size?: number; thickness?: number}) {
  const t = thickness;
  const r = (size - t) / 2;
  const c = 2 * Math.PI * r;
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  let off = 0;
  return (
    <div className="relative shrink-0" style={{width: size, height: size}}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${center} ${sub}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={t} />
        {parts.map(p => {
          const len = (p.value / total) * c;
          const el = (
            <circle key={p.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={t} strokeDasharray={`${Math.max(len - 1.5, 0)} ${c}`} strokeDashoffset={-off} transform={`rotate(-110 ${size / 2} ${size / 2})`} strokeLinecap="round">
              <title>{`${p.label}: ${p.value}%`}</title>
            </circle>
          );
          off += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="text-[1.5rem] leading-none font-bold tracking-tight">{center}</span>
        <span className="mt-1 text-[0.7rem] font-semibold tracking-wider text-ink-2 uppercase">{sub}</span>
      </div>
    </div>
  );
}
