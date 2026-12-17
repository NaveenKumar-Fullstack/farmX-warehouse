/**
 * Legacy grouping of the receiving and sales repositories. The gate half moved to the
 * gate-*.repository files (Prompt 02A); login / signup moved to auth.repository (D10: no self sign-up).
 */
import {orders} from './orders.repository';
import {receiving} from './receiving.repository';

export const warehouseRepository = {
  receiving,
  sales: orders,
};
