/**
 * Warehouse Storage Grid (W8.06–W8.10) mock data: racks and bins with batches,
 * capacity limits and audit trail, exception types, put-away strategy rules and
 * replenishment tasks. Served by storageRepository.
 */

export type StorageZone = 'Ambient' | 'Cold room' | 'Rx cage' | 'Quarantine';
export type BinState = 'Available' | 'Full' | 'Occupied' | 'Reserved';

export interface BinBatch {
  batch: string;
  product: string;
  receipt: string;
  expiry: string;
  units: number;
  quality: 'Released' | 'QC hold';
}
export interface BinAudit {
  at: string;
  text: string;
  operator: string;
}
export interface GridBin {
  code: string;
  rack: string;
  /** "Cold room 1 · Rack 02 · Shelf 03" */
  location: string;
  zone: StorageZone;
  zoneLetter: 'A' | 'B' | 'C' | 'D';
  storageClass: string;
  capacity: number;
  used: number;
  weightCap: number;
  volumeCap: number;
  /** kg and m³ per unit. */
  unitKg: number;
  unitM3: number;
  reserved: boolean;
  temp: string;
  tempRange: string;
  batches: BinBatch[];
  audit: BinAudit[];
  exceptions: {id: string; type: string; note: string; at: string}[];
}

export interface GridRack {
  id: string;
  label: string;
  zone: StorageZone;
  zoneLetter: 'A' | 'B' | 'C' | 'D';
}

export const MOCK_STORAGE_ZONES: readonly StorageZone[] = ['Ambient', 'Cold room', 'Rx cage', 'Quarantine'];

export const MOCK_STORAGE_RACKS: GridRack[] = [
  {id: 'A3-R05', label: 'Ambient A3 · Rack 05', zone: 'Ambient', zoneLetter: 'A'},
  {id: 'A3-R06', label: 'Ambient A3 · Rack 06', zone: 'Ambient', zoneLetter: 'A'},
  {id: 'C1-R02', label: 'Cold room 1 · Rack 02', zone: 'Cold room', zoneLetter: 'B'},
  {id: 'X1-R01', label: 'Rx cage 1 · Rack 01', zone: 'Rx cage', zoneLetter: 'C'},
  {id: 'Q1-R01', label: 'Quarantine 1 · Rack 01', zone: 'Quarantine', zoneLetter: 'D'},
];

type ZoneMeta = {cls: string; area: string; temp: string; range: string; cap: number; kg: number; m3: number; unitKg: number; unitM3: number; products: [string, string, string][]};
const ZONE_META: Record<StorageZone, ZoneMeta> = {
  Ambient: {cls: 'Fertilizer · ambient', area: 'Ambient A3', temp: '29°C', range: 'Ambient', cap: 900, kg: 45000, m3: 60, unitKg: 50, unitM3: 0.07, products: [['DAP Fertilizer', 'B2408', '30 Jun 2028'], ['Urea', 'U2407', '31 Dec 2027'], ['Potash (MOP)', 'P2409', '31 Mar 2028']]},
  'Cold room': {cls: 'Biologicals · cold', area: 'Cold room 1', temp: '3.4°C', range: '2–8°C', cap: 500, kg: 50, m3: 0.25, unitKg: 0.1, unitM3: 0.0005, products: [['ND LaSota', 'B2408', '31 Mar 2027'], ['IBD Gumboro', 'G2402', '28 Feb 2027']]},
  'Rx cage': {cls: 'Veterinary Rx · secured', area: 'Rx cage 1', temp: '24°C', range: '15–25°C', cap: 300, kg: 120, m3: 0.6, unitKg: 0.25, unitM3: 0.001, products: [['Oxytetracycline', 'X2405', '31 Oct 2027'], ['Ivermectin', 'V2403', '30 Sep 2027']]},
  Quarantine: {cls: 'Quarantine · hold', area: 'Quarantine 1', temp: '27°C', range: 'Ambient', cap: 400, kg: 20000, m3: 30, unitKg: 50, unitM3: 0.07, products: [['DAP Fertilizer', 'B2398', '31 Jan 2028'], ['Seed treatment', 'S2401', '31 May 2027']]},
};

/** Which storage classes each zone accepts / blocks (W8.08 "Storage compatibility"). */
export const MOCK_ZONE_COMPAT: Record<StorageZone, {allowed: string; blocked: string}> = {
  Ambient: {allowed: 'Fertilizer · ambient', blocked: 'Biologicals, Rx, quarantine'},
  'Cold room': {allowed: 'Biologicals · 2–8°C', blocked: 'Ambient, Rx, quarantine'},
  'Rx cage': {allowed: 'Veterinary Rx · 15–25°C · restricted', blocked: 'Ambient, biologicals, quarantine'},
  Quarantine: {allowed: 'Held or rejected stock only', blocked: 'Released stock'},
};

/** Fill pattern per rack (fraction of capacity, -1 = reserved). Fixed so the grid is stable between reloads. */
const FILL: Record<string, number[]> = {
  'A3-R05': [1, 0.72, 0, 0.45, 1, -1, 0.3, 0, 0.88, 0.6, 0],
  'A3-R06': [0.5, 0, 1, 0.25, -1, 0.9, 0, 0.66, 1, 0.12, 0.4],
  'C1-R02': [0.08, 0.38, 0.7, 0, 1, 0.42, -1, 0.15, 0, 0.55, 1],
  'X1-R01': [0.33, 1, 0, -1, 0.5, 0.2, 0.8, 0, 0.6, 1, 0],
  'Q1-R01': [1, 0.5, -1, 0, 0.25, 0, 0.75, 1, 0, 0.4, -1],
};
const pad = (n: number) => String(n).padStart(2, '0');

export const MOCK_STORAGE_BINS: GridBin[] = MOCK_STORAGE_RACKS.flatMap(r => {
  const z = ZONE_META[r.zone];
  return FILL[r.id]!.map((f, i): GridBin => {
    // 11 bins: shelf 1 has 3, shelves 2 and 3 have 4 each.
    const shelf = i < 3 ? 1 : Math.floor((i - 3) / 4) + 2;
    const slot = i < 3 ? i + 1 : ((i - 3) % 4) + 1;
    const code = `${r.id}-S${shelf}-B${pad(slot)}`;
    const used = f < 0 ? 0 : Math.round(z.cap * f);
    const p = z.products[i % z.products.length]!;
    const batches: BinBatch[] = used ? [{batch: p[1], product: p[0], receipt: `CN-2026-00${40 + (i % 8)}`, expiry: p[2], units: used, quality: r.zone === 'Quarantine' ? 'QC hold' : 'Released'}] : [];
    return {
      code,
      rack: r.id,
      location: `${z.area} · Rack ${r.id.slice(-2)} · Shelf ${pad(shelf)}`,
      zone: r.zone,
      zoneLetter: r.zoneLetter,
      storageClass: z.cls,
      capacity: z.cap,
      used,
      weightCap: z.kg,
      volumeCap: z.m3,
      unitKg: z.unitKg,
      unitM3: z.unitM3,
      reserved: f < 0,
      temp: z.temp,
      tempRange: z.range,
      batches,
      audit: used ? [{at: '09:12', text: `PA-00${30 + i} · ${used} units stored`, operator: 'Ravi Kumar'}] : [],
      exceptions: [],
    };
  });
});

// The Figma bin (W8.07 / W8.08): C1-R02-S3-B04 holds two released ND LaSota batches, 228 / 500.
const figmaBin = MOCK_STORAGE_BINS.find(b => b.code === 'C1-R02-S3-B04');
if (figmaBin) {
  figmaBin.used = 228;
  figmaBin.batches = [
    {batch: 'B2408', product: 'ND LaSota', receipt: 'CN-2026-0048', expiry: '31 Mar 2027', units: 188, quality: 'Released'},
    {batch: 'B2402', product: 'ND LaSota', receipt: 'CN-2026-0041', expiry: '15 Jan 2027', units: 40, quality: 'Released'},
  ];
  figmaBin.audit = [
    {at: '14:32', text: 'PA-0048 · 188 units stored', operator: 'Priyad Sharma'},
    {at: '14:38', text: 'QC-0048 · 188 units released', operator: 'Priyad Sharma'},
  ];
}

export const MOCK_BIN_EXCEPTION_TYPES = ['Temperature alert', 'Capacity exceeded', 'Wrong location', 'Damaged bin / rack', 'Temperature excursion', 'Wrong product in bin', 'Count mismatch', 'Blocked access', 'Label missing or unreadable'];

export interface StrategyRule {
  id: string;
  priority: number;
  name: string;
  condition: string;
  enabled: boolean;
  /** Mandatory rules (compatibility) cannot be disabled or removed. */
  mandatory?: boolean;
}
export const MOCK_STRATEGY_RULES: StrategyRule[] = [
  {id: 'fixed', priority: 1, name: 'Fixed-bin', condition: 'SKU assigned bin', enabled: true},
  {id: 'nearest', priority: 2, name: 'Nearest-empty', condition: 'Compatible free space', enabled: true},
  {id: 'fefo', priority: 3, name: 'FEFO consolidation', condition: 'Same SKU / expiry order', enabled: true},
  {id: 'zone', priority: 4, name: 'Zone rules', condition: 'Cold 2–8°C / Rx restricted', enabled: true, mandatory: true},
];

/** Pick-face bins (not part of the reserve racks) that replenishment fills. */
export interface PickFace {
  code: string;
  product: string;
  batch: string;
  used: number;
  max: number;
  min: number;
}
export const MOCK_PICK_FACES: PickFace[] = [
  {code: 'C1-P01-S1-B01', product: 'ND LaSota', batch: 'B2408', used: 20, max: 120, min: 30},
  {code: 'A3-P02-S1-B01', product: 'DAP Fertilizer', batch: 'B2408', used: 40, max: 300, min: 80},
];

export interface ReplenishTask {
  id: string;
  product: string;
  batch: string;
  qty: number;
  source: string;
  destination: string;
  status: 'Open' | 'Completed';
}
export const MOCK_REPLENISH_TASKS: ReplenishTask[] = [
  {id: 'RP-0048', product: 'ND LaSota', batch: 'B2408', qty: 100, source: 'C1-R02-S3-B04', destination: 'C1-P01-S1-B01', status: 'Open'},
  {id: 'RP-0049', product: 'DAP Fertilizer', batch: 'B2408', qty: 200, source: 'A3-R05-S1-B01', destination: 'A3-P02-S1-B01', status: 'Open'},
];

// ── Bin-to-bin transfer (W8.11) ─────────────────────────────────────────────
/** Reserve locations outside the five grid racks (transfer targets only, not drawn on the grid). */
export const MOCK_RESERVE_BINS: GridBin[] = [
  {
    code: 'C1-R03-S1-B06',
    rack: 'C1-R03',
    location: 'Cold room 1 · Rack 03 · Shelf 01 · reserve',
    zone: 'Cold room',
    zoneLetter: 'B',
    storageClass: 'Biologicals · cold',
    capacity: 500,
    used: 0,
    weightCap: 50,
    volumeCap: 0.25,
    unitKg: 0.1,
    unitM3: 0.0005,
    reserved: false,
    temp: '3.6°C',
    tempRange: '2–8°C',
    batches: [],
    audit: [],
    exceptions: [],
  },
];

export interface TransferTask {
  id: string;
  product: string;
  batch: string;
  qty: number;
  source: string;
  destination: string;
  status: 'Open' | 'Completed';
}
export const MOCK_TRANSFER_TASKS: TransferTask[] = [
  {id: 'BT-0048', product: 'ND LaSota', batch: 'B2408', qty: 40, source: 'C1-R02-S3-B04', destination: 'C1-R03-S1-B06', status: 'Open'},
];
