/**
 * Data for the Receiving & QC and GRN & Consignments Figma screens.
 * Mock mode reads src/mocks/grnflow.mock.ts; api mode calls the endpoints
 * below, which must return the same shapes. Actions on these screens
 * (receipts, QC decisions, GRN approval) are prototype-only.
 */
import * as M from '@/mocks/grnflow.mock';
import {pick} from './http';

export const GRNFLOW_ENDPOINTS = {
  LIVE: '/wms/receiving/live',
  WORKSPACE: '/wms/receiving/workspace',
  ITEMS: '/wms/receiving/items',
  QC: '/wms/receiving/qc',
  DISCREPANCY: '/wms/receiving/discrepancy',
  GRN_DASH: '/wms/grn/overview',
  GRN_QUEUE: '/wms/grn/queue',
  CONSIGNMENTS: '/wms/grn/consignments',
  GRN_FORM: '/wms/grn/form',
  GRN: '/wms/grn',
  MANIFESTS: '/wms/grn/manifests',
};

export const grnflowRepository = {
  live: () => pick({rows: M.MOCK_LIVE_ROWS, passed: M.MOCK_LIVE_PASSED, updated: M.MOCK_LIVE_UPDATED}, GRNFLOW_ENDPOINTS.LIVE),
  workspace: () => pick(M.MOCK_WORKSPACE, GRNFLOW_ENDPOINTS.WORKSPACE),
  items: () => pick(M.MOCK_ITEM_VERIFY, GRNFLOW_ENDPOINTS.ITEMS),
  qc: () => pick(M.MOCK_QC, GRNFLOW_ENDPOINTS.QC),
  discrepancy: () => pick(M.MOCK_DISCREPANCY, GRNFLOW_ENDPOINTS.DISCREPANCY),
  dashboard: () => pick({kpis: M.MOCK_GRN_KPIS, trend: M.MOCK_GRN_TREND, perf: M.MOCK_SUPPLIER_PERF, tabs: M.MOCK_GRN_TABS, rows: M.MOCK_GRN_DASH_ROWS, alerts: M.MOCK_GRN_ALERTS}, GRNFLOW_ENDPOINTS.GRN_DASH),
  queue: () => pick({rows: M.MOCK_GRN_QUEUE, kpis: M.MOCK_GRN_QUEUE_KPIS}, GRNFLOW_ENDPOINTS.GRN_QUEUE),
  consignments: () => pick(M.MOCK_CONSIGNMENTS, GRNFLOW_ENDPOINTS.CONSIGNMENTS),
  consignment: (id: string) => pick({...M.MOCK_CONSIGNMENT_DETAIL, id}, `${GRNFLOW_ENDPOINTS.CONSIGNMENTS}/${id}`),
  grnForm: () => pick(M.MOCK_CREATE_GRN, GRNFLOW_ENDPOINTS.GRN_FORM),
  grn: (id: string) => pick({...M.MOCK_GRN_DETAIL, id}, `${GRNFLOW_ENDPOINTS.GRN}/${id}`),
  manifests: () => pick({rows: M.MOCK_MANIFESTS, counts: M.MOCK_MANIFEST_COUNTS}, GRNFLOW_ENDPOINTS.MANIFESTS),
};
