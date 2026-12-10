/** Warehouses Setup (Figma 244 – 246): warehouse list, storage configuration dashboard, add warehouse. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/setup.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/setup';
const {db, save} = mockDb('setup-warehouses', () => ({warehouses: clone(M.MOCK_SETUP_WAREHOUSES)}));

export type SetupWarehouse = M.SetupWarehouse;
export type StorageDashboard = {
  kpis: typeof M.MOCK_STORAGE_KPIS;
  utilization: typeof M.MOCK_UTILIZATION;
  config: typeof M.MOCK_CONFIG_STATUS;
  coverage: M.PinCoverage[];
  documents: M.SetupDocument[];
  devices: M.SetupDevice[];
};

export const setupRepository = {
  warehouses: (): Promise<{warehouses: SetupWarehouse[]}> => (isMockMode() ? mock({warehouses: db.warehouses}) : get<{warehouses: SetupWarehouse[]}>(`${BASE}/warehouses`)),
  storageDashboard: (): Promise<StorageDashboard> =>
    isMockMode()
      ? mock({
          kpis: M.MOCK_STORAGE_KPIS,
          utilization: M.MOCK_UTILIZATION,
          config: M.MOCK_CONFIG_STATUS,
          coverage: M.MOCK_PIN_COVERAGE,
          documents: M.MOCK_SETUP_DOCUMENTS,
          devices: M.MOCK_SETUP_DEVICES,
        })
      : get<StorageDashboard>(`${BASE}/storage`),
  /** Activate step of the Add Warehouse wizard. */
  addWarehouse: async (w: Omit<SetupWarehouse, 'status'> & {status?: SetupWarehouse['status']}): Promise<SetupWarehouse> => {
    const row: SetupWarehouse = {...w, status: 'Active'};
    if (!isMockMode()) return post<SetupWarehouse>(`${BASE}/warehouses`, row);
    await wait(600);
    if (!row.name.trim()) throw new Error('Warehouse name is required.');
    if (db.warehouses.some(x => x.name.toLowerCase() === row.name.trim().toLowerCase())) throw new Error(`A warehouse named “${row.name}” already exists.`);
    db.warehouses.push(clone(row));
    save();
    return clone(row);
  },
};
