/** Picking & Packing — Pick Quantity Verification, Weight & Dimension Check, Picking Review, Picking Exceptions. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/pickpack-verify.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/pick-pack';

export type VerifyState = {scanned: Record<string, number>; cartonId: M.CartonId; flags: boolean[]; materials: boolean[]; confirmed: boolean};
export type WeightState = {weight: number; dims: {l: number; w: number; h: number}; accepted: boolean};
export type ReviewDraft = {notes: string; checklist: boolean[]};

const initVerify = (): VerifyState => ({
  scanned: Object.fromEntries(M.MOCK_VERIFY.items.map(i => [i.sku, i.scanned])),
  cartonId: M.MOCK_VERIFY.cartonId,
  flags: M.MOCK_VERIFY.flags.map(f => f.on),
  materials: M.MOCK_VERIFY.materials.map(m => m.on),
  confirmed: false,
});

const {db, save} = mockDb('pickpack-verify', () => ({
  verify: initVerify(),
  weight: {weight: M.MOCK_WEIGHT.weight, dims: clone(M.MOCK_WEIGHT.dims), accepted: false} as WeightState,
  review: {notes: '', checklist: M.MOCK_REVIEW.checklist.map(() => true)} as ReviewDraft,
  exceptions: [] as M.ExceptionRecord[],
  seq: 11,
}));

export type VerifyPayload = M.VerifyStatic & {state: VerifyState};
export type WeightPayload = M.WeightData & {state: WeightState};
export type ReviewPayload = M.ReviewStatic & {draft: ReviewDraft};
export type ExceptionPayload = M.ExceptionStatic & {submitted: M.ExceptionRecord[]};
export type NewException = Omit<M.ExceptionRecord, 'id' | 'status' | 'at'>;

const norm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, '');

export const pickVerifyRepository = {
  /* ----- Pick Quantity Verification ----- */
  verify: (): Promise<VerifyPayload> => (isMockMode() ? mock({...M.MOCK_VERIFY, state: db.verify}) : get<VerifyPayload>(`${BASE}/verify`)),
  saveVerify: async (state: VerifyState): Promise<VerifyState> => {
    if (!isMockMode()) return post<VerifyState>(`${BASE}/verify`, state, 'PUT');
    db.verify = clone(state);
    save();
    return clone(db.verify);
  },
  /** Resolves a scanned code (SKU, EAN barcode) to the matching line; increments its scanned qty up to the required qty. */
  scan: async (code: string, state: VerifyState): Promise<{state: VerifyState; item: M.VerifyItem; added: boolean}> => {
    if (!isMockMode()) return post<{state: VerifyState; item: M.VerifyItem; added: boolean}>(`${BASE}/verify/scan`, {code});
    await wait(250);
    const c = norm(code);
    if (!c) throw new Error('Scan or type a barcode first.');
    const item = M.MOCK_VERIFY.items.find(i => norm(i.sku) === c || i.barcode === c);
    if (!item) throw new Error(`No line on ${M.MOCK_VERIFY.order} matches “${code.trim()}”.`);
    const next = clone(state);
    const cur = next.scanned[item.sku] ?? 0;
    const added = cur < item.required;
    if (added) next.scanned[item.sku] = cur + 1;
    db.verify = next;
    save();
    return {state: clone(next), item: clone(item), added};
  },
  resetVerify: async (): Promise<VerifyState> => {
    db.verify = initVerify();
    save();
    return clone(db.verify);
  },

  /* ----- Weight & Dimension Check ----- */
  weight: (): Promise<WeightPayload> => (isMockMode() ? mock({...M.MOCK_WEIGHT, state: db.weight}) : get<WeightPayload>(`${BASE}/weight`)),
  saveWeight: async (state: WeightState): Promise<WeightState> => {
    if (!isMockMode()) return post<WeightState>(`${BASE}/weight`, state, 'PUT');
    await wait(300);
    db.weight = clone(state);
    save();
    return clone(db.weight);
  },

  /* ----- Picking Review ----- */
  review: (): Promise<ReviewPayload> => (isMockMode() ? mock({...M.MOCK_REVIEW, draft: db.review}) : get<ReviewPayload>(`${BASE}/review`)),
  saveReviewDraft: async (draft: ReviewDraft): Promise<ReviewDraft> => {
    if (!isMockMode()) return post<ReviewDraft>(`${BASE}/review/draft`, draft, 'PUT');
    await wait(350);
    if (draft.notes.length > 500) throw new Error('Notes can be at most 500 characters.');
    db.review = clone(draft);
    save();
    return clone(db.review);
  },
  sendToPacking: async (draft: ReviewDraft): Promise<{ok: true}> => {
    if (!isMockMode()) return post<{ok: true}>(`${BASE}/review/send`, draft);
    await wait(450);
    if (!draft.checklist.every(Boolean)) throw new Error('Complete all checklist items before sending to packing.');
    db.review = clone(draft);
    save();
    return {ok: true};
  },

  /* ----- Picking Exceptions ----- */
  exceptions: (): Promise<ExceptionPayload> => (isMockMode() ? mock({...M.MOCK_EXCEPTION, submitted: db.exceptions}) : get<ExceptionPayload>(`${BASE}/exceptions`)),
  submitException: async (e: NewException): Promise<M.ExceptionRecord> => {
    if (!isMockMode()) return post<M.ExceptionRecord>(`${BASE}/exceptions`, e);
    await wait(500);
    if (!e.reference.trim()) throw new Error('Enter the order / task reference.');
    if (!e.product.trim()) throw new Error('Enter the product / batch.');
    if (!Number.isFinite(e.expected) || e.expected < 1) throw new Error('Expected quantity must be above 0.');
    if (!Number.isFinite(e.available) || e.available < 0) throw new Error('Available quantity cannot be negative.');
    if (e.type === 'short' && e.available >= e.expected) throw new Error('Available quantity must be lower than expected for a short-quantity exception.');
    if (e.reason.trim().length < 10) throw new Error('Describe the reason / observation (at least 10 characters).');
    const rec: M.ExceptionRecord = {...clone(e), id: `PEX-${String(++db.seq).padStart(4, '0')}`, status: 'Submitted', at: new Date().toISOString()};
    db.exceptions.unshift(rec);
    save();
    return clone(rec);
  },
};
