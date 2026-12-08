/** Larger scene illustrations (SVG, theme-aware where they sit on cards). */

/** CCTV still of a truck on the weighbridge (Weighment Details). */
export function WeighbridgeCctvArt({className, stamp}: {className?: string; stamp?: string}) {
  return (
    <svg viewBox="0 0 400 210" className={className} role="img" aria-label="Weighbridge camera snapshot" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="cc-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fb3d6" />
          <stop offset="0.55" stopColor="#f3d3a6" />
          <stop offset="1" stopColor="#f6c48a" />
        </linearGradient>
        <linearGradient id="cc-silo" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7d8791" />
          <stop offset="0.45" stopColor="#d9dee3" />
          <stop offset="1" stopColor="#8a949e" />
        </linearGradient>
        <linearGradient id="cc-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a39d94" />
          <stop offset="1" stopColor="#5f5b55" />
        </linearGradient>
        <linearGradient id="cc-cab" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1f4f99" />
          <stop offset="1" stopColor="#3a74c9" />
        </linearGradient>
        <linearGradient id="cc-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <rect width="400" height="210" fill="url(#cc-sky)" />
      <circle cx="70" cy="96" r="26" fill="#fff4d6" opacity="0.8" />
      {[250, 290, 330, 370].map((x, i) => (
        <g key={x}>
          <rect x={x} y={40 + (i % 2) * 8} width="34" height={110 - (i % 2) * 8} fill="url(#cc-silo)" />
          <path d={`M${x} ${40 + (i % 2) * 8} l17 -14 l17 14z`} fill="#9aa4ad" />
          {[0, 1, 2, 3, 4, 5].map(k => (
            <line key={k} x1={x} x2={x + 34} y1={58 + k * 16} y2={58 + k * 16} stroke="#6f7983" strokeWidth="0.6" opacity="0.6" />
          ))}
        </g>
      ))}
      <rect x="236" y="70" width="16" height="80" fill="#9aa3ad" />
      <path d="M0 140 L400 128 V210 H0 Z" fill="url(#cc-ground)" />
      <path d="M40 186 L360 150 L392 160 L70 204 Z" fill="#8e8e8a" stroke="#c9c7c1" />
      <path d="M48 188 L356 153" stroke="#e6e3dd" strokeWidth="1.2" />
      {/* booth + operator */}
      <rect x="318" y="118" width="36" height="46" rx="2" fill="#d9dcdf" />
      <rect x="322" y="124" width="28" height="18" fill="#2c3c4c" />
      <circle cx="334" cy="133" r="4" fill="#e9c08f" />
      <rect x="329" y="137" width="10" height="9" fill="#d4ff3a" />
      <rect x="300" y="132" width="12" height="20" rx="2" fill="#5a636c" />
      <rect x="302" y="135" width="8" height="6" fill="#89f0c5" />
      {/* truck: flatbed with bags + blue cab */}
      <g>
        <path d="M70 150 L222 132 L224 158 L72 178 Z" fill="#c9a771" />
        {Array.from({length: 7}, (_, i) => (
          <path key={i} d={`M${78 + i * 20} ${147 - i * 2.3} q9 -10 18 -2 v14 h-18z`} fill="#e3cf9f" stroke="#b8975e" strokeWidth="0.6" />
        ))}
        <path d="M70 168 L224 150 L224 160 L70 180 Z" fill="#2a2d31" />
        <path d="M224 112 L262 108 Q270 108 272 120 L274 150 L224 158 Z" fill="url(#cc-cab)" />
        <path d="M230 116 L258 113 Q264 113 265 121 L266 134 L230 138 Z" fill="#14202c" />
        <path d="M232 118 L246 117 L238 134 L231 135 Z" fill="#fff" opacity="0.18" />
        <rect x="224" y="146" width="50" height="10" fill="#d0d6dc" />
        {[96, 122, 196, 254].map(x => (
          <g key={x}>
            <circle cx={x} cy={178 - (x - 96) * 0.11} r="9" fill="#16181b" />
            <circle cx={x} cy={178 - (x - 96) * 0.11} r="3.5" fill="#8d959d" />
          </g>
        ))}
      </g>
      <rect width="400" height="210" fill="url(#cc-shade)" />
      <g fontFamily="ui-monospace, monospace" fontSize="8" fill="#fff" opacity="0.85">
        <text x="10" y="14">REC ● CAM-04</text>
        <text x="390" y="14" textAnchor="end">{stamp ?? '26-05-2025 11:00:12'}</text>
      </g>
      <rect x="252" y="146" width="22" height="7" fill="none" stroke="#3ef0a0" strokeWidth="1.1" />
    </svg>
  );
}

/** Empty gate: boom barrier, zeroed scale display, ghost truck outline. */
export function GateEmptyArt({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 460 200" className={className} role="img" aria-label="Gate barrier down, scale at zero">
      <rect x="20" y="10" width="420" height="170" rx="18" fill="var(--blue-soft)" opacity="0.7" />
      <g fill="var(--line-strong)" opacity="0.9">
        <ellipse cx="160" cy="44" rx="34" ry="10" />
        <ellipse cx="186" cy="38" rx="20" ry="9" />
        <ellipse cx="348" cy="58" rx="28" ry="9" />
      </g>
      <rect x="52" y="154" width="384" height="8" rx="4" fill="#c9d6ee" />
      {[110, 240, 370].map(x => (
        <circle key={x} cx={x} cy="170" r="3" fill="#b4400c" />
      ))}
      <rect x="70" y="72" width="40" height="82" rx="4" fill="#1f2a3a" />
      <rect x="76" y="80" width="28" height="12" rx="2" fill="#a8b6cc" />
      <rect x="76" y="95" width="28" height="12" rx="2" fill="#a8b6cc" />
      <circle cx="90" cy="60" r="8" fill="#10b981" opacity="0.3" className="pulse-dot" />
      <circle cx="90" cy="60" r="4.5" fill="#10b981" />
      <rect x="122" y="96" width="14" height="58" rx="3" fill="#3b4656" />
      <g transform="rotate(-14 130 104)">
        <rect x="128" y="98" width="160" height="10" rx="5" fill="#fff" stroke="#c9d3e3" strokeWidth="1.2" />
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <rect key={i} x={136 + i * 22} y="98" width="11" height="10" fill="#f04e23" />
        ))}
        <circle cx="130" cy="103" r="6" fill="#f04e23" />
      </g>
      <rect x="236" y="66" width="80" height="26" rx="5" fill="#111827" />
      <text x="276" y="84" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="13" fontWeight="700" fill="#10b981">
        0.00 MT
      </text>
      <g fill="none" stroke="#9aa6b8" strokeWidth="1.6" strokeDasharray="5 4">
        <path d="M320 112 H366 V146 H320 Z" />
        <path d="M366 120 H388 L404 134 V146 H366" />
      </g>
      <circle cx="334" cy="150" r="8" fill="var(--surface)" stroke="#9aa6b8" strokeWidth="1.6" />
      <circle cx="390" cy="150" r="8" fill="var(--surface)" stroke="#9aa6b8" strokeWidth="1.6" />
    </svg>
  );
}

/** Open carton (No Pending Receiving). */
export function EmptyBoxArt({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 160 150" className={className} role="img" aria-label="Empty box">
      <g stroke="#b4400c" strokeWidth="4" strokeLinecap="round">
        <line x1="80" y1="8" x2="80" y2="24" />
        <line x1="56" y1="14" x2="62" y2="26" />
        <line x1="104" y1="14" x2="98" y2="26" />
      </g>
      <g stroke="#c2410c" strokeWidth="2.6" strokeLinejoin="round">
        <path d="M80 52 L132 70 L132 120 L80 140 L28 120 L28 70 Z" fill="#fde3d6" />
        <path d="M28 70 L80 88 L132 70" fill="none" />
        <path d="M80 88 V140" />
        <path d="M80 88 L132 70 L80 52 L28 70 Z" fill="#fbd0bd" />
        <path d="M28 70 L14 50 L66 34 L80 52" fill="#fff4ee" />
        <path d="M132 70 L146 50 L94 34 L80 52" fill="#fff4ee" />
        <rect x="96" y="96" width="20" height="13" rx="2" fill="#fde3d6" transform="skewY(-18) translate(0 34)" />
        <path d="M44 104 l20 7" strokeDasharray="4 4" />
      </g>
    </svg>
  );
}

/** Label printer with QR and cartons (QR Label queue). */
export function QrPrinterArt({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 300 150" className={className} role="img" aria-label="QR label printer">
      <rect x="22" y="86" width="56" height="50" fill="#e0a26a" />
      <rect x="40" y="66" width="70" height="72" fill="#eab07a" />
      <rect x="54" y="78" width="40" height="5" fill="#c98c55" />
      <rect x="196" y="70" width="74" height="66" fill="#eab07a" />
      <rect x="226" y="88" width="56" height="50" fill="#dca06b" opacity="0.85" />
      <rect x="90" y="18" width="120" height="110" rx="12" fill="#2f7cf6" />
      <rect x="90" y="18" width="120" height="110" rx="12" fill="url(#qp-g)" />
      <defs>
        <linearGradient id="qp-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#38bdf8" stopOpacity="0.7" />
          <stop offset="1" stopColor="#1d4ed8" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      <rect x="104" y="28" width="92" height="8" rx="3" fill="#1e3a8a" />
      <rect x="110" y="34" width="80" height="66" fill="#fff" />
      <g fill="#111">
        <rect x="132" y="44" width="36" height="36" fill="none" stroke="#111" strokeWidth="3" />
        <rect x="140" y="52" width="8" height="8" />
        <rect x="152" y="52" width="8" height="8" />
        <rect x="140" y="64" width="8" height="8" />
        <rect x="154" y="66" width="5" height="5" />
        {[118, 128, 150, 170, 180].map(x => (
          <rect key={x} x={x} y="88" width="3" height="8" />
        ))}
      </g>
      <circle cx="110" cy="116" r="4" fill="#4ade80" />
      <circle cx="122" cy="116" r="3" fill="#bfdbfe" />
    </svg>
  );
}

/** Stand-in photos for damage evidence. */
export function DamagePhotoArt({kind, className}: {kind: 'carton' | 'blister'; className?: string}) {
  if (kind === 'blister')
    return (
      <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Torn blister strip">
        <rect width="120" height="120" fill="#6b7280" />
        <rect width="120" height="120" fill="url(#bl-g)" />
        <defs>
          <linearGradient id="bl-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9ca3af" />
            <stop offset="1" stopColor="#374151" />
          </linearGradient>
        </defs>
        <g transform="rotate(-12 60 60)">
          <rect x="18" y="34" width="84" height="52" rx="4" fill="#d1d5db" />
          {[0, 1, 2, 3].map(c =>
            [0, 1].map(r => <ellipse key={`${c}${r}`} cx={32 + c * 19} cy={48 + r * 24} rx="7" ry="9" fill={c === 2 && r === 0 ? '#9ca3af' : '#f9fafb'} stroke="#9ca3af" />),
          )}
          <path d="M66 34 l6 12 l-8 8 l10 10 l-6 22" stroke="#4b5563" strokeWidth="2" fill="none" />
        </g>
      </svg>
    );
  return (
    <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Punctured carton">
      <rect width="120" height="120" fill="#5b4a3a" />
      <path d="M14 46 L60 28 L106 46 L106 98 L60 114 L14 98 Z" fill="#c69a63" />
      <path d="M14 46 L60 62 L106 46" stroke="#8f6b3f" fill="none" strokeWidth="1.5" />
      <path d="M60 62 V114" stroke="#8f6b3f" strokeWidth="1.5" />
      <path d="M24 56 l22 8 v10 l-22 -8z" fill="#e8d5b5" />
      <text x="30" y="66" fontSize="5" fontWeight="700" fill="#b91c1c" transform="rotate(18 30 66)">
        FRAGILE
      </text>
      <path d="M72 72 l8 -6 l6 10 l9 -3 l-4 12 l8 6 l-12 3 l-2 10 l-8 -8 l-9 4 l2 -11 l-8 -6z" fill="#3f2f22" />
      <path d="M14 46 L36 30 L80 20 L60 28" fill="#d9b483" />
    </svg>
  );
}

/** Street map with the live route (truck → warehouse). */
export function RouteMapArt({className, cover}: {className?: string; cover?: boolean}) {
  const streets = Array.from({length: 9}, (_, i) => i);
  return (
    <svg viewBox="0 0 560 330" className={className} role="img" aria-label="Live route map" preserveAspectRatio={cover ? "xMidYMid slice" : undefined}>
      <rect width="560" height="330" fill="#eef0f2" />
      <g transform="rotate(-28 280 165)" stroke="#fff" strokeWidth="9">
        {streets.map(i => (
          <line key={`h${i}`} x1="-200" x2="760" y1={-120 + i * 70} y2={-120 + i * 70} />
        ))}
        {streets.map(i => (
          <line key={`v${i}`} y1="-200" y2="530" x1={-60 + i * 80} x2={-60 + i * 80} />
        ))}
      </g>
      <g transform="rotate(-28 280 165)" stroke="#d9dde2" strokeWidth="1">
        {Array.from({length: 18}, (_, i) => (
          <line key={i} x1="-200" x2="760" y1={-85 + i * 35} y2={-85 + i * 35} />
        ))}
      </g>
      <path d="M36 196 l70 -10 l12 60 l-66 14z" fill="#b9dfb4" />
      <path d="M400 0 C430 120 410 220 470 330" stroke="#fff" strokeWidth="14" fill="none" />
      <text x="486" y="200" fontSize="22" fontWeight="700" fill="#6b7280" transform="rotate(-40 486 200)">
        José Ig
      </text>
      <path d="M166 118 L234 82 L360 278" stroke="#f59e0b" strokeWidth="5" fill="none" strokeLinejoin="round" />
      <path d="M166 118 L234 82 L360 278" stroke="#fff" strokeWidth="2" fill="none" strokeDasharray="6 10" className="route-dash" />
      <g>
        <circle cx="166" cy="118" r="18" fill="#f59e0b" stroke="#fff" strokeWidth="3" />
        <rect x="157" y="111" width="18" height="12" rx="2" fill="#fff" />
        <circle cx="161" cy="125" r="2" fill="#fff" />
        <circle cx="171" cy="125" r="2" fill="#fff" />
      </g>
      <g>
        <circle cx="360" cy="278" r="20" fill="#ef4444" stroke="#fff" strokeWidth="3" />
        <path d="M350 280 l10 -9 l10 9 v8 h-6 v-6 h-8 v6 h-6z" fill="#fff" />
      </g>
      <rect x="372" y="12" width="30" height="30" rx="6" fill="#3b82f6" />
      <rect x="379" y="19" width="16" height="13" rx="2" fill="#fff" />
    </svg>
  );
}

/** Feed product thumbnail: grain sack with a bowl of pellets. `tone` tints the sack label. */
export function ProductArt({className, tone = '#16a34a'}: {className?: string; tone?: string}) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Feed product">
      <ellipse cx="32" cy="57" rx="24" ry="4" fill="#000" opacity="0.12" />
      <path d="M14 20 Q12 12 20 10 L44 10 Q52 12 50 20 L52 50 Q52 56 46 56 L18 56 Q12 56 12 50 Z" fill="#e8d6ad" stroke="#c7a873" />
      <path d="M18 10 Q24 4 32 8 Q40 4 46 10" fill="none" stroke="#b08850" strokeWidth="2" />
      <rect x="18" y="26" width="28" height="16" rx="3" fill={tone} />
      <path d="M22 34 h20 M22 38 h12" stroke="#fff" strokeWidth="2" opacity="0.85" />
      <ellipse cx="44" cy="52" rx="13" ry="5" fill="#8b5a2b" />
      {[[38, 49], [42, 48], [46, 49], [50, 50], [40, 52], [45, 51], [48, 53]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.8" fill="#d9a441" />
      ))}
      <path d="M6 40 q6 -8 10 2" stroke="#4d7c0f" strokeWidth="2" fill="#65a30d" />
    </svg>
  );
}

/** Wide light map with an orange route between a warehouse pin and a truck pin (shipment dashboard). */
export function RouteWideArt({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 700 130" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label="Optimized route map">
      <rect width="700" height="130" fill="#e9edf1" />
      <path d="M0 0h700v130H0z" fill="url(#rw-land)" opacity=".6" />
      <defs>
        <linearGradient id="rw-land" x1="0" x2="1">
          <stop offset="0" stopColor="#dfe6ec" />
          <stop offset="1" stopColor="#f1f3f5" />
        </linearGradient>
      </defs>
      <path d="M-10 92 C80 70 120 118 210 104 S330 60 420 86 S560 128 710 96 V130 H-10z" fill="#d5dee6" />
      <path d="M260 0 C250 40 300 70 280 130" stroke="#fff" strokeWidth="5" fill="none" />
      <path d="M470 0 C480 50 440 80 470 130" stroke="#fff" strokeWidth="4" fill="none" />
      <path d="M0 40 C150 30 300 50 700 28" stroke="#fff" strokeWidth="4" fill="none" />
      <path d="M552 64 l40 -8 l8 30 l-36 8z" fill="#cfe5c9" />
      <path d="M150 92 l34 -6 l6 22 l-32 6z" fill="#cfe5c9" />
      <path d="M330 44 C380 40 420 104 480 98 S560 64 640 46" stroke="#fb6a1d" strokeWidth="5" fill="none" strokeLinecap="round" />
      <g transform="translate(330 44)">
        <path d="M0 0 C-14 -12 -14 -30 0 -32 C14 -30 14 -12 0 0z" fill="#fb6a1d" />
        <circle cy="-20" r="9" fill="#fff" />
        <path d="M-5 -18 v-4 l5 -3 l5 3 v4z" fill="#fb6a1d" />
      </g>
      <g transform="translate(640 46)">
        <path d="M0 0 C-14 -12 -14 -30 0 -32 C14 -30 14 -12 0 0z" fill="#fb6a1d" />
        <circle cy="-20" r="9" fill="#fff" />
        <rect x="-6" y="-24" width="8" height="6" rx="1" fill="#fb6a1d" />
        <rect x="2" y="-22" width="4" height="4" rx="1" fill="#fb6a1d" />
      </g>
    </svg>
  );
}

/** Orange carton with a QR label and a green check (QR queue: everything labelled). */
export function QrDoneArt({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 240 170" className={className} role="img" aria-label="Labelled carton">
      <defs>
        <radialGradient id="qrDoneGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde7c8" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fde7c8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="120" cy="82" r="80" fill="url(#qrDoneGlow)" />
      <circle cx="44" cy="40" r="5" fill="#fbbf24" />
      <circle cx="170" cy="136" r="3.5" fill="#34d399" />
      <ellipse cx="120" cy="140" rx="50" ry="11" fill="#e5e7eb" />
      <path d="M120 54 L164 72 L164 118 L120 136 L76 118 L76 72 Z" fill="#f59e0b" />
      <path d="M120 54 L164 72 L120 90 L76 72 Z" fill="#fbbf24" />
      <path d="M120 90 L164 72 L164 118 L120 136 Z" fill="#d97706" />
      <path d="M98 63 L142 81 L142 87 L98 69 Z" fill="#f59e0b" opacity="0.7" />
      <g transform="translate(86 92) skewY(22)">
        <rect width="24" height="22" rx="2" fill="#fff" />
        <g fill="#1f2937">
          <rect x="3" y="3" width="6" height="6" />
          <rect x="15" y="3" width="6" height="6" />
          <rect x="3" y="13" width="6" height="6" />
          <rect x="12" y="12" width="3" height="3" />
          <rect x="16" y="15" width="4" height="4" />
        </g>
      </g>
      <circle cx="162" cy="40" r="17" fill="#10b981" stroke="#fff" strokeWidth="4" />
      <path d="M154 40 l6 6 l10 -11" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
