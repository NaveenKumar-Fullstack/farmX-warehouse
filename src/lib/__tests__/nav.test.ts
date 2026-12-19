import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {activeNav, NAV_GROUPS, searchNav, SIDEBAR, SIDEBAR_SECONDARY, visibleNav} from '@/constants/nav';

const ALL = [...SIDEBAR, ...SIDEBAR_SECONDARY];
const ROOT = join(__dirname, '../../app/(panel)');

describe('sidebar', () => {
  it('opens a real page from every menu entry', () => {
    const hrefs = ALL.flatMap(i => [i.href, ...(i.children ?? []).map(c => c.href)]);
    expect(hrefs.filter(h => !existsSync(join(ROOT, h, 'page.tsx')))).toEqual([]);
  });
  it('starts every module with its dashboard and lists no page twice', () => {
    for (const i of ALL) {
      const pages = (i.children ?? []).map(c => c.href);
      expect(pages[0], i.label).toBe(i.href);
      expect(new Set(pages).size, i.label).toBe(pages.length);
      expect(NAV_GROUPS, i.label).toContain(i.group);
    }
  });
  it.each([
    ['/dashboard', 'Dashboard', '/dashboard'],
    ['/inbound/dashboard', 'Inbound Operations', '/inbound/dashboard'],
    ['/inbound/grn/123', 'Inbound Operations', '/inbound'],
    ['/gate/dock', 'Inbound Operations', '/gate/dock'],
    ['/in-stock/product/SKU-1', 'Inventory Management', '/in-stock'],
    ['/in-stock/low-stock', 'Stock Refill & Procurement', '/in-stock/low-stock'],
    ['/in-stock/restock/po', 'Stock Refill & Procurement', '/in-stock/restock/po'],
    ['/fulfilment/new', 'Order Fulfilment', '/fulfilment/new'],
    ['/pick-pack/scan', 'Picking & Packing', '/pick-pack/queue'],
    ['/settings', 'Warehouse Setup', '/setup/system'],
  ])('%s belongs to %s', (path, module, page) => expect(activeNav(ALL, path)).toEqual({module, page}));
  it('lights nothing for a path outside the menu', () => expect(activeNav(ALL, '/account/profile')).toEqual({module: null, page: null}));
  it('finds pages by name first, then by module', () => {
    expect(searchNav(ALL, 'cycle')[0]).toMatchObject({href: '/in-stock/cycle-count', module: 'Inventory Management'});
    expect(searchNav(ALL, 'low stock').map(r => r.href)).toContain('/in-stock/low-stock');
    expect(searchNav(ALL, '  ')).toEqual([]);
    expect(searchNav(ALL, 'zzz')).toEqual([]);
  });
  it('hides pages the user may not open', () => {
    const pages = visibleNav(ALL, a => !!a?.perm?.includes('gate.view')).flatMap(i => i.children ?? []);
    expect(pages.map(c => c.href)).toContain('/gate');
    expect(pages.map(c => c.href)).not.toContain('/in-stock/all');
  });
});
