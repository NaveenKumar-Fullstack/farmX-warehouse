/**
 * Legacy grouping of the sales repository. The gate half moved to the gate-*.repository files (Prompt 02A),
 * receiving to receiving-core / receiving-qc / receiving-grn (Prompt 02B); login / signup moved to auth.repository.
 */
import {orders} from './orders.repository';

export const warehouseRepository = {
  sales: orders,
};
