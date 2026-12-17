/**
 * Vendor & Settlement overview (Figma W11.01, Prompt 11). Panel reads only: stock/ownership/kpis (SOR / FarmX / JIT
 * value split), receiving/top-vendors and receiving/vendor-scorecard, plus the latest title events. Supply trend,
 * procurement by category and settlement status have no panel route (Future: shown with the Coming-soon chip).
 */
import {vendorFlowRepository as v, type DateRange, type OwnershipKpis, type Scorecard, type TitleEvent, type TopVendor} from './vendor-flow.repository';

type Sig = {signal?: AbortSignal};
export type {OwnershipKpis, Scorecard, TitleEvent, TopVendor};

export const vendorDashboardRepository = {
  ownershipKpis: (warehouseId: string | undefined, o: Sig = {}) => v.ownershipKpis(warehouseId, o),
  topVendors: (r: DateRange, o: Sig = {}) => v.topVendors({...r, limit: 5}, o),
  scorecard: (r: DateRange, o: Sig = {}) => v.scorecard(r, o),
  recentTitleEvents: (warehouseId: string | undefined, o: Sig = {}) => v.titleEvents({warehouseId}, undefined, o),
};
