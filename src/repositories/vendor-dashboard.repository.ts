/** Vendor & Settlement overview dashboard (Figma W11.01). */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/vendor-dashboard.mock';
import {get, mock} from './http';

export type {TopVendor, VendorTxn, VendorTxnStatus, VendorTxnType} from '@/mocks/vendor-dashboard.mock';

export type VendorDashboard = {
  kpis: typeof M.MOCK_VENDOR_KPIS;
  trend: typeof M.MOCK_SUPPLY_TREND;
  performance: typeof M.MOCK_VENDOR_PERFORMANCE;
  settlement: typeof M.MOCK_SETTLEMENT_STATUS;
  categories: typeof M.MOCK_PROCUREMENT_CATEGORIES;
  purchaseVsSor: typeof M.MOCK_PURCHASE_VS_SOR;
  topVendors: M.TopVendor[];
  transactions: M.VendorTxn[];
};

export const vendorDashboardRepository = {
  dashboard: (): Promise<VendorDashboard> =>
    isMockMode()
      ? mock({
          kpis: M.MOCK_VENDOR_KPIS,
          trend: M.MOCK_SUPPLY_TREND,
          performance: M.MOCK_VENDOR_PERFORMANCE,
          settlement: M.MOCK_SETTLEMENT_STATUS,
          categories: M.MOCK_PROCUREMENT_CATEGORIES,
          purchaseVsSor: M.MOCK_PURCHASE_VS_SOR,
          topVendors: M.MOCK_TOP_VENDORS,
          transactions: M.MOCK_VENDOR_TXNS,
        })
      : get<VendorDashboard>('/vendors/dashboard'),
};
