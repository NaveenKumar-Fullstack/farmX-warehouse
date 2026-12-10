/** "My Account" pages (Figma My Profile / Edit Profile / Change Password). Passwords are never stored — only a last-changed timestamp. */

export type Profile = {
  name: string;
  designation: string;
  status: 'Active' | 'Inactive';
  employeeId: string;
  dob: string;
  gender: string;
  phone: string;
  email: string;
  department: string;
  reportingTo: string;
  joined: string;
  employmentType: string;
  primaryWarehouse: string;
  accessRole: string;
  location: string;
  currentAddress: string;
  permanentAddress: string;
  photo?: string;
};

export const MOCK_PROFILE: Profile = {
  name: 'Rahul Verma',
  designation: 'Warehouse Manager',
  status: 'Active',
  employeeId: 'FWX1027',
  dob: '1992-03-14',
  gender: 'Male',
  phone: '+91 98765 43210',
  email: 'rahul.verma@farmx.com',
  department: 'Supply Chain & Warehousing',
  reportingTo: 'Sandeep Khanna (Operations Head)',
  joined: '2023-02-01',
  employmentType: 'Full-time',
  primaryWarehouse: 'Central Warehouse – Bhopal',
  accessRole: 'Warehouse Manager',
  location: 'Bhopal, Madhya Pradesh',
  currentAddress: 'H-102, Arera Colony, Bhopal, MP – 462016, India',
  permanentAddress: 'Village Kolar, Dist. Sehore, MP – 466001, India',
};

export const PROFILE_OPTIONS = {
  designations: ['Warehouse Manager', 'Assistant Warehouse Manager', 'Inventory Controller', 'Dispatch Supervisor', 'Shift Supervisor'],
  warehouses: ['Central Warehouse – Bhopal', 'Mother WH – Eluru', 'North Zone Warehouse – Delhi', 'West Zone Warehouse – Pune'],
  departments: ['Supply Chain & Warehousing', 'Warehouse Operations', 'Inventory Control', 'Logistics & Dispatch'],
  reportingTo: ['Sandeep Khanna (Operations Head)', 'Zonal Operations Head', 'Priya Nair (Regional Manager)'],
  genders: ['Male', 'Female', 'Other', 'Prefer not to say'],
  employmentTypes: ['Full-time', 'Contract', 'Part-time'],
};

export type Session = {id: string; device: string; app: string; place: string; ip: string; last: string; kind: 'desktop' | 'mobile'; current?: boolean};
export type LoginEntry = {id: string; at: string; device: string; location: string; status: 'Success' | 'Failed'};
export type SecurityInfo = {
  /** ISO timestamp of the last password change — the password itself is never stored. */
  passwordChangedAt: string;
  twoFactor: boolean;
  method: string;
  sessions: Session[];
  history: LoginEntry[];
};
export const TWO_FA_METHODS = ['Authenticator App (TOTP)', 'SMS OTP (+91 98765 •••10)', 'Email OTP'];
export const MOCK_SECURITY: SecurityInfo = {
  passwordChangedAt: '2025-01-12T09:15:00+05:30',
  twoFactor: true,
  method: 'Authenticator App (TOTP)',
  sessions: [
    {id: 's1', device: 'Windows', app: 'Chrome', place: 'Noida, India', ip: '103.82.12.45', last: 'Today, 10:24 AM', kind: 'desktop', current: true},
    {id: 's2', device: 'Android', app: 'FarmX App', place: 'Gurugram, India', ip: '106.215.88.21', last: 'Today, 08:17 AM', kind: 'mobile'},
  ],
  history: [
    {id: 'h1', at: 'Today, 10:24 AM', device: 'Windows / Chrome', location: 'Noida, India', status: 'Success'},
    {id: 'h2', at: 'Today, 08:17 AM', device: 'Android / App', location: 'Gurugram, India', status: 'Success'},
    {id: 'h3', at: '13 Jan 2025, 06:42 PM', device: 'Windows / Edge', location: 'Noida, India', status: 'Success'},
    {id: 'h4', at: '12 Jan 2025, 09:15 AM', device: 'Windows / Chrome', location: 'Noida, India', status: 'Success'},
    {id: 'h5', at: '10 Jan 2025, 07:28 PM', device: 'Android / App', location: 'Delhi, India', status: 'Success'},
    {id: 'h6', at: '09 Jan 2025, 11:02 PM', device: 'Linux / Firefox', location: 'Unknown', status: 'Failed'},
    {id: 'h7', at: '08 Jan 2025, 09:41 AM', device: 'Windows / Chrome', location: 'Noida, India', status: 'Success'},
    {id: 'h8', at: '06 Jan 2025, 06:10 PM', device: 'Android / App', location: 'Gurugram, India', status: 'Success'},
  ],
};

export type NotifIcon = 'box' | 'transfer' | 'receive' | 'truck' | 'sliders' | 'megaphone';
export type NotifPref = {id: string; label: string; desc: string; icon: NotifIcon; on: boolean};
export type ChannelId = 'inApp' | 'email' | 'push' | 'sms';
export type NotifSettings = {prefs: NotifPref[]; channels: Record<ChannelId, boolean>; frequency: string};
export const MOCK_NOTIFICATIONS: NotifSettings = {
  prefs: [
    {id: 'stock', label: 'Stock Alerts', desc: 'Get notified for low stock, stock-out, and expiry alerts.', icon: 'box', on: true},
    {id: 'transfer', label: 'Transfer Updates', desc: 'Receive updates on transfer requests, approvals, and shipments.', icon: 'transfer', on: true},
    {id: 'receiving', label: 'Receiving Notifications', desc: 'Alerts for new GRNs, quantity variances, and put-away completion.', icon: 'receive', on: true},
    {id: 'dispatch', label: 'Dispatch Notifications', desc: 'Updates on pick, pack, and dispatch status.', icon: 'truck', on: false},
    {id: 'audit', label: 'Adjustment & Audit Alerts', desc: 'Notify for stock adjustments, cycle counts, and audit activities.', icon: 'sliders', on: true},
    {id: 'system', label: 'System & Account Updates', desc: 'Important announcements, feature updates, and policy changes.', icon: 'megaphone', on: false},
  ],
  channels: {inApp: true, email: true, push: true, sms: false},
  frequency: 'Real-time (Recommended)',
};
export const NOTIF_CHANNELS: {id: ChannelId; label: string; desc: string}[] = [
  {id: 'inApp', label: 'In-App Notifications', desc: 'Real-time alerts inside FarmX Warehouse.'},
  {id: 'email', label: 'Email Notifications', desc: 'Receive important updates on your email.'},
  {id: 'push', label: 'Push Notifications', desc: 'Get instant alerts on your mobile device.'},
  {id: 'sms', label: 'SMS Notifications', desc: 'Critical alerts via SMS (e.g., stock-out, transfer delay).'},
];
export const NOTIF_FREQUENCIES = ['Real-time (Recommended)', 'Hourly digest', 'Daily summary (8:00 PM)', 'Weekly summary (Monday)'];

export type Accent = 'orange' | 'blue' | 'green' | 'purple';
export type DisplayKey = 'lowStock' | 'quickActions' | 'expiry' | 'autoRefresh' | 'compact' | 'images';
export type Preferences = {warehouse: string; language: string; timezone: string; dateFormat: string; theme: 'Light' | 'Dark' | 'System'; accent: Accent; display: Record<DisplayKey, boolean>};
export const MOCK_PREFERENCES: Preferences = {
  warehouse: 'Main Warehouse (WH-001)',
  language: 'English',
  timezone: '(GMT+05:30) India Standard Time (IST)',
  dateFormat: 'DD MMM, YYYY (e.g., 24 Jan, 2025)',
  theme: 'Light',
  accent: 'orange',
  display: {lowStock: true, quickActions: true, expiry: true, autoRefresh: false, compact: false, images: true},
};
export const PREFERENCE_OPTIONS = {
  warehouse: ['Main Warehouse (WH-001)', 'Mother WH – Eluru (WH-002)', 'Central Warehouse – Bhopal (WH-003)', 'North Zone Warehouse – Delhi (WH-004)'],
  language: ['English', 'हिन्दी (Hindi)', 'తెలుగు (Telugu)', 'मराठी (Marathi)'],
  timezone: ['(GMT+05:30) India Standard Time (IST)', '(GMT+04:00) Gulf Standard Time (GST)', '(GMT+00:00) Coordinated Universal Time (UTC)'],
  dateFormat: ['DD MMM, YYYY (e.g., 24 Jan, 2025)', 'DD/MM/YYYY (e.g., 24/01/2025)', 'MM/DD/YYYY (e.g., 01/24/2025)', 'YYYY-MM-DD (e.g., 2025-01-24)'],
};
export const DISPLAY_PREFS: {key: DisplayKey; label: string}[] = [
  {key: 'lowStock', label: 'Show low stock alerts on dashboard'},
  {key: 'quickActions', label: 'Show quick actions (GRN, Issue, Transfer)'},
  {key: 'expiry', label: 'Show expiry alerts'},
  {key: 'autoRefresh', label: 'Enable auto-refresh for stock data'},
  {key: 'compact', label: 'Use compact table view'},
  {key: 'images', label: 'Show product images in lists'},
];

export type ActivityType = 'Login' | 'Security' | 'Profile' | 'Operation';
export type Activity = {id: string; at: string; type: ActivityType; action: string; device: string; ip: string; status: 'Success' | 'Failed'};
export const MOCK_ACTIVITY: Activity[] = [
  {id: 'a1', at: '2025-12-10T09:12:00+05:30', type: 'Login', action: 'Signed in', device: 'Chrome on Windows 11', ip: '103.21.58.14', status: 'Success'},
  {id: 'a2', at: '2025-12-09T18:40:00+05:30', type: 'Operation', action: 'Approved refill request RF-2026-018', device: 'Chrome on Windows 11', ip: '103.21.58.14', status: 'Success'},
  {id: 'a3', at: '2025-12-09T16:05:00+05:30', type: 'Operation', action: 'Generated invoice INV-25-01-0486', device: 'Chrome on Windows 11', ip: '103.21.58.14', status: 'Success'},
  {id: 'a4', at: '2025-12-09T08:58:00+05:30', type: 'Login', action: 'Signed in', device: 'FarmX WMS App · Android', ip: '49.36.112.7', status: 'Success'},
  {id: 'a5', at: '2025-12-08T22:14:00+05:30', type: 'Login', action: 'Sign-in attempt (wrong password)', device: 'Firefox on Linux', ip: '185.220.101.4', status: 'Failed'},
  {id: 'a6', at: '2025-12-07T11:30:00+05:30', type: 'Profile', action: 'Updated contact number', device: 'Chrome on Windows 11', ip: '103.21.58.14', status: 'Success'},
  {id: 'a7', at: '2025-12-05T15:47:00+05:30', type: 'Operation', action: 'Closed cycle count CC-2025-112', device: 'Safari on iPad', ip: '106.205.4.90', status: 'Success'},
  {id: 'a8', at: '2025-11-18T10:24:00+05:30', type: 'Security', action: 'Password changed', device: 'Chrome on Windows 11', ip: '103.21.58.14', status: 'Success'},
  {id: 'a9', at: '2025-11-18T10:20:00+05:30', type: 'Security', action: 'Two-factor authentication enabled', device: 'Chrome on Windows 11', ip: '103.21.58.14', status: 'Success'},
  {id: 'a10', at: '2025-11-15T19:02:00+05:30', type: 'Login', action: 'Signed out of all other sessions', device: 'Chrome on Windows 11', ip: '103.21.58.14', status: 'Success'},
];
