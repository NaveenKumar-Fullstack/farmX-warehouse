/**
 * Legacy mock switch + placeholder paths.
 *
 * The real data layer is `src/api` (client, op keys from `npm run gen:api`). The gateway URL
 * (NEXT_PUBLIC_API_BASE_URL) is only used by next.config.ts to proxy `/v1/*`.
 */

/** @deprecated Calls are same-origin (`/v1/*`, proxied). Prompt 16 deletes this. */
export const API_BASE_URL = '';

/**
 * @deprecated Pages that still read mocks. Mocks stay ON until each module prompt rewires its
 * pages; set NEXT_PUBLIC_WMS_MOCKS=0 to see which pages still depend on them. Prompt 16 deletes this.
 */
export const isMockMode = () => process.env.NEXT_PUBLIC_WMS_MOCKS !== '0';

/**
 * @deprecated Placeholder paths; most do not exist in the backend. Use contract op keys
 * (`callOp('GET /v1/wms/…')`). Prompt 16 deletes this.
 */
export const ENDPOINTS = {
  WAREHOUSES: '/wms/warehouses',
  OVERVIEW: '/wms/dashboard/overview',
  STOCK: '/wms/dashboard/stock',
  FULFILMENT: '/wms/dashboard/fulfilment',
  ROLE_HOME: '/wms/dashboard/role',
  OWNERSHIP: '/wms/dashboard/ownership',
  SLA: '/wms/dashboard/sla',
  ORDERS: '/wms/orders',
  ALERTS: '/wms/alerts',
  NOTIFICATIONS: '/wms/notifications',
  SEARCH: '/wms/search',
  GATE: '/wms/gate',
  GATE_SHIPMENTS: '/wms/gate/shipments',
  GATE_SHIPMENT: (id: string) => `/wms/gate/shipments/${encodeURIComponent(id)}`,
  GATE_IN: (id: string) => `/wms/gate/shipments/${encodeURIComponent(id)}/gate-in`,
  GATE_VEHICLE: (reg: string) => `/wms/gate/vehicles/${encodeURIComponent(reg)}`,
  GATE_WEIGHMENTS: '/wms/gate/weighments',
  RECEIVING: '/wms/receiving',
  RECEIPT: (id: string) => `/wms/receiving/${encodeURIComponent(id)}`,
  VARIANCES: '/wms/receiving/variances',
  VARIANCE: (id: string) => `/wms/receiving/variances/${encodeURIComponent(id)}`,
  QR_QUEUE: '/wms/qr-labels',
  INVENTORY: '/wms/inventory',
  SKUS: '/wms/inventory/skus',
  SKU_BATCHES: (sku: string) => `/wms/inventory/skus/${encodeURIComponent(sku)}/batches`,
  RESERVATIONS: '/wms/inventory/reservations',
  LEDGER: '/wms/inventory/ledger',
  LEDGER_RESERVATIONS: '/wms/inventory/ledger/reservations',
  LEDGER_MOVEMENTS: '/wms/inventory/ledger/movements',
  EXCEPTIONS: '/wms/inventory/exceptions',
  SALES_ORDERS: '/wms/sales-orders',
  SALES_ORDER: (id: string) => `/wms/sales-orders/${encodeURIComponent(id)}`,
  OPS: (key: string) => `/wms/ops/${encodeURIComponent(key)}`,
  MODULE: (slug: string) => `/wms/modules/${encodeURIComponent(slug)}`,
} as const;
