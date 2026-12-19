/**
 * Records arrive from the backend with a link in ITS route names ("counts/<id>", "/stock/restock-requests/<id>").
 * This turns such a link into the panel screen that shows the record, so no card, task or alert opens a 404.
 * Every target is checked against the real pages in __tests__/panelLink.test.ts.
 */
type Make = (id: string, q: URLSearchParams) => string;
const q1 = (path: string, key: string): Make => id => `${path}?${key}=${encodeURIComponent(id)}`;
const to = (path: string): Make => () => path;
const seg = (path: string): Make => id => `${path}/${encodeURIComponent(id)}`;

const FLOOR_TASK: Record<string, string> = {PUTAWAY: '/put-away', REPLENISH: '/storage/replenishment', REPLENISHMENT: '/storage/replenishment', BIN_TRANSFER: '/storage/transfer', TRANSFER: '/storage/transfer'};

/** First match wins; ":" is the record id. */
const RULES: readonly [RegExp, Make][] = [
  [/^\/stock\/restock-requests\/prefill$/, (_, q) => `/in-stock/restock/request?${q}`],
  [/^\/stock\/restock-requests\/([^/]+)$/, q1('/in-stock/restock/requests', 'id')],
  [/^\/stock\/restock-requests$/, (_, q) => `/in-stock/restock/requests${q.size ? `?${q}` : ''}`],
  [/^\/stock\/batches\/([^/]+)$/, seg('/in-stock/batch')],
  [/^\/stock\/products\/([^/]+)$/, seg('/in-stock/product')],
  [/^\/stock\/receipts\/([^/]+)$/, seg('/inbound/grn')],
  [/^\/stock\/adjustments/, to('/in-stock/adjustment')],
  [/^\/stock\/transfers/, to('/transfer/approvals')],
  [/^\/stock\/alerts/, to('/alerts')],
  [/^\/stock(\/|$)/, to('/in-stock/overview')],
  [/^\/counts\/([^/]+)/, q1('/in-stock/cycle-count/review', 'count')],
  [/^\/counts$/, to('/in-stock/cycle-count')],
  [/^\/putaway\/tasks\/([^/]+)/, q1('/put-away', 'task')],
  [/^\/(putaway|floor)(\/|$)/, to('/put-away')],
  [/^\/team\/tasks\/[^/]+/, to('/team/tasks')],
  [/^\/labels\/reprint-requests/, to('/qr-label/relabel')],
  [/^\/labels(\/|$)/, to('/qr-label/queue')],
  [/^\/quarantine(\/|$)/, to('/quality/quarantine')],
  [/^\/gate\/entries\/([^/]+)\/documents$/, q1('/gate/documents', 'entry')],
  [/^\/gate\/entries\/([^/]+)/, q1('/gate/approval', 'entry')],
  [/^\/gate\/asns\/([^/]+)/, seg('/inbound/shipments')],
  [/^\/(fulfilment\/)?exceptions(\/|$)/, to('/fulfilment/exceptions')],
  [/^\/fulfilment\/tasks\/([^/]+)/, q1('/pick-pack/scan', 'task')],
  [/^\/fulfilment\/shipments\/([^/]+)\/delivery-attempts$/, q1('/dispatch/failed', 'shipment')],
  [/^\/fulfilment\/shipments\/([^/]+)\/documents$/, q1('/dispatch/invoice', 'shipment')],
  [/^\/fulfilment\/shipments\/([^/]+)/, q1('/fulfilment/tasks', 'shipment')],
  [/^\/(fulfilment\/pack-materials|picking\/pack-material)/, to('/pick-pack/packing')],
  [/^\/picking\/short-picks/, to('/pick-pack/exceptions')],
  [/^\/picking(\/|$)/, to('/pick-pack/queue')],
  [/^\/(dispatch\/vehicles|fleet)(\/|$)/, to('/dispatch/logistics')],
  [/^\/storage\/bins\/([^/]+)$/, seg('/storage/bin')],
  [/^\/vendors\/sor-returns/, to('/returns/vendor')],
];

/** Top-level areas the panel really has; a link outside them opens the dashboard instead of a 404. */
const AREAS = /^\/(account|alerts|dashboard|dispatch|fulfilment|gate|in-stock|inbound|orders|pick-pack|put-away|qr-label|quality|receiving|reports|returns|search|settings|setup|storage|team|transfer|vendors)(\/|$)/;

export function panelLink(link: string, type?: string): string {
  const url = new URL(`/${link.trim().replace(/^\/+/, '')}`, 'http://panel');
  const path = url.pathname.replace(/^\/v1\/wms(?=\/)/, '').replace(/(.)\/+$/, '$1');
  const floor = path.match(/^\/floor\/tasks\/([^/]+)/);
  const floorPage = floor && type ? FLOOR_TASK[type] : undefined;
  if (floor && floorPage) return `${floorPage}?task=${floor[1]}`;
  for (const [re, make] of RULES) {
    const m = path.match(re);
    if (m) return make(decodeURIComponent(m[1] ?? ''), url.searchParams);
  }
  return AREAS.test(path) ? `${path}${url.search}` : '/dashboard';
}
