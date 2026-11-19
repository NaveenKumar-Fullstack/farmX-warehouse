/**
 * Pictorial illustrations drawn as inline SVG (no image downloads, sharp at any
 * size, readable in light and dark). Brand orange follows the accent setting.
 */
import {useId} from 'react';

const ORANGE = 'var(--brand)';
const ORANGE_D = 'var(--brand-deep)';

/** Isometric FarmX warehouse building with sign, roller doors, trees and pallets. */
export function WarehouseArt({className}: {className?: string}) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 420 210" className={className} role="img" aria-label="FarmX warehouse">
      <defs>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eef1f5" />
          <stop offset="1" stopColor="#cfd6df" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b8c1cc" />
          <stop offset="1" stopColor="#9aa5b2" />
        </linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bcd9f2" />
          <stop offset="1" stopColor="#7fa8cc" />
        </linearGradient>
      </defs>
      {/* ground */}
      <ellipse cx="215" cy="192" rx="200" ry="14" fill="#000" opacity="0.08" />
      <path d="M20 188 L210 150 L405 178 L215 206 Z" fill="#dfe5ea" />
      {/* side wall (left, receding) */}
      <path d="M40 92 L150 62 L150 168 L40 182 Z" fill={`url(#${id}s)`} />
      {[0, 1, 2, 3].map(i => {
        const x = 50 + i * 24;
        const yTop = 92 - (x - 40) * 0.27 + 22;
        return <path key={`win${i}`} d={`M${x} ${yTop} L${x + 16} ${yTop - 4.3} L${x + 16} ${yTop + 22} L${x} ${yTop + 26} Z`} fill="#5d6977" opacity="0.55" />;
      })}
      {/* front wall */}
      <path d="M150 62 L392 82 L392 176 L150 168 Z" fill={`url(#${id}w)`} />
      {/* roof */}
      <path d="M36 92 L150 58 L396 80 L392 86 L150 64 L40 96 Z" fill="#8c97a4" />
      {/* orange fascia + sign */}
      <path d="M150 66 L392 86 L392 104 L150 88 Z" fill={ORANGE} />
      <path d="M286 30 L388 40 L388 84 L286 74 Z" fill="#fff" stroke="#dfe3ea" />
      <text x="300" y="62" fontSize="22" fontWeight="800" fill="#17202a" transform="skewY(5) translate(0 -26)">
        Farm
      </text>
      <text x="351" y="62" fontSize="22" fontWeight="800" fill={ORANGE} transform="skewY(5) translate(0 -26)">
        X
      </text>
      <text x="304" y="76" fontSize="7.5" fontWeight="700" letterSpacing="2.4" fill="#5d6977" transform="skewY(5) translate(0 -26)">
        WAREHOUSE
      </text>
      {/* roller doors */}
      {[0, 1, 2, 3].map(i => {
        const x = 162 + i * 56;
        return (
          <g key={`d${i}`}>
            <path d={`M${x} ${104 + i * 4.6} L${x + 40} ${107.4 + i * 4.6} L${x + 40} ${165 + i * 0.8} L${x} ${163 + i * 0.8} Z`} fill="#e9edf2" stroke="#b9c2cc" />
            {[0, 1, 2, 3, 4, 5, 6].map(j => (
              <line key={j} x1={x} x2={x + 40} y1={112 + i * 4.6 + j * 7.6} y2={115.4 + i * 4.6 + j * 7.6} stroke="#c7cfd8" />
            ))}
            <path d={`M${x - 3} ${102 + i * 4.6} L${x + 43} ${105.6 + i * 4.6} L${x + 43} ${109 + i * 4.6} L${x - 3} ${105.4 + i * 4.6} Z`} fill={ORANGE_D} />
          </g>
        );
      })}
      {/* windows strip */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
        <rect key={`g${i}`} x={160 + i * 28} y={92 + i * 2.3} width="20" height="7" rx="1" fill={`url(#${id}g)`} />
      ))}
      {/* pallets */}
      {[0, 1].map(i => (
        <g key={`p${i}`} transform={`translate(${230 + i * 60} ${170 + i * 2})`}>
          <rect x="0" y="-12" width="26" height="12" fill="#d9a066" />
          <rect x="3" y="-22" width="20" height="10" fill="#e8b67f" />
          <rect x="0" y="0" width="26" height="3" fill="#8a6239" />
        </g>
      ))}
      {/* trees */}
      {[
        [26, 176, 1],
        [400, 170, 0.9],
        [370, 182, 0.75],
      ].map(([x, y, s], i) => (
        <g key={`t${i}`} transform={`translate(${x} ${y}) scale(${s})`}>
          <rect x="-2" y="-16" width="4" height="16" fill="#6b4a2b" />
          <circle cx="0" cy="-26" r="14" fill="#3f8f4a" />
          <circle cx="-7" cy="-20" r="9" fill="#4ea65a" />
          <circle cx="7" cy="-22" r="8" fill="#5bb767" />
        </g>
      ))}
    </svg>
  );
}

/** Branded box truck (side view). */
export function TruckArt({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 180 90" className={className} role="img" aria-label="FarmX truck">
      <ellipse cx="92" cy="84" rx="82" ry="5" fill="#000" opacity="0.12" />
      <rect x="6" y="10" width="112" height="56" rx="4" fill={ORANGE} />
      <rect x="6" y="10" width="112" height="8" rx="3" fill={ORANGE_D} />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (
        <line key={i} x1={16 + i * 11} x2={16 + i * 11} y1="20" y2="62" stroke="#000" opacity="0.08" />
      ))}
      <text x="62" y="47" fontSize="20" fontWeight="800" fill="#fff" textAnchor="middle" opacity="0.95">
        FarmX
      </text>
      <path d="M118 28 H146 L166 46 V66 H118 Z" fill="#f4f6f8" />
      <path d="M124 32 H144 L158 46 H124 Z" fill="#9cc1e0" />
      <rect x="118" y="56" width="50" height="10" fill="#d7dde3" />
      <rect x="160" y="58" width="8" height="4" fill="#ffd166" />
      {[30, 64, 146].map(x => (
        <g key={x}>
          <circle cx={x} cy="70" r="11" fill="#22262c" />
          <circle cx={x} cy="70" r="5" fill="#9aa3ad" />
        </g>
      ))}
    </svg>
  );
}

/** Forklift carrying a pallet. */
export function ForkliftArt({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 140 100" className={className} role="img" aria-label="Forklift">
      <ellipse cx="72" cy="94" rx="60" ry="4" fill="#000" opacity="0.12" />
      <rect x="8" y="34" width="38" height="28" fill="#d9a066" />
      <rect x="12" y="20" width="30" height="14" fill="#e8b67f" />
      <line x1="27" y1="20" x2="27" y2="62" stroke="#b5804c" />
      <rect x="6" y="62" width="44" height="5" fill="#8a6239" />
      <rect x="48" y="8" width="5" height="78" fill="#2f343b" />
      <rect x="40" y="66" width="18" height="4" fill="#2f343b" />
      <path d="M56 40 H96 L110 58 V80 H56 Z" fill="#f59e0b" />
      <path d="M70 18 H96 V40 H70 Z" fill="none" stroke="#2f343b" strokeWidth="4" />
      <rect x="96" y="50" width="18" height="30" rx="3" fill="#d48806" />
      <circle cx="68" cy="82" r="10" fill="#22262c" />
      <circle cx="68" cy="82" r="4" fill="#9aa3ad" />
      <circle cx="102" cy="84" r="8" fill="#22262c" />
      <circle cx="102" cy="84" r="3" fill="#9aa3ad" />
    </svg>
  );
}

/** Shelving rack with cartons. */
export function RackArt({className}: {className?: string}) {
  const box = (x: number, y: number, w: number, h: number, k: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={w} height={h} fill={k % 2 ? '#e3ad72' : '#d39a5c'} />
      <rect x={x + w / 2 - 3} y={y} width="6" height={h} fill="#f3d6a8" opacity="0.7" />
    </g>
  );
  return (
    <svg viewBox="0 0 110 110" className={className} role="img" aria-label="Storage rack">
      <ellipse cx="56" cy="104" rx="48" ry="4" fill="#000" opacity="0.12" />
      {[10, 96].map(x => (
        <rect key={x} x={x} y="6" width="5" height="98" fill={ORANGE_D} />
      ))}
      {[30, 62, 94].map(y => (
        <rect key={y} x="10" y={y} width="91" height="5" fill={ORANGE} />
      ))}
      {[box(18, 10, 22, 20, 0), box(44, 14, 18, 16, 1), box(66, 8, 26, 22, 2), box(18, 44, 30, 18, 3), box(52, 40, 20, 22, 4), box(76, 46, 18, 16, 5), box(20, 74, 24, 20, 6), box(48, 78, 22, 16, 7), box(74, 72, 20, 22, 8)]}
    </svg>
  );
}

/** Loading dock: truck backed into a dock with a worker. */
export function DockArt({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 170 90" className={className} role="img" aria-label="Loading dock">
      <ellipse cx="96" cy="85" rx="74" ry="4" fill="#000" opacity="0.12" />
      <rect x="2" y="30" width="44" height="52" fill="#5d6977" />
      <rect x="6" y="36" width="36" height="40" fill="#2f343b" />
      <rect x="0" y="24" width="48" height="8" fill="#3b4450" />
      <rect x="8" y="16" width="22" height="9" rx="2" fill={ORANGE} />
      <text x="19" y="23" fontSize="6" fontWeight="700" fill="#fff" textAnchor="middle">
        DOCK
      </text>
      <g transform="translate(48 18)">
        <rect x="0" y="6" width="72" height="44" rx="3" fill={ORANGE} />
        <text x="36" y="34" fontSize="13" fontWeight="800" fill="#fff" textAnchor="middle">
          FarmX
        </text>
        <path d="M72 18 H94 L110 32 V50 H72 Z" fill="#f4f6f8" />
        <path d="M78 22 H92 L102 32 H78 Z" fill="#9cc1e0" />
        {[16, 56, 96].map(x => (
          <g key={x}>
            <circle cx={x} cy="54" r="8" fill="#22262c" />
            <circle cx={x} cy="54" r="3.5" fill="#9aa3ad" />
          </g>
        ))}
      </g>
      {/* worker */}
      <g transform="translate(30 50)">
        <circle cx="0" cy="0" r="4" fill="#f2b79b" />
        <path d="M-4 -2 a4 4 0 0 1 8 0 Z" fill="#f59e0b" />
        <rect x="-4" y="4" width="8" height="12" rx="2" fill={ORANGE} />
        <rect x="-4" y="16" width="3" height="12" fill="#2f343b" />
        <rect x="1" y="16" width="3" height="12" fill="#2f343b" />
      </g>
    </svg>
  );
}

/** Stacked cardboard boxes. */
export function BoxArt({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="Cartons">
      <ellipse cx="50" cy="94" rx="40" ry="4" fill="#000" opacity="0.12" />
      <path d="M14 46 L50 32 L86 46 L86 86 L50 96 L14 86 Z" fill="#d39a5c" />
      <path d="M50 58 L86 46 L86 86 L50 96 Z" fill="#b97f44" />
      <path d="M14 46 L50 58 L50 96 L14 86 Z" fill="#e3ad72" />
      <path d="M14 46 L50 32 L86 46 L50 58 Z" fill="#efc48f" />
      <path d="M30 40 L66 52 L66 60 L30 48 Z" fill="#f6dcb5" />
      <path d="M22 64 L42 70 L42 80 L22 74 Z" fill="#fff" opacity="0.85" />
      <rect x="25" y="68" width="14" height="2" fill="#94a3b8" transform="skewY(17)" />
      <path d="M34 18 L60 8 L82 18 L56 28 Z" fill="#efc48f" />
      <path d="M56 28 L82 18 L82 38 L56 48 Z" fill="#b97f44" />
      <path d="M34 18 L56 28 L56 48 L34 38 Z" fill="#e3ad72" />
    </svg>
  );
}

/** Warehouse worker avatar with safety helmet + vest (Role-based home). */
export function WorkerAvatar({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 80 80" className={className} role="img" aria-label="Picker">
      <rect width="80" height="80" rx="14" fill="#dde3ea" />
      <rect x="8" y="12" width="12" height="56" fill="#bcc5cf" />
      <rect x="60" y="12" width="12" height="56" fill="#bcc5cf" />
      <rect x="10" y="22" width="8" height="8" fill="#d39a5c" />
      <rect x="62" y="40" width="8" height="8" fill="#d39a5c" />
      <path d="M18 80 C20 60 30 54 40 54 S60 60 62 80 Z" fill={ORANGE} />
      <path d="M30 56 L34 80 H46 L50 56 Z" fill="#2f343b" opacity="0.25" />
      <rect x="22" y="66" width="36" height="3" fill="#fff" opacity="0.85" />
      <circle cx="40" cy="38" r="12" fill="#e2a07f" />
      <path d="M27 34 a13 12 0 0 1 26 0 Z" fill="#f59e0b" />
      <rect x="25" y="33" width="30" height="3" rx="1.5" fill="#d48806" />
      <circle cx="35.5" cy="40" r="1.2" fill="#2f343b" />
      <circle cx="44.5" cy="40" r="1.2" fill="#2f343b" />
      <path d="M36 45 Q40 48 44 45" stroke="#2f343b" strokeWidth="1.2" fill="none" />
    </svg>
  );
}

/** Logo mark: stacked chevrons in a rounded tile. */
export function LogoMark({size = 36}: {size?: number}) {
  return (
    <span className="brand-gradient grid shrink-0 place-items-center rounded-xl text-white shadow-[0_8px_18px_-8px_var(--brand)]" style={{width: size, height: size}}>
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3 3 8l9 5 9-5-9-5Z" fill="currentColor" fillOpacity="0.25" />
        <path d="m3 13 9 5 9-5" />
        <path d="m3 17.5 9 5 9-5" opacity="0.7" />
      </svg>
    </span>
  );
}

/** Roadside scene with the FarmX reefer truck (weighbridge readout card). */
export function TruckSceneArt({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 320 210" className={className} role="img" aria-label="FarmX truck on the weighbridge approach" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="ts-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3f8fdc" />
          <stop offset="0.7" stopColor="#a9d3f5" />
          <stop offset="1" stopColor="#dcecf8" />
        </linearGradient>
        <linearGradient id="ts-grass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7aa23f" />
          <stop offset="1" stopColor="#4f7a26" />
        </linearGradient>
        <linearGradient id="ts-box" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff7a2e" />
          <stop offset="0.55" stopColor="#f2600f" />
          <stop offset="1" stopColor="#c94a06" />
        </linearGradient>
        <linearGradient id="ts-cab" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e7ebef" />
          <stop offset="0.5" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d5dbe1" />
        </linearGradient>
        <linearGradient id="ts-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1d2a36" />
          <stop offset="0.6" stopColor="#3b5466" />
          <stop offset="1" stopColor="#7fa1b8" />
        </linearGradient>
        <radialGradient id="ts-wheel">
          <stop offset="0.45" stopColor="#c7ccd2" />
          <stop offset="0.55" stopColor="#30353b" />
          <stop offset="1" stopColor="#111418" />
        </radialGradient>
      </defs>
      <rect width="320" height="210" fill="url(#ts-sky)" />
      <g fill="#fff" opacity="0.8">
        <ellipse cx="60" cy="34" rx="34" ry="8" />
        <ellipse cx="84" cy="30" rx="20" ry="7" />
        <ellipse cx="250" cy="48" rx="40" ry="7" opacity="0.6" />
      </g>
      <path d="M0 132 Q60 112 120 124 T240 118 T320 126 V150 H0 Z" fill="#8fb4c9" opacity="0.55" />
      <g stroke="#2f3a44" strokeWidth="0.7" fill="none" opacity="0.6">
        <path d="M0 70 Q100 86 200 74 T320 80" />
        <path d="M0 78 Q100 94 200 82 T320 88" />
        <line x1="268" y1="60" x2="268" y2="140" strokeWidth="1.6" />
        <line x1="258" y1="70" x2="278" y2="70" />
      </g>
      <path d="M0 136 Q80 128 160 134 T320 132 V210 H0 Z" fill="url(#ts-grass)" />
      <path d="M0 166 L320 152 V210 H0 Z" fill="#5d6166" />
      <path d="M0 166 L320 152" stroke="#c7c9cc" strokeWidth="1.5" />
      <path d="M0 190 L320 178" stroke="#f2f2f2" strokeWidth="1.4" strokeDasharray="18 14" opacity="0.7" />
      <g className="truck-bob">
        <ellipse cx="168" cy="176" rx="132" ry="7" fill="#000" opacity="0.28" />
        {/* reefer box */}
        <path d="M40 68 L232 56 L232 160 L40 166 Z" fill="url(#ts-box)" />
        <path d="M40 68 L232 56 L232 63 L40 75 Z" fill="#ffffff" opacity="0.25" />
        <path d="M40 166 L232 160 L232 166 L40 172 Z" fill="#2b2f35" />
        <rect x="36" y="66" width="6" height="104" rx="2" fill="#d0d4d8" />
        <text x="138" y="122" fontFamily="Inter, Arial, sans-serif" fontSize="30" fontWeight="800" fill="#fff" textAnchor="middle" transform="rotate(-2.6 138 122)" letterSpacing="0.5">
          Farm X
        </text>
        {/* cab */}
        <path d="M236 82 L272 80 Q284 80 288 94 L296 124 L298 160 L236 162 Z" fill="url(#ts-cab)" />
        <path d="M244 88 L270 87 Q278 87 281 96 L287 118 L244 120 Z" fill="url(#ts-glass)" />
        <path d="M248 92 L262 91 L254 116 L246 116 Z" fill="#fff" opacity="0.18" />
        <rect x="238" y="128" width="58" height="4" fill="#bfc6cd" />
        <rect x="288" y="134" width="10" height="10" rx="2" fill="#2a2f35" />
        <rect x="290" y="126" width="8" height="5" rx="1" fill="#ffe08a" />
        <rect x="236" y="150" width="62" height="12" rx="2" fill="#2b2f35" />
        <rect x="232" y="78" width="6" height="84" fill="#9aa3ad" />
        <path d="M272 96 h8 v10 h-8z" fill="#20262c" opacity="0.4" />
        {/* wheels */}
        {[78, 112, 262].map(x => (
          <g key={x}>
            <circle cx={x} cy="166" r="15" fill="url(#ts-wheel)" />
            <circle cx={x} cy="166" r="4" fill="#5a6168" />
          </g>
        ))}
        <path d="M60 148 h50 v8 h-50z" fill="#2b2f35" opacity="0.6" />
      </g>
    </svg>
  );
}
