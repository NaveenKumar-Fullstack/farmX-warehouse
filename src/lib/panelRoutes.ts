/**
 * Panel page for a search / scan hit, where one exists today. Others open the search page with the
 * code; module prompts add their detail pages here.
 */
const ROUTES: Record<string, (id: string) => string> = {
  receiving: id => `/receiving/${encodeURIComponent(id)}`,
  gate_shipment: id => `/gate/shipments/${encodeURIComponent(id)}`,
  sku: id => `/in-stock/product/${encodeURIComponent(id)}`,
  bin: id => `/storage/bin/${encodeURIComponent(id)}`,
  batch: id => `/in-stock/batch/${encodeURIComponent(id)}`,
  receipt: id => `/inbound/grn/${encodeURIComponent(id)}`,
  grn: id => `/inbound/grn/${encodeURIComponent(id)}`,
  restock: id => `/in-stock/restock/requests?id=${encodeURIComponent(id)}`,
  po: id => `/in-stock/restock/requests?id=${encodeURIComponent(id)}`,
  asn: id => `/inbound/shipments/${encodeURIComponent(id)}`,
};

export const panelRouteFor = (type: string, id: string, fallbackQuery?: string): string =>
  ROUTES[type]?.(id) ?? `/search?q=${encodeURIComponent(fallbackQuery ?? id)}`;

export const HIT_LABEL: Record<string, string> = {
  warehouse: 'Warehouse',
  pin: 'PIN',
  bin: 'Bin',
  sku: 'SKU',
  batch: 'Batch',
  unit: 'Unit QR',
  receipt: 'Receipt',
  restock: 'Restock',
  transfer: 'Transfer',
  gate_shipment: 'Gate shipment',
  gate_entry: 'Gate entry',
  gate_pass: 'Gate pass',
  grn: 'GRN',
  po: 'PO',
  asn: 'ASN',
  receiving: 'Receiving',
  order: 'Order',
  vehicle: 'Vehicle',
  invoice: 'Invoice',
  label: 'Label',
};
