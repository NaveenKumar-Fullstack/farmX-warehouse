/**
 * Data for the Inbound Operations / Gate & Weighbridge Figma screens.
 * Mock mode reads src/mocks/gateflow.mock.ts; api mode calls the endpoints
 * below, which must return the same shapes. Actions taken on these screens
 * (record arrival, hold, reminders, variances, gate decisions) are prototype-only.
 */
import * as G from '@/mocks/gateflow.mock';
import {pick} from './http';

export const GATEFLOW_ENDPOINTS = {
  INBOUND: '/wms/inbound/overview',
  EXPECTED: '/wms/inbound/expected',
  ASN_REVIEW: '/wms/inbound/asn-review',
  QUEUE: '/wms/gate/queue',
  VEHICLE: '/wms/gate/vehicle',
  DOCK: '/wms/gate/dock-board',
};

export const gateflowRepository = {
  inbound: () =>
    pick({kpis: G.MOCK_IB_KPIS, filters: G.MOCK_IB_FILTERS, shipments: G.MOCK_IB_SHIPMENTS, rules: G.MOCK_IB_RULES, steps: G.MOCK_IB_STEPS, consignment: G.MOCK_CONSIGNMENT}, GATEFLOW_ENDPOINTS.INBOUND),
  expected: () => pick({kpis: G.MOCK_EXP_KPIS, rows: G.MOCK_EXP_ROWS}, GATEFLOW_ENDPOINTS.EXPECTED),
  shipment: (id: string) => pick({...G.MOCK_CONSIGNMENT, id}, `${GATEFLOW_ENDPOINTS.EXPECTED}/${id}`),
  asnReview: () => pick({docs: G.MOCK_ASN_DOCS, ownership: G.MOCK_ASN_OWNERSHIP, list: G.MOCK_ASN_PO_LIST, timeline: G.MOCK_TIMELINE}, GATEFLOW_ENDPOINTS.ASN_REVIEW),
  queue: () => pick({kpis: G.MOCK_GQ_KPIS, activity: G.MOCK_GQ_ACTIVITY, tabs: G.MOCK_GQ_TABS, rows: G.MOCK_GQ_ROWS, modal: G.MOCK_GQ_MODAL}, GATEFLOW_ENDPOINTS.QUEUE),
  vehicle: () =>
    pick(
      {vehicle: G.MOCK_VEHICLE, files: G.MOCK_ARRIVAL_FILES, timeline: G.MOCK_ARRIVAL_TIMELINE, docs: G.MOCK_GATE_DOCS, weigh: G.MOCK_WEIGH, history: G.MOCK_WEIGH_HISTORY, variance: G.MOCK_VARIANCE, approval: G.MOCK_APPROVAL},
      GATEFLOW_ENDPOINTS.VEHICLE,
    ),
  dock: () => pick({kpis: G.MOCK_DOCK_KPIS, docks: G.MOCK_DOCKS, vehicle: G.MOCK_DOCK_VEHICLE, list: G.MOCK_ASN_PO_LIST}, GATEFLOW_ENDPOINTS.DOCK),
};
