import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';
import {panelLink} from '../panelLink';

const APP = fileURLToPath(new URL('../../app/(panel)', import.meta.url));
const DYNAMIC = ['[id]', '[sku]', '[code]', '[grn]'];
/** The page file behind a link, with the last segment allowed to be a dynamic one. */
const pageExists = (href: string) => {
  const path = href.split('?')[0]!;
  const parent = path.slice(0, path.lastIndexOf('/'));
  return existsSync(`${APP}${path}/page.tsx`) || DYNAMIC.some(d => existsSync(`${APP}${parent}/${d}/page.tsx`));
};

/** Every link shape the warehouse service sends (deepLink fields, alerts, approvals, team tasks, search). */
const SENT = [
  '/stock/restock-requests/prefill?warehouseId=w&variantId=v', '/stock/restock-requests?status=PENDING_APPROVAL', 'stock/restock-requests/x1',
  '/stock/batches/x1', '/stock/products/x1', '/stock/receipts/x1', '/stock/units/x1', 'stock/adjustments/x1', 'stock/transfers/x1', '/stock/alerts?type=expiry',
  '/counts/x1', 'counts/x1', '/counts?status=PENDING_APPROVAL', 'floor/tasks/x1', 'floor/approvals/x1', '/putaway/tasks', '/putaway/tasks/x1', 'team/tasks/x1',
  'labels/reprint-requests/x1', 'quarantine/write-offs/x1', 'receiving/variances/x1', '/receiving/x1', '/receiving?tab=pending', 'gate/entries/x1', '/gate/entries/x1/documents',
  '/gate/asns/x1', '/gate/shipments/x1', '/exceptions/x1', '/fulfilment/exceptions/x1', '/fulfilment/tasks/x1', '/fulfilment/shipments/x1', '/fulfilment/shipments/x1/documents',
  '/fulfilment/shipments/x1/delivery-attempts', '/fulfilment/pack-materials/stock?warehouseId=w', '/picking/pack-material-requests', '/picking/short-picks/x1', '/picking/waves/x1',
  '/dispatch/vehicles/x1', '/dispatch/vehicles/x1/maintenance', '/fleet/maintenance', '/storage/bins/x1', '/vendors/sor-returns?vendorId=x1', '/something/new/x1',
];

describe('panelLink', () => {
  it.each(SENT)('%s opens a real page', link => {
    expect({link, href: panelLink(link), ok: pageExists(panelLink(link))}).toMatchObject({ok: true});
  });

  it('keeps the record', () => {
    expect(panelLink('counts/c1')).toBe('/in-stock/cycle-count/review?count=c1');
    expect(panelLink('floor/tasks/t1', 'REPLENISH')).toBe('/storage/replenishment?task=t1');
    expect(panelLink('/v1/wms/fulfilment/shipments/s1/delivery-attempts')).toBe('/dispatch/failed?shipment=s1');
    expect(panelLink('/stock/restock-requests?status=PENDING_APPROVAL')).toBe('/in-stock/restock/requests?status=PENDING_APPROVAL');
  });

  it('never leaves the panel', () => {
    expect(panelLink('//evil.example/x')).toBe('/dashboard');
    expect(panelLink('https://evil.example/x')).toBe('/dashboard');
  });
});
