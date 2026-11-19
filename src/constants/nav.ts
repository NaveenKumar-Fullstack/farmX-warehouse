/** Sidebar (Figma order) and dashboard tabs. `icon` names map to components/ui/Icon. */
export const SIDEBAR = [
  {label: 'Dashboard', href: '/dashboard', icon: 'dashboard', match: ['/dashboard', '/alerts', '/search', '/orders']},
  {
    label: 'Gate & Weighbridge',
    href: '/gate',
    icon: 'truck',
    children: [
      {label: 'Gate entries', href: '/gate'},
      {label: 'Weighment', href: '/gate/weighment'},
    ],
  },
  {label: 'Receiving', href: '/receiving', icon: 'download'},
  {label: 'QR Label', href: '/qr-label', icon: 'qr'},
  {
    label: 'In Stock',
    href: '/in-stock',
    icon: 'boxes',
    children: [
      {label: 'Overview', href: '/in-stock'},
      {label: 'Stock ledger', href: '/in-stock/overview', match: ['/in-stock/all', '/in-stock/reservations', '/in-stock/low-stock', '/in-stock/restock', '/in-stock/movements', '/in-stock/ownership', '/in-stock/stock-status', '/in-stock/batch', '/in-stock/product']},
      {label: 'Product list', href: '/in-stock/products', match: ['/in-stock/reserved']},
      {label: 'Exceptions', href: '/in-stock/exceptions'},
    ],
  },
  {label: 'Pick & Pack', href: '/pick-pack', icon: 'hand'},
  {label: 'Storage Grid', href: '/storage', icon: 'grid'},
  {label: 'Packing & Dispatch', href: '/dispatch', icon: 'package'},
  {label: 'Transfer & Count', href: '/transfer', icon: 'swap'},
  {label: 'Quarantine & Expiry', href: '/quarantine', icon: 'history'},
] as const;

export const SIDEBAR_SECONDARY = [
  {label: 'Reports', href: '/reports', icon: 'chart'},
  {label: 'Settings', href: '/settings', icon: 'settings'},
  {label: 'Help & Support', href: '/help', icon: 'help'},
] as const;

export const DASH_TABS = [
  {label: 'Overview', href: '/dashboard', icon: 'dashboard'},
  {label: 'Real-time Stock', href: '/dashboard/stock', icon: 'chart'},
  {label: 'Order Fulfilment', href: '/dashboard/orders', icon: 'cube'},
  {label: 'Role-based Home', href: '/dashboard/role', icon: 'forklift'},
  {label: 'Stock Ownership', href: '/dashboard/ownership', icon: 'packageCheck'},
  {label: 'SLA & Performance', href: '/dashboard/sla', icon: 'target'},
  {label: 'Alerts', href: '/alerts', icon: 'warning'},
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
