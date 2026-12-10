/** Figma "Warehouse Setup" guided flow (14 / 1 – 12) — master data, devices, permissions, audit, notifications, integrations. */

export interface MasterRow {
  code: string;
  name: string;
  category: string;
  status: 'Active' | 'Inactive';
  vendor?: string;
  uom?: string;
}
export const MOCK_MASTER: MasterRow[] = [
  {code: 'FX-VET-121', name: 'ND LaSota Vaccine', category: 'Vaccines', status: 'Active', vendor: 'Godavari Biologicals', uom: 'Vials'},
  {code: 'FX-FD-050', name: 'Layer Feed 50 kg', category: 'Feed', status: 'Active', vendor: 'AgroMax Seeds', uom: 'Bags'},
  {code: 'FX-FZ-019', name: 'NPK Fertilizer 19:19:19', category: 'Fertilizers', status: 'Active', vendor: 'GreenField Fertilizers', uom: 'Bags'},
  {code: 'FX-BIO-088', name: 'Broiler Mineral Premix', category: 'Supplements', status: 'Active', vendor: 'Nature One', uom: 'Drums'},
];

export type DeviceStatus = 'Ready' | 'Available' | 'Disconnected';
export interface Device {
  id: string;
  type: string;
  location: string;
  status: DeviceStatus;
}
export const MOCK_DEVICES: Device[] = [
  {id: 'QR-PRN-01', type: 'Thermal printer', location: 'Receiving bay', status: 'Ready'},
  {id: 'SCN-COLD-02', type: 'Barcode scanner', location: 'Cold room', status: 'Available'},
  {id: 'TEMP-FX-41', type: 'Bluetooth logger', location: 'Cold box', status: 'Disconnected'},
];

export type Access = 'Allowed' | 'Read only' | 'Not allowed' | 'Vendor role';
export const MOCK_ACCESS: {action: string; manager: Access; picker: Access; admin: Access}[] = [
  {action: 'View stock', manager: 'Allowed', picker: 'Read only', admin: 'Allowed'},
  {action: 'Create vendor ASN', manager: 'Not allowed', picker: 'Not allowed', admin: 'Vendor role'},
  {action: 'Stock adjustment', manager: 'Not allowed', picker: 'Not allowed', admin: 'Allowed'},
  {action: 'PO procurement approval', manager: 'Read only', picker: 'Not allowed', admin: 'Allowed'},
];

export const MOCK_SETUP_AUDIT = [
  {time: '10:42', actor: 'Aisha', event: 'GRN document review', ref: 'GRN-0091'},
  {time: '10:29', actor: 'Ramesh', event: 'Pallet scan', ref: 'PLT-0007'},
];

export const MOCK_NOTIFY = {
  language: 'English',
  languages: ['English', 'हिन्दी (Hindi)', 'తెలుగు (Telugu)'],
  items: ['Low stock notifications', 'GRN / receiving alerts', 'Critical cold temperature', 'Task assignment updates'],
};

export type IntegrationStatus = 'Connected' | 'Demo' | 'Pending' | 'Ready';
export interface Integration {
  name: string;
  purpose: string;
  status: IntegrationStatus;
}
export const MOCK_INTEGRATIONS: Integration[] = [
  {name: 'ERP API', purpose: 'Order sync', status: 'Connected'},
  {name: 'Payment Gateway', purpose: 'Prepaid verification', status: 'Demo'},
  {name: 'E-way Bill API', purpose: 'Document generation', status: 'Pending'},
  {name: 'Bluetooth IoT', purpose: 'Cold box logger', status: 'Demo'},
  {name: 'QR Printer', purpose: 'Label printing', status: 'Ready'},
];
