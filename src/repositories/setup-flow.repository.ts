/** Warehouse Setup guided flow: master data (read-only), devices, access matrix, audit, notification prefs, integrations. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/setup-flow.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/setup/flow';
const {db, save} = mockDb('setup-flow', () => ({
  devices: clone(M.MOCK_DEVICES),
  audit: clone(M.MOCK_SETUP_AUDIT),
  language: M.MOCK_NOTIFY.language,
  enabled: M.MOCK_NOTIFY.items.slice(),
  integrations: clone(M.MOCK_INTEGRATIONS),
}));

export type SetupFlowData = {
  master: M.MasterRow[];
  devices: M.Device[];
  access: typeof M.MOCK_ACCESS;
  audit: typeof M.MOCK_SETUP_AUDIT;
  languages: string[];
  items: string[];
  language: string;
  enabled: string[];
  integrations: M.Integration[];
};

const log = (event: string, ref: string) => db.audit.unshift({time: new Date().toTimeString().slice(0, 5), actor: 'Aisha', event, ref});

export const setupFlowRepository = {
  data: (): Promise<SetupFlowData> =>
    isMockMode()
      ? mock({master: M.MOCK_MASTER, devices: db.devices, access: M.MOCK_ACCESS, audit: db.audit, languages: M.MOCK_NOTIFY.languages, items: M.MOCK_NOTIFY.items, language: db.language, enabled: db.enabled, integrations: db.integrations})
      : get<SetupFlowData>(BASE),
  /** Re-pairs a disconnected device (Bluetooth logger, scanner, printer). */
  reconnect: async (id: string): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/devices/${encodeURIComponent(id)}/reconnect`, {});
    await wait(700);
    const d = db.devices.find(x => x.id === id);
    if (!d) throw new Error('Device not found.');
    d.status = 'Ready';
    log('Device reconnected', id);
    save();
  },
  savePrefs: async (language: string, enabled: string[]): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/notifications`, {language, enabled});
    await wait(400);
    db.language = language;
    db.enabled = enabled.slice();
    log('Notification preferences saved', language);
    save();
  },
  /** Runs a connection test; a pending integration becomes connected in the demo. */
  testIntegration: async (name: string): Promise<M.IntegrationStatus> => {
    if (!isMockMode()) return post<M.IntegrationStatus>(`${BASE}/integrations/${encodeURIComponent(name)}/test`, {});
    await wait(800);
    const i = db.integrations.find(x => x.name === name);
    if (!i) throw new Error('Integration not found.');
    if (i.status === 'Pending') i.status = 'Connected';
    log('Integration connection test', name);
    save();
    return i.status;
  },
};
