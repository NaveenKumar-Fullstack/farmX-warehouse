/**
 * Sidebar (Figma order: 14 modules) and dashboard tabs. `icon` names map to
 * components/ui/Icon. A module with `children` opens a dropdown; `match` lists
 * extra paths that keep the module highlighted.
 */
export type NavChild = {label: string; href: string; match?: readonly string[]};
export type NavItem = {label: string; href: string; icon: string; match?: readonly string[]; children?: readonly NavChild[]};

export const SIDEBAR: readonly NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: 'home',
    match: ['/dashboard', '/alerts', '/search'],
    children: [
      {label: 'Overview', href: '/dashboard', match: ['/dashboard/reconciliation', '/dashboard/smart', '/dashboard/shipments', '/dashboard/role']},
      {label: 'Real-time Stock', href: '/dashboard/stock'},
      {label: 'Order Status', href: '/dashboard/order-status'},
      {label: 'Alerts & Notifications', href: '/alerts', match: ['/alerts/orders', '/search']},
      {label: 'My Team Dashboard', href: '/dashboard/team'},
      {label: 'Stock Ownership', href: '/dashboard/ownership'},
      {label: 'SLA & Performance', href: '/dashboard/sla'},
    ],
  },
  {
    label: 'Inbound Operations',
    href: '/inbound/dashboard',
    icon: 'truckFill',
    match: ['/inbound', '/gate', '/receiving', '/qr-label', '/put-away', '/storage'],
    children: [
      {label: 'Expected Shipments', href: '/inbound/expected', match: ['/inbound/shipments']},
      {label: 'Review ASN', href: '/gate/asn', match: ['/inbound/asn-review']},
      {label: 'Gate Entry & Weighbridge', href: '/gate', match: ['/gate/entry', '/gate/documents', '/gate/weighbridge', '/gate/weighment', '/gate/variance', '/gate/approval', '/gate/pass', '/gate/shipments', '/gate/security']},
      {label: 'Dock Scheduling', href: '/gate/dock'},
      {label: 'Receiving Queue', href: '/receiving', match: ['/receiving/verify', '/receiving/blind', '/receiving/live', '/receiving/workspace', '/receiving/items']},
      {label: 'Damage & Variance', href: '/receiving/variances', match: ['/receiving/variances']},
      {label: 'GRN & Consignments', href: '/inbound', match: ['/inbound/grn', '/inbound/grn-queue', '/inbound/consignments', '/inbound/ledger']},
      {label: 'Inbound QC', href: '/receiving/quality', match: ['/receiving/inspection']},
      {label: 'Vendor Debit Notes & Scorecard', href: '/receiving/debit-note', match: ['/receiving/scorecard']},
      {label: 'QR Generation & Printing', href: '/qr-label', match: ['/qr-label/generate', '/qr-label/print', '/qr-label/complete', '/qr-label/queue', '/qr-label/hierarchy', '/qr-label/labels', '/qr-label/printed', '/qr-label/gs1', '/qr-label/relabel']},
      {label: 'Put-away & Storage', href: '/put-away', match: ['/storage']},
    ],
  },
  {
    label: 'Inventory Management',
    href: '/in-stock',
    icon: 'plant',
    match: ['/in-stock'],
    children: [
      {label: 'Stock Overview', href: '/in-stock', match: ['/in-stock/overview', '/in-stock/products', '/in-stock/product/', '/in-stock/reserved', '/in-stock/reservations', '/in-stock/ownership', '/in-stock/stock-status', '/in-stock/exceptions']},
      {label: 'All Stock', href: '/in-stock/all'},
      {label: 'Physical Stock', href: '/in-stock/physical', match: ['/in-stock/physical']},
      {label: 'Accounting Stock', href: '/in-stock/accounting', match: ['/in-stock/accounting']},
      {label: 'Batch & Location', href: '/in-stock/batch', match: ['/in-stock/batch']},
      {label: 'Stock Movement', href: '/in-stock/movements'},
      {label: 'Reconciliation', href: '/in-stock/reconciliation', match: ['/in-stock/reconciliation', '/in-stock/adjustment']},
      {label: 'Storage Locations', href: '/in-stock/locations', match: ['/in-stock/locations', '/in-stock/transfer']},
      {label: 'Cycle Count', href: '/in-stock/cycle-count', match: ['/in-stock/cycle-count']},
    ],
  },
  {
    label: 'Stock Refill & Procurement',
    href: '/in-stock/restock',
    icon: 'boxesFill',
    match: ['/in-stock/restock', '/in-stock/low-stock'],
    children: [
      {label: 'Low Stock Alerts', href: '/in-stock/low-stock'},
      {label: 'Monthly Restock List', href: '/in-stock/restock/monthly'},
      {label: 'Create Refill Request', href: '/in-stock/restock/request'},
      {label: 'Stock Planning Dashboard', href: '/in-stock/restock/planning'},
      {label: 'Reorder Rules', href: '/in-stock/restock/rules'},
      {label: 'My Refill Requests', href: '/in-stock/restock/requests'},
      {label: 'Procurement Status / PO Tracking', href: '/in-stock/restock/po'},
      {label: 'Expected PO Deliveries', href: '/in-stock/restock/expected'},
    ],
  },
  {
    label: 'Order Fulfilment',
    href: '/orders',
    icon: 'cartFill',
    match: ['/orders', '/dashboard/orders'],
    children: [
      {label: 'Fulfilment Dashboard', href: '/dashboard/orders'},
      {label: 'New Orders', href: '/orders'},
      {label: 'Warehouse Allocation', href: '/orders/FX-ORD-48291/allocate'},
      {label: 'Order Processing', href: '/orders/processing'},
      {label: 'Order Exceptions', href: '/orders/exceptions'},
      {label: 'Routing Rules', href: '/orders/routing'},
      {label: 'Available-to-Promise', href: '/orders/atp'},
      {label: 'Split & Backorder', href: '/orders/split'},
      {label: 'Order Hold & Edit', href: '/orders/hold'},
      {label: 'Scheduled Orders', href: '/orders/scheduled'},
      {label: 'Payment & Credit', href: '/orders/payments'},
      {label: 'Bulk & Direct-to-Farm', href: '/orders/bulk'},
    ],
  },
  {
    label: 'Picking & Packing',
    href: '/pick-pack',
    icon: 'team',
    match: ['/pick-pack', '/orders/fefo', '/orders/FX-ORD-48291/task'],
    children: [
      {label: 'Pick waves', href: '/pick-pack'},
      {label: 'FEFO Stock Allocation', href: '/orders/fefo'},
      {label: 'Assign Task', href: '/orders/FX-ORD-48291/task'},
    ],
  },
  {
    label: 'Dispatch & Delivery',
    href: '/dispatch',
    icon: 'truckFill',
    match: ['/dispatch', '/orders/dispatched', '/orders/delivered', '/orders/fulfilled'],
    children: [
      {label: 'Packing & Dispatch', href: '/dispatch'},
      {label: 'Dispatched Orders', href: '/orders/dispatched/ORD-25011847'},
      {label: 'Delivered Orders', href: '/orders/delivered'},
      {label: 'Fulfilled Orders', href: '/orders/fulfilled'},
    ],
  },
  {
    label: 'Warehouse Transfers',
    href: '/transfer',
    icon: 'gridFill',
    children: [
      {label: 'Transfers & counts', href: '/transfer'},
      {label: 'Movements', href: '/in-stock/movements'},
    ],
  },
  {
    label: 'Quality & Compliance',
    href: '/quarantine',
    icon: 'qr',
    match: ['/quarantine', '/orders/compliance'],
    children: [
      {label: 'Quarantine & Expiry', href: '/quarantine'},
      {label: 'Compliance Check', href: '/orders/compliance'},
    ],
  },
  {
    label: 'Returns & Reverse Logistics',
    href: '/returns',
    icon: 'history',
    children: [
      {label: 'Returns queue', href: '/returns'},
      {label: 'Return to vendor (RTV)', href: '/dashboard/ownership'},
    ],
  },
  {
    label: 'Vendor & Settlement',
    href: '/vendors',
    icon: 'team',
    match: ['/vendors'],
    children: [
      {label: 'Vendor settlements', href: '/vendors'},
      {label: 'Stock ownership', href: '/in-stock/ownership'},
    ],
  },
  {
    label: 'Planning & Reports',
    href: '/reports',
    icon: 'chart',
    children: [
      {label: 'Reports', href: '/reports'},
      {label: 'SLA & Performance', href: '/dashboard/sla'},
    ],
  },
  {
    label: 'Team & Tasks',
    href: '/team',
    icon: 'team',
    children: [
      {label: 'Shift roster', href: '/team'},
      {label: 'My Team Dashboard', href: '/dashboard/team'},
      {label: 'Role-based Home', href: '/dashboard/role'},
    ],
  },
];

/** Shown under a divider (Figma: Warehouse Setup). */
export const SIDEBAR_SECONDARY: readonly NavItem[] = [
  {
    label: 'Warehouse Setup',
    href: '/settings',
    icon: 'settings',
    match: ['/settings', '/help'],
    children: [
      {label: 'Settings', href: '/settings'},
      {label: 'Help & Support', href: '/help'},
    ],
  },
];

export const DASH_TABS = [
  {label: 'Overview', href: '/dashboard', match: [] as string[]},
  {label: 'Real-time Stock', href: '/dashboard/stock', match: [] as string[]},
  {label: 'Order Status', href: '/dashboard/order-status', match: [] as string[]},
  {label: 'Ownership (SOR / Purchase)', href: '/dashboard/ownership', match: [] as string[]},
  {label: 'SLA & Performance', href: '/dashboard/sla', match: [] as string[]},
  {label: 'Alerts & My Tasks', href: '/alerts', match: ['/alerts/'] as string[]},
] as const;

/** Top navigation of the "Warehouse Dashboard" variants (Figma screens with a pill nav). */
export const TOP_NAV = [
  {label: 'Dashboard', href: '/dashboard/smart', icon: 'home'},
  {label: 'Inventory', href: '/in-stock', icon: 'cube'},
  {label: 'Orders', href: '/alerts/orders', icon: 'cart'},
  {label: 'Inbound', href: '/inbound/dashboard', icon: 'download'},
  {label: 'Outbound', href: '/dispatch', icon: 'upload'},
  {label: 'Reports', href: '/reports', icon: 'chart'},
] as const;

/** In-stock Management tab bar (W4.0x screens). */
export const STOCK_TABS = [
  {label: 'Overview', href: '/in-stock/overview'},
  {label: 'All Stock', href: '/in-stock/all', match: ['/in-stock/batch', '/in-stock/product/']},
  {label: 'Reserved', href: '/in-stock/reservations'},
  {label: 'Low Stock', href: '/in-stock/low-stock'},
  {label: 'Monthly Restock', href: '/in-stock/restock', match: ['/in-stock/restock/']},
  {label: 'Movements', href: '/in-stock/movements'},
  {label: 'Ownership', href: '/in-stock/ownership'},
  {label: 'Stock Status', href: '/in-stock/stock-status'},
] as const;
