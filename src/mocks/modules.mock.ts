/**
 * Module pages for the sidebar entries that had no screen yet
 * (Returns & Reverse Logistics, Vendor & Settlement, Team & Tasks).
 * Same shape as MOCK_MODULES, rendered by app/(panel)/[module].
 */
import {MOCK_MODULES} from '@/constants/mockData';
import type {Kpi, ModulePage} from '@/types';

const k = (id: string, label: string, value: string, tone: Kpi['tone'], icon: string): Kpi => ({id, label, value, tone, icon});

export const MOCK_NEW_MODULES: ModulePage[] = [
  {
    slug: 'returns', title: 'Returns & Reverse Logistics', subtitle: 'Customer returns, RTV gate passes and reverse pickups.', icon: 'history', primaryAction: 'Log return',
    kpis: [k('o', 'Open returns', '42', 'orange', 'history'), k('r', 'RTV due', '1,240 u', 'red', 'warning'), k('p', 'Pickups today', '6', 'blue', 'truck'), k('c', 'Credited (7d)', '₹ 2,18,400', 'green', 'check')],
    columns: [{key: 'id', label: 'Return'}, {key: 'source', label: 'From'}, {key: 'item', label: 'Item'}, {key: 'qty', label: 'Qty', align: 'right'}, {key: 'reason', label: 'Reason'}, {key: 'status', label: 'Status', badge: true}],
    rows: [
      {id: 'RET-2611', source: 'Sri Sai Farms', item: 'Layer Feed 50 kg', qty: '8 bags', reason: 'Torn sacks', status: 'Pending'},
      {id: 'RET-2612', source: 'ABC Agro', item: 'Mineral pre-mix', qty: '12 tubs', reason: 'Wrong SKU', status: 'In Transit'},
      {id: 'RTV-0091', source: 'VetCare Pharma', item: 'Poultry Vaccine', qty: '1,240 vials', reason: 'SOR > 90 days', status: 'Ready'},
      {id: 'RET-2608', source: 'Green FarmX', item: 'NPK 19:19:19', qty: '20 bags', reason: 'Damaged in transit', status: 'Completed'},
    ],
  },
  {
    slug: 'vendors', title: 'Vendor & Settlement', subtitle: 'SOR liability, settlement runs and vendor debit notes.', icon: 'team', primaryAction: 'New settlement',
    kpis: [k('v', 'Registered vendors', '14', 'blue', 'team'), k('l', 'SOR liability', '₹ 40,25,000', 'purple', 'receipt'), k('d', 'Due this week', '₹ 7,25,000', 'amber', 'calendar'), k('n', 'Debit notes', '3', 'red', 'warning')],
    columns: [{key: 'vendor', label: 'Vendor'}, {key: 'type', label: 'Type'}, {key: 'value', label: 'Stock value', align: 'right'}, {key: 'cycle', label: 'Cycle'}, {key: 'next', label: 'Next run'}, {key: 'status', label: 'Status', badge: true}],
    rows: [
      {vendor: 'ABC Animal Health', type: 'SOR', value: '₹ 18,40,000', cycle: 'Monthly', next: '01 Dec', status: 'Scheduled'},
      {vendor: 'VetCare Pharma', type: 'JIT', value: '₹ 7,25,000', cycle: 'Weekly', next: '28 Nov', status: 'Due'},
      {vendor: 'Agro Feeds Ltd.', type: 'SOR', value: '₹ 14,60,000', cycle: 'Monthly', next: '01 Dec', status: 'Scheduled'},
      {vendor: 'BioMed Agritech', type: 'Owned', value: '₹ 3,10,000', cycle: 'On receipt', next: '—', status: 'Settled'},
    ],
  },
  {
    slug: 'team', title: 'Team & Tasks', subtitle: 'Shift roster, task assignment and picker performance.', icon: 'team', primaryAction: 'Assign task',
    kpis: [k('o', 'On shift', '28', 'green', 'team'), k('t', 'Open tasks', '348', 'orange', 'clipboard'), k('a', 'Pick accuracy', '99.3%', 'green', 'check'), k('l', 'Late tasks', '4', 'red', 'warning')],
    columns: [{key: 'name', label: 'Member'}, {key: 'role', label: 'Role'}, {key: 'shift', label: 'Shift'}, {key: 'zone', label: 'Zone'}, {key: 'tasks', label: 'Tasks', align: 'right'}, {key: 'status', label: 'Status', badge: true}],
    rows: [
      {name: 'Ramesh', role: 'Picker', shift: '#1 07:00 – 15:30', zone: 'A & B', tasks: '16 / 24', status: 'Active'},
      {name: 'Suresh', role: 'Picker', shift: '#1 07:00 – 15:30', zone: 'Cold C', tasks: '9 / 20', status: 'Active'},
      {name: 'Lakshmi', role: 'Packer', shift: '#1 07:00 – 15:30', zone: 'D', tasks: '22 / 22', status: 'Completed'},
      {name: 'Imran', role: 'Forklift operator', shift: '#2 15:30 – 00:00', zone: 'Dock', tasks: '0 / 14', status: 'Off Shift'},
    ],
  },
];

/** Every generic module page (existing + new). */
export const ALL_MODULES: ModulePage[] = [...MOCK_MODULES, ...MOCK_NEW_MODULES];
