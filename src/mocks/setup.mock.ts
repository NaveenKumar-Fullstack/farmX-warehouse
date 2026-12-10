/** Warehouses Setup (Figma 244 – 246): warehouse list, storage dashboard, add-warehouse wizard options. */

export type WarehouseStatus = 'Active' | 'Pending';
export type SetupWarehouse = {name: string; type: string; pins: string[]; capacity: string; status: WarehouseStatus};

export const MOCK_SETUP_WAREHOUSES: SetupWarehouse[] = [
  {name: 'Mother WH – Eluru', type: 'Mother Warehouse', pins: ['534001', '534002'], capacity: '1,200 pallets', status: 'Active'},
  {name: 'Tanuku C&F', type: 'C&F', pins: ['534211', '534218'], capacity: '640 pallets', status: 'Active'},
  {name: 'Nuzvid C&F', type: 'C&F', pins: ['521201', '521202'], capacity: '400 pallets', status: 'Active'},
];

export const MOCK_STORAGE_KPIS = [
  {key: 'warehouses', label: 'Warehouses', value: 1248},
  {key: 'docks', label: 'Docks', value: 6},
  {key: 'equipment', label: 'Equipment', value: 24},
  {key: 'users', label: 'Active Users', value: 36},
  {key: 'roles', label: 'Roles', value: 8},
] as const;

export const MOCK_UTILIZATION = {percent: 76, used: 9128, total: 12000, unit: 'Pallets'};

export const MOCK_CONFIG_STATUS = [
  {key: 'master', label: 'Warehouse Master', done: true},
  {key: 'bins', label: 'Location & Bin Setup', done: true},
  {key: 'docks', label: 'Dock & Gate Setup', done: true},
  {key: 'equipment', label: 'Equipment Mapping', done: true},
  {key: 'users', label: 'User & Roles', done: true},
] as const;

export type PinCoverage = {pin: string; area: string; district: string; warehouse: string; radius: number; days: number; status: 'Serviceable' | 'Limited' | 'Paused'};
export const MOCK_PIN_COVERAGE: PinCoverage[] = [
  {pin: '534001', area: 'Eluru Town', district: 'Eluru', warehouse: 'Mother WH – Eluru', radius: 15, days: 1, status: 'Serviceable'},
  {pin: '534002', area: 'Eluru Rural', district: 'Eluru', warehouse: 'Mother WH – Eluru', radius: 25, days: 1, status: 'Serviceable'},
  {pin: '534211', area: 'Tanuku', district: 'West Godavari', warehouse: 'Tanuku C&F', radius: 20, days: 2, status: 'Serviceable'},
  {pin: '534218', area: 'Attili', district: 'West Godavari', warehouse: 'Tanuku C&F', radius: 30, days: 2, status: 'Limited'},
  {pin: '521201', area: 'Nuzvid', district: 'Eluru', warehouse: 'Nuzvid C&F', radius: 20, days: 2, status: 'Serviceable'},
  {pin: '521202', area: 'Agiripalli', district: 'Eluru', warehouse: 'Nuzvid C&F', radius: 35, days: 3, status: 'Paused'},
];

export type SetupDocument = {name: string; warehouse: string; number: string; expiry: string; status: 'Verified' | 'Pending' | 'Expiring'};
export const MOCK_SETUP_DOCUMENTS: SetupDocument[] = [
  {name: 'GST Certificate', warehouse: 'Mother WH – Eluru', number: '37AABCF1234K1Z5', expiry: '—', status: 'Verified'},
  {name: 'Lease Agreement', warehouse: 'Mother WH – Eluru', number: 'AGR-2024-118', expiry: '31 Mar 2027', status: 'Verified'},
  {name: 'Fire NOC', warehouse: 'Tanuku C&F', number: 'FN-AP-55120', expiry: '15 Jan 2027', status: 'Expiring'},
  {name: 'Address Proof', warehouse: 'Nuzvid C&F', number: 'EB-7781902', expiry: '—', status: 'Pending'},
];

export type SetupDevice = {id: string; type: string; model: string; warehouse: string; lastSeen: string; status: 'Online' | 'Offline'};
export const MOCK_SETUP_DEVICES: SetupDevice[] = [
  {id: 'PRN-01', type: 'Label printer', model: 'Zebra ZD421', warehouse: 'Mother WH – Eluru', lastSeen: '2 min ago', status: 'Online'},
  {id: 'HHT-04', type: 'Handheld scanner', model: 'Honeywell CT40', warehouse: 'Mother WH – Eluru', lastSeen: '5 min ago', status: 'Online'},
  {id: 'WB-02', type: 'Weighbridge', model: 'Essae 60T', warehouse: 'Tanuku C&F', lastSeen: '1 h ago', status: 'Offline'},
  {id: 'HHT-09', type: 'Handheld scanner', model: 'Zebra TC26', warehouse: 'Nuzvid C&F', lastSeen: '12 min ago', status: 'Online'},
];

export const WAREHOUSE_TYPES = ['Mother Warehouse', 'C&F', 'Cold Storage', 'Dark Store', 'Transit Hub'];
export const WAREHOUSE_MANAGERS = ['Aisha', 'Ravi Kumar', 'Lakshmi Prasad', 'Suresh Reddy', 'Meena Rao'];
export const CAPACITY_UNITS = ['Pallets', 'Sq. ft', 'MT', 'Cu. m'];
export const TEAM_ROLES = ['Warehouse Manager', 'Supervisor', 'Inventory Controller', 'Picker', 'Packer', 'Gate Operator', 'QC Inspector'];
export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
];
