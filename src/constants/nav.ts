/**
 * Sidebar (Figma order: 14 modules) and dashboard tabs. `icon` names map to
 * components/ui/Icon. A module with `children` opens a dropdown; `match` lists
 * extra paths that keep the module highlighted.
 */
export type NavChild = {label: string; href: string; match?: readonly string[]};
export type NavItem = {label: string; href: string; icon: string; match?: readonly string[]; children?: readonly NavChild[]; group?: NavGroup};

/** Headings that split the modules, in the order goods move through the warehouse. */
export const NAV_GROUPS = ['Home', 'Stock in', 'Stock out', 'Control', 'Manage'] as const;
export type NavGroup = (typeof NAV_GROUPS)[number];

export const SIDEBAR: readonly NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: 'dashboard',
    group: 'Home',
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
    icon: 'download',
    group: 'Stock in',
    match: ['/inbound', '/gate', '/receiving', '/qr-label', '/put-away', '/storage'],
    children: [
      {label: 'Inbound Dashboard', href: '/inbound/dashboard'},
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
    icon: 'boxes',
    group: 'Stock in',
    match: ['/in-stock'],
    children: [
      {label: 'Inventory Dashboard', href: '/in-stock', match: ['/in-stock/overview', '/in-stock/products', '/in-stock/product/', '/in-stock/reserved', '/in-stock/reservations', '/in-stock/ownership', '/in-stock/stock-status', '/in-stock/exceptions']},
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
    icon: 'refresh',
    group: 'Stock in',
    match: ['/in-stock/restock', '/in-stock/low-stock'],
    children: [
      {label: 'Refill Dashboard', href: '/in-stock/restock'},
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
    href: '/fulfilment',
    icon: 'cart',
    group: 'Stock out',
    match: ['/fulfilment', '/orders', '/dashboard/orders'],
    children: [
      {label: 'Fulfilment Dashboard', href: '/fulfilment'},
      {label: 'New Orders', href: '/fulfilment/new'},
      {label: 'Warehouse Allocation', href: '/fulfilment/allocation'},
      {label: 'Stock & FEFO Allocation', href: '/fulfilment/fefo'},
      {label: 'Assign Tasks', href: '/fulfilment/tasks'},
      {label: 'Processing Orders', href: '/fulfilment/processing'},
      {label: 'Dispatched Orders', href: '/fulfilment/dispatched'},
      {label: 'Delivered / Fulfilled', href: '/fulfilment/delivered'},
      {label: 'Order Exceptions', href: '/fulfilment/exceptions'},
      {label: 'Split / Partial Orders', href: '/fulfilment/split'},
      {label: 'Order Holds', href: '/fulfilment/holds'},
      {label: 'Compliance & Payments', href: '/fulfilment/compliance'},
      {label: 'Scheduled / Bulk Orders', href: '/fulfilment/bulk'},
    ],
  },
  {
    label: 'Picking & Packing',
    href: '/pick-pack',
    icon: 'packageCheck',
    group: 'Stock out',
    match: ['/pick-pack', '/orders/fefo', '/orders/FX-ORD-48291/task'],
    children: [
      {label: 'Picking Dashboard', href: '/pick-pack'},
      {label: 'Picking Queue', href: '/pick-pack/queue', match: ['/pick-pack/location', '/pick-pack/scan', '/pick-pack/verify', '/pick-pack/weight', '/pick-pack/review']},
      {label: 'Packing List', href: '/pick-pack/packing', match: ['/pick-pack/station', '/pick-pack/qc', '/pick-pack/dispatch']},
      {label: 'Packing Exceptions', href: '/pick-pack/exceptions'},
    ],
  },
  {
    label: 'Dispatch & Delivery',
    href: '/dispatch',
    icon: 'truck',
    group: 'Stock out',
    match: ['/dispatch', '/orders/dispatched', '/orders/delivered', '/orders/fulfilled'],
    children: [
      {label: 'Dispatch Dashboard', href: '/dispatch'},
      {label: 'Ready for Dispatch', href: '/dispatch/ready'},
      {label: 'Assign Logistics Partner', href: '/dispatch/logistics', match: ['/dispatch/assign']},
      {label: 'Delivery Schedule', href: '/dispatch/schedule', match: ['/dispatch/route']},
      {label: 'Dispatch Checklist', href: '/dispatch/documents', match: ['/dispatch/invoice']},
      {label: 'Scan-out & Handover', href: '/dispatch/scan-out'},
      {label: 'Live Tracking & POD', href: '/dispatch/tracking', match: ['/dispatch/pod']},
      {label: 'Failed Delivery', href: '/dispatch/failed'},
      {label: 'Courier / Outward Gate', href: '/dispatch/gate-pass'},
    ],
  },
  {
    label: 'Warehouse Transfers',
    href: '/transfer',
    icon: 'swap',
    group: 'Stock out',
    match: ['/transfer'],
    children: [
      {label: 'Transfer Dashboard', href: '/transfer', match: ['/transfer/flow']},
      {label: 'Create Transfer', href: '/transfer/create'},
      {label: 'Transfer Approvals', href: '/transfer/approvals'},
      {label: 'Transfer Pick & Scan-out', href: '/transfer/pick'},
      {label: 'In-transit Transfers', href: '/transfer/in-transit'},
      {label: 'Destination Receiving', href: '/transfer/receiving'},
      {label: 'Completed Transfers', href: '/transfer/completed'},
      {label: 'Transfer Documents', href: '/transfer/documents'},
      {label: 'Replenishment Transfers', href: '/transfer/replenishment'},
      {label: 'Transfer Variances', href: '/transfer/variances'},
    ],
  },
  {
    label: 'Quality & Compliance',
    href: '/quality/dashboard',
    icon: 'badge',
    group: 'Control',
    match: ['/quality', '/quarantine', '/orders/compliance'],
    children: [
      {label: 'Quality Dashboard', href: '/quality/dashboard'},
      {label: 'Sampling & COA', href: '/quality'},
      {label: 'Cold Chain', href: '/quality/cold-chain'},
      {label: 'Quarantine & Expiry', href: '/quality/quarantine', match: ['/quarantine']},
      {label: 'Batch Recall', href: '/quality/recall'},
      {label: 'Exceptions & Investigation', href: '/quality/exceptions'},
      {label: 'Compliance Dashboard', href: '/quality/compliance', match: ['/orders/compliance']},
      {label: 'Invoices / E-way Bills', href: '/quality/invoices'},
      {label: 'Licences & Prescriptions', href: '/quality/licences'},
      {label: 'Registers & Audit Export', href: '/quality/registers'},
    ],
  },
  {
    label: 'Returns & Reverse Logistics',
    href: '/returns/dashboard',
    icon: 'history',
    group: 'Control',
    match: ['/returns'],
    children: [
      {label: 'Returns Dashboard', href: '/returns/dashboard'},
      {label: 'Return Requests', href: '/returns'},
      {label: 'RTO & Reverse Pickup', href: '/returns/pickup'},
      {label: 'Return Receiving', href: '/returns/receiving'},
      {label: 'Return QC', href: '/returns/qc'},
      {label: 'Return Disposition', href: '/returns/disposition'},
      {label: 'Refund / Credit Note Status', href: '/returns/refund'},
      {label: 'Return to Vendor', href: '/returns/vendor'},
    ],
  },
  {
    label: 'Vendor & Settlement',
    href: '/vendors',
    icon: 'receipt',
    group: 'Control',
    match: ['/vendors'],
    children: [
      {label: 'Vendor Dashboard', href: '/vendors'},
      {label: 'Vendor Stock', href: '/vendors/stock'},
      {label: 'Ownership Rules - View', href: '/vendors/ownership'},
      {label: 'Vendor Payables - View', href: '/vendors/payables'},
      {label: 'Settlement Status - View', href: '/vendors/settlement'},
      {label: 'Consignment Ageing', href: '/vendors/ageing'},
      {label: 'Deductions & Statements', href: '/vendors/deductions'},
      {label: 'Vendor Portal Overview', href: '/vendors/portal'},
    ],
  },
  {
    label: 'Planning & Reports',
    href: '/reports/dashboard',
    icon: 'chart',
    group: 'Manage',
    match: ['/reports'],
    children: [
      {label: 'Reports Dashboard', href: '/reports/dashboard'},
      {label: 'Inventory Planning', href: '/reports'},
      {label: 'Operational Reports', href: '/reports/operational'},
      {label: 'Inventory Reports', href: '/reports/inventory'},
      {label: 'Logistics Reports', href: '/reports/logistics'},
      {label: 'Vendor Reports', href: '/reports/vendor'},
      {label: 'Finance Reports - View', href: '/reports/finance'},
      {label: 'Custom / Scheduled Reports', href: '/reports/custom'},
    ],
  },
  {
    label: 'Team & Tasks',
    href: '/team',
    icon: 'team',
    group: 'Manage',
    match: ['/team', '/dashboard/team'],
    children: [
      {label: 'Team Dashboard', href: '/team'},
      {label: 'Warehouse Team', href: '/team/members'},
      {label: 'My Tasks / Staff Tasks', href: '/team/tasks'},
      {label: 'Task Priorities & SLA', href: '/team/priorities'},
      {label: 'Shifts & Attendance', href: '/team/shifts'},
      {label: 'Productivity', href: '/team/productivity'},
      {label: 'Incentives - If Enabled', href: '/team/incentives'},
      {label: 'Task Reassignment', href: '/team/reassign'},
      {label: 'Pending Approval Requests', href: '/team/approvals'},
    ],
  },
];

/** Shown under a divider (Figma: Warehouse Setup). */
export const SIDEBAR_SECONDARY: readonly NavItem[] = [
  {
    label: 'Warehouse Setup',
    href: '/setup/dashboard',
    icon: 'settings',
    group: 'Manage',
    match: ['/setup', '/settings', '/help'],
    children: [
      {label: 'Setup Dashboard', href: '/setup/dashboard'},
      {label: 'All Warehouses', href: '/setup', match: ['/setup/add']},
      {label: 'Storage / Dock Configuration', href: '/setup/storage'},
      {label: 'SKU & Vendor Master - View', href: '/setup/sku'},
      {label: 'Logistics / Bin Master', href: '/setup/logistics'},
      {label: 'Reason Codes / Numbering', href: '/setup/reasons'},
      {label: 'Labels / Printers / Devices', href: '/setup/labels'},
      {label: 'Users & Permissions - View', href: '/setup/users'},
      {label: 'Approval Rules - View', href: '/setup/approvals'},
      {label: 'Audit Log', href: '/setup/audit'},
      {label: 'Notifications & Language', href: '/setup/notifications'},
      {label: 'System / Offline Status', href: '/setup/system', match: ['/settings', '/help']},
      {label: 'Integration Status', href: '/setup/integrations'},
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

/**
 * D9 main menu frame: which permission keys (any of) and /me module flag show a module or a
 * submenu. A module with children is shown when at least one child is. The backend still checks
 * every call; this only hides what the user's role cannot open at the warehouse in scope.
 * Keys: warehouse-service guards.ts (WAREHOUSE_PERMISSIONS) + quality-service.
 */
export type NavAccess = {perm?: readonly string[]; module?: string};

const VIEW = ['warehouse.view'];
const GATE = ['gate.view', 'gate.operate', 'gate.security'];
const RECV = ['inventory.receive', 'receiving.inspect', 'receiving.grn'];
const INV = ['inventory.view'];
const FUL = ['fulfilment.view', 'fulfilment.manage'];
const DISPATCH = ['logistics.dispatch_assign', 'logistics.consignment_view', 'fulfilment.view'];

export const NAV_ACCESS: Record<string, NavAccess> = {
  // Dashboard
  '/dashboard': {perm: VIEW, module: 'dashboard'},
  '/dashboard/stock': {perm: INV},
  '/dashboard/order-status': {perm: FUL, module: 'orders'},
  '/alerts': {perm: VIEW},
  '/dashboard/team': {perm: ['warehouse.team_manage', 'warehouse.view'], module: 'team'},
  '/dashboard/ownership': {perm: INV},
  '/dashboard/sla': {perm: ['reports.view', 'fulfilment.view']},
  // Inbound
  '/inbound/dashboard': {perm: [...GATE, ...RECV]},
  '/inbound/expected': {perm: GATE},
  '/gate/asn': {perm: GATE},
  '/gate': {perm: GATE},
  '/gate/dock': {perm: GATE, module: 'docks'},
  '/receiving': {perm: RECV},
  '/receiving/variances': {perm: ['receiving.inspect', 'receiving.variance_approve']},
  '/inbound': {perm: ['receiving.grn', 'receiving.grn_approve', 'inventory.receive']},
  '/receiving/quality': {perm: ['receiving.inspect', 'quality.view']},
  '/receiving/debit-note': {perm: ['receiving.debit_note_manage', 'receiving.debit_note_approve', 'vendors.view']},
  '/qr-label': {perm: ['labels.manage', 'labels.reprint_approve']},
  '/put-away': {perm: ['putaway.assign', 'putaway.approve', 'floor.move'], module: 'putaway'},
  // Inventory
  '/in-stock': {perm: INV},
  '/in-stock/all': {perm: INV},
  '/in-stock/physical': {perm: INV},
  '/in-stock/accounting': {perm: ['inventory.view', 'accounting.verify', 'accounting.post']},
  '/in-stock/batch': {perm: INV},
  '/in-stock/movements': {perm: INV},
  '/in-stock/reconciliation': {perm: ['inventory.adjust', 'inventory.adjust_request', 'counts.manage', 'inventory.adjust_major']},
  '/in-stock/locations': {perm: INV, module: 'storage'},
  '/in-stock/cycle-count': {perm: ['counts.manage', 'counts.count']},
  // Refill
  '/in-stock/restock': {perm: ['inventory.restock_request', 'inventory.restock_approve', 'inventory.view']},
  '/in-stock/low-stock': {perm: INV},
  '/in-stock/restock/monthly': {perm: ['inventory.restock_request', 'inventory.view']},
  '/in-stock/restock/request': {perm: ['inventory.restock_request']},
  '/in-stock/restock/planning': {perm: ['inventory.view'], module: 'stockStats'},
  '/in-stock/restock/rules': {perm: ['inventory.configure', 'inventory.view']},
  '/in-stock/restock/requests': {perm: ['inventory.restock_request', 'inventory.restock_approve']},
  '/in-stock/restock/po': {perm: ['inventory.restock_request', 'inventory.restock_approve', 'inventory.view']},
  '/in-stock/restock/expected': {perm: [...GATE, 'inventory.view']},
  // Fulfilment
  '/fulfilment': {perm: FUL, module: 'orders'},
  '/fulfilment/new': {perm: FUL},
  '/fulfilment/allocation': {perm: ['fulfilment.manage', 'fulfilment.reallocate']},
  '/fulfilment/fefo': {perm: ['fulfilment.manage', 'fulfilment.fefo_override']},
  '/fulfilment/tasks': {perm: ['fulfilment.manage', 'fulfilment.supervise']},
  '/fulfilment/processing': {perm: FUL},
  '/fulfilment/dispatched': {perm: FUL},
  '/fulfilment/delivered': {perm: FUL},
  '/fulfilment/exceptions': {perm: [...FUL, 'inventory.exception_raise']},
  '/fulfilment/split': {perm: FUL},
  '/fulfilment/holds': {perm: [...FUL, 'compliance.review']},
  '/fulfilment/compliance': {perm: ['compliance.review', 'fulfilment.view']},
  '/fulfilment/bulk': {perm: FUL},
  // Picking & packing
  '/pick-pack': {perm: ['inventory.pick', ...FUL]},
  '/pick-pack/queue': {perm: ['inventory.pick', 'fulfilment.manage']},
  '/pick-pack/packing': {perm: ['inventory.pick', 'fulfilment.manage']},
  '/pick-pack/exceptions': {perm: ['inventory.pick', 'inventory.exception_raise', 'fulfilment.manage']},
  // Dispatch
  '/dispatch': {perm: DISPATCH},
  '/dispatch/ready': {perm: DISPATCH},
  '/dispatch/logistics': {perm: ['logistics.dispatch_assign']},
  '/dispatch/schedule': {perm: DISPATCH},
  '/dispatch/documents': {perm: [...DISPATCH, 'compliance.review']},
  '/dispatch/scan-out': {perm: ['logistics.dispatch_assign', 'fulfilment.manage']},
  '/dispatch/tracking': {perm: ['logistics.consignment_view', 'logistics.delivery_confirm']},
  '/dispatch/failed': {perm: ['logistics.delivery_exception_manage', 'logistics.consignment_view']},
  '/dispatch/gate-pass': {perm: [...GATE, 'logistics.dispatch_assign']},
  // Transfers
  '/transfer': {perm: ['inventory.transfer', 'inventory.view']},
  '/transfer/create': {perm: ['inventory.transfer']},
  '/transfer/approvals': {perm: ['inventory.transfer', 'inventory.restock_approve']},
  '/transfer/pick': {perm: ['inventory.transfer', 'inventory.pick']},
  '/transfer/in-transit': {perm: ['inventory.transfer', 'inventory.view']},
  '/transfer/receiving': {perm: ['inventory.receive', 'inventory.transfer']},
  '/transfer/completed': {perm: ['inventory.transfer', 'inventory.view']},
  '/transfer/documents': {perm: ['inventory.transfer', 'inventory.view']},
  '/transfer/replenishment': {perm: ['inventory.transfer', 'inventory.restock_request']},
  '/transfer/variances': {perm: ['inventory.transfer', 'inventory.adjust']},
  // Quality
  '/quality/dashboard': {perm: ['quality.view']},
  '/quality': {perm: ['quality.view']},
  '/quality/cold-chain': {perm: ['cold_chain.view', 'cold_chain.manage']},
  '/quality/quarantine': {perm: ['quality.view', 'quality.hold_create', 'inventory.quarantine_release']},
  '/quality/recall': {perm: ['quality.view']},
  '/quality/exceptions': {perm: ['inventory.exception_raise', 'inventory.exception_approve', 'quality.view']},
  '/quality/compliance': {perm: ['compliance.review']},
  '/quality/invoices': {perm: ['compliance.review', 'fulfilment.view']},
  '/quality/licences': {perm: ['compliance.review']},
  '/quality/registers': {perm: ['compliance.review', 'quality.view', 'reports.view']},
  // Returns
  '/returns/dashboard': {perm: ['returns.view', 'returns.manage']},
  '/returns': {perm: ['returns.view', 'returns.manage']},
  '/returns/pickup': {perm: ['returns.view', 'returns.manage']},
  '/returns/receiving': {perm: ['inventory.receive', 'returns.manage']},
  '/returns/qc': {perm: ['returns.manage', 'quality.view']},
  '/returns/disposition': {perm: ['returns.manage']},
  '/returns/refund': {perm: ['returns.view']},
  '/returns/vendor': {perm: ['returns.manage', 'vendors.view']},
  // Vendor & settlement
  '/vendors': {perm: ['vendors.view', 'inventory.view']},
  '/vendors/stock': {perm: ['vendors.view', 'inventory.view']},
  '/vendors/ownership': {perm: ['vendors.view']},
  '/vendors/payables': {perm: ['vendors.view', 'settlements.approve']},
  '/vendors/settlement': {perm: ['vendors.view', 'settlements.approve']},
  '/vendors/ageing': {perm: ['vendors.view', 'inventory.view']},
  '/vendors/deductions': {perm: ['vendors.view']},
  '/vendors/portal': {perm: ['vendors.view']},
  // Reports
  '/reports': {perm: ['reports.view', 'inventory.view']},
  '/reports/dashboard': {perm: ['reports.view']},
  '/reports/operational': {perm: ['reports.view']},
  '/reports/inventory': {perm: ['reports.view', 'inventory.view']},
  '/reports/logistics': {perm: ['reports.view', 'logistics.consignment_view']},
  '/reports/vendor': {perm: ['reports.view', 'vendors.view']},
  '/reports/finance': {perm: ['reports.view', 'accounting.verify', 'accounting.post']},
  '/reports/custom': {perm: ['reports.view']},
  // Team
  '/team': {perm: ['warehouse.team_manage', 'warehouse.view'], module: 'team'},
  '/team/members': {perm: ['warehouse.team_manage', 'warehouse.view']},
  '/team/tasks': {perm: VIEW},
  '/team/priorities': {perm: ['warehouse.team_manage']},
  '/team/shifts': {perm: ['warehouse.team_manage', 'warehouse.view'], module: 'calendar'},
  '/team/productivity': {perm: ['warehouse.team_manage', 'reports.view']},
  '/team/incentives': {perm: ['warehouse.team_manage']},
  '/team/reassign': {perm: ['warehouse.team_manage', 'fulfilment.supervise']},
  '/team/approvals': {perm: VIEW},
  // Setup
  '/setup/dashboard': {perm: VIEW},
  '/setup/storage': {perm: ['warehouse.view', 'warehouse.configure']},
  '/setup': {perm: VIEW, module: 'multiWarehouse'},
  '/setup/sku': {perm: ['catalogue.view', 'vendors.view', 'inventory.view']},
  '/setup/logistics': {perm: ['warehouse.configure', 'routing.manage', 'warehouse.view'], module: 'serviceAreas'},
  '/setup/reasons': {perm: VIEW},
  '/setup/labels': {perm: ['labels.manage', 'warehouse.configure']},
  '/setup/users': {perm: ['warehouse.team_manage', 'warehouse.view']},
  '/setup/approvals': {perm: VIEW},
  '/setup/audit': {perm: VIEW},
  '/setup/notifications': {perm: VIEW},
  '/setup/system': {perm: VIEW},
  '/setup/integrations': {perm: VIEW},
};

/** Menu with only what `allowed` lets through (parents kept when a child is visible). */
export function visibleNav(items: readonly NavItem[], allowed: (a: NavAccess | undefined) => boolean): NavItem[] {
  return items.flatMap(it => {
    if (!it.children) return allowed(NAV_ACCESS[it.href]) ? [it] : [];
    const children = it.children.filter(c => allowed(NAV_ACCESS[c.href]));
    if (!children.length) return [];
    // The module row itself links to its first visible page when its own page is hidden.
    const href = allowed(NAV_ACCESS[it.href]) ? it.href : children[0].href;
    return [{...it, href, children}];
  });
}

/** The module and page the current path belongs to: the longest matching path wins. */
export function activeNav(items: readonly NavItem[], pathname: string): {module: string | null; page: string | null} {
  const depth = (path: string) => {
    const p = path.replace(/(.)\/$/, '$1');
    return pathname === p || pathname.startsWith(`${p}/`) ? p.length : -1;
  };
  let best: {module: string | null; page: string | null; n: number} = {module: null, page: null, n: -1};
  for (const it of items) {
    for (const c of it.children ?? []) {
      const n = Math.max(...[c.href, ...(c.match ?? [])].map(depth));
      if (n > best.n) best = {module: it.label, page: c.href, n};
    }
    const n = Math.max(...[it.href, ...(it.match ?? [])].map(depth));
    if (n > best.n) best = {module: it.label, page: null, n};
  }
  return {module: best.module, page: best.page};
}

/** Sidebar page search: every word must be in the page or module name; page-name hits come first. */
export function searchNav(items: readonly NavItem[], query: string): {label: string; href: string; module: string}[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const pages = items.flatMap(it => (it.children ?? [{label: it.label, href: it.href}]).map(c => ({label: c.label, href: c.href, module: it.label})));
  const inPage = (p: {label: string}) => words.every(w => p.label.toLowerCase().includes(w));
  const hits = pages.filter(p => words.every(w => `${p.label} ${p.module}`.toLowerCase().includes(w)));
  return [...hits.filter(inPage), ...hits.filter(p => !inPage(p))];
}
