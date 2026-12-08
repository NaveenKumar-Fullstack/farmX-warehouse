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
      {label: 'Command Center', href: '/dashboard', match: ['/dashboard/stock', '/dashboard/orders', '/dashboard/role', '/dashboard/ownership', '/dashboard/sla']},
      {label: 'Stock Reconciliation', href: '/dashboard/reconciliation'},
      {label: 'Shipment Dashboard', href: '/dashboard/shipments'},
      {label: 'Smart Warehouse', href: '/dashboard/smart'},
      {label: 'Alerts', href: '/alerts'},
      {label: 'Orders', href: '/alerts/orders'},
      {label: 'Search & Notifications', href: '/search'},
    ],
  },
  {
    label: 'Inbound Operations',
    href: '/inbound/dashboard',
    icon: 'truckFill',
    match: ['/inbound', '/gate', '/receiving', '/qr-label', '/put-away', '/storage'],
    children: [
      {label: 'Inbound dashboard', href: '/inbound/dashboard'},
      {label: 'Inbound & GRN', href: '/inbound'},
      {label: 'Vendor ASN', href: '/gate/asn'},
      {label: 'Gate entries', href: '/gate', match: ['/gate/shipments', '/gate/security']},
      {label: 'Gate entry flow', href: '/gate/entry', match: ['/gate/documents', '/gate/pass']},
      {label: 'Weighment', href: '/gate/weighment'},
      {label: 'Weighbridge integration', href: '/gate/weighbridge'},
      {label: 'Dock slots', href: '/gate/dock'},
      {label: 'Receiving', href: '/receiving', match: ['/receiving/verify', '/receiving/variances', '/receiving/quality', '/receiving/blind', '/receiving/debit-note', '/receiving/scorecard']},
      {label: 'QR Labels', href: '/qr-label', match: ['/qr-label/generate', '/qr-label/print', '/qr-label/complete']},
      {label: 'QR label module', href: '/qr-label/queue', match: ['/qr-label/hierarchy', '/qr-label/labels', '/qr-label/printed', '/qr-label/gs1', '/qr-label/relabel']},
      {label: 'Put-away', href: '/put-away'},
      {label: 'Storage grid', href: '/storage', match: ['/storage/bin', '/storage/capacity', '/storage/rules', '/storage/replenishment', '/storage/transfer']},
    ],
  },
  {
    label: 'Inventory Management',
    href: '/in-stock',
    icon: 'plant',
    match: ['/in-stock'],
    children: [
      {label: 'Overview', href: '/in-stock'},
      {label: 'Stock ledger', href: '/in-stock/overview', match: ['/in-stock/all', '/in-stock/reservations', '/in-stock/movements', '/in-stock/ownership', '/in-stock/stock-status', '/in-stock/batch', '/in-stock/product']},
      {label: 'Product list', href: '/in-stock/products', match: ['/in-stock/reserved']},
      {label: 'Stock exceptions', href: '/in-stock/exceptions'},
    ],
  },
  {label: 'Stock Refill & Procurement', href: '/in-stock/restock', icon: 'boxesFill', match: ['/in-stock/restock', '/in-stock/low-stock']},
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
  {label: 'Overview', href: '/dashboard', icon: 'dashboard'},
  {label: 'Real-time Stock', href: '/dashboard/stock', icon: 'chart'},
  {label: 'Order Fulfilment', href: '/dashboard/orders', icon: 'cube'},
  {label: 'Role-based Home', href: '/dashboard/role', icon: 'forklift'},
  {label: 'Stock by Brand & Categories', href: '/dashboard/ownership', icon: 'archive'},
  {label: 'SLA & Performance', href: '/dashboard/sla', icon: 'trend'},
  {label: 'Alerts', href: '/alerts', icon: 'warning'},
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
