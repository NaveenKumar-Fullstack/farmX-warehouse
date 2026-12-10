/** Dispatch execution (Figma 07.12 Scan-out, 07.13 Outward Gate Pass, 07.14 Live Tracking, Proof of Delivery). */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/dispatch-exec.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/dispatch/exec';
type PodRecord = {completed: boolean; completedAt?: string; photos: number; issues: string[]; issueNote: string; checks: boolean[]};
const {db, save} = mockDb('dispatch-exec', () => ({
  scan: clone(M.MOCK_SCAN_DRAFT),
  scanStatus: 'Scan-out Pending' as 'Scan-out Pending' | 'Gate Pass Generated',
  gateChecks: clone(M.MOCK_GATE_CHECKS),
  gateStatus: 'Pending' as 'Pending' | 'Cleared',
  trackingStarted: false,
  pod: {completed: false, photos: M.POD_PHOTOS.length, issues: [], issueNote: '', checks: M.POD_CHECKS.map(() => true)} as PodRecord,
}));

const now = () => new Date().toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit', hour12: true}).toUpperCase();

export type ScanOutData = {batch: typeof M.SCAN_BATCH; firstSerial: number; loadChecks: string[]; handoverChecks: string[]; draft: M.ScanDraft; status: typeof db.scanStatus};
export type GatePassData = {
  pass: typeof M.GATE_PASS;
  items: typeof M.GATE_ITEMS;
  docs: typeof M.GATE_DOCS;
  checkLabels: string[];
  checks: boolean[];
  seal: string;
  status: typeof db.gateStatus;
};
export type TrackingData = {
  info: typeof M.TRACK;
  timeline: typeof M.TRACK_TIMELINE;
  stops: typeof M.TRACK_STOPS;
  alerts: typeof M.TRACK_ALERTS;
  speed: number[];
};
export type PodData = {
  info: typeof M.POD;
  items: typeof M.POD_ITEMS;
  timeline: typeof M.POD_TIMELINE;
  checkLabels: string[];
  issueLabels: string[];
  photos: string[];
  hero: string;
  record: PodRecord;
};
export type PodSubmit = {otpVerified: boolean; signature: boolean; checks: boolean[]; photos: number; issues: string[]; issueNote: string};

const draftProblem = (d: M.ScanDraft) => {
  if (d.missing.length) return `${d.missing.length} package(s) still to be scanned.`;
  if (!d.loadChecks.every(Boolean)) return 'Complete the Load Verification Checklist.';
  if (!d.handoverChecks.every(Boolean)) return 'Complete the Vehicle Handover Checklist.';
  if (!/^SL-\d{5,}$/.test(d.seal.trim())) return 'Enter a valid seal number (e.g. SL-7845632).';
  return null;
};

export const dispatchExecRepository = {
  /* 07.12 */
  scanOut: (): Promise<ScanOutData> =>
    isMockMode() ? mock({batch: M.SCAN_BATCH, firstSerial: M.SCAN_FIRST_SERIAL, loadChecks: M.LOAD_CHECKS, handoverChecks: M.HANDOVER_CHECKS, draft: db.scan, status: db.scanStatus}) : get<ScanOutData>(`${BASE}/scan-out`),
  saveScanDraft: async (d: M.ScanDraft): Promise<M.ScanDraft> => {
    if (!isMockMode()) return post<M.ScanDraft>(`${BASE}/scan-out/draft`, d);
    await wait(400);
    db.scan = {...clone(d), savedAt: now()};
    save();
    return clone(db.scan);
  },
  generateGatePass: async (d: M.ScanDraft): Promise<{gatePass: string}> => {
    if (!isMockMode()) return post<{gatePass: string}>(`${BASE}/scan-out/gate-pass`, d);
    await wait(600);
    const problem = draftProblem(d);
    if (problem) throw new Error(problem);
    db.scan = {...clone(d), seal: d.seal.trim(), savedAt: now()};
    db.scanStatus = 'Gate Pass Generated';
    save();
    return {gatePass: M.GATE_PASS.no};
  },

  /* 07.13 */
  gatePass: (): Promise<GatePassData> =>
    isMockMode()
      ? mock({pass: M.GATE_PASS, items: M.GATE_ITEMS, docs: M.GATE_DOCS, checkLabels: M.GATE_CHECKS, checks: db.gateChecks, seal: db.scan.seal, status: db.gateStatus})
      : get<GatePassData>(`${BASE}/gate-pass`),
  saveGateChecks: async (checks: boolean[]): Promise<boolean[]> => {
    if (!isMockMode()) return post<boolean[]>(`${BASE}/gate-pass/checks`, {checks});
    await wait(150);
    db.gateChecks = [...checks];
    save();
    return clone(db.gateChecks);
  },
  startTracking: async (checks: boolean[]): Promise<{ok: true}> => {
    if (!isMockMode()) return post<{ok: true}>(`${BASE}/gate-pass/release`, {checks});
    await wait(500);
    if (checks.length !== M.GATE_CHECKS.length || !checks.every(Boolean)) throw new Error('Complete all gate verification checks first.');
    db.gateChecks = [...checks];
    db.gateStatus = 'Cleared';
    db.trackingStarted = true;
    save();
    return {ok: true};
  },

  /* 07.14 */
  tracking: (): Promise<TrackingData> =>
    isMockMode() ? mock({info: M.TRACK, timeline: M.TRACK_TIMELINE, stops: M.TRACK_STOPS, alerts: M.TRACK_ALERTS, speed: M.TRACK_SPEED}) : get<TrackingData>(`${BASE}/tracking`),

  /* Proof of Delivery */
  pod: (): Promise<PodData> =>
    isMockMode()
      ? mock({info: M.POD, items: M.POD_ITEMS, timeline: M.POD_TIMELINE, checkLabels: M.POD_CHECKS, issueLabels: M.POD_ISSUES, photos: M.POD_PHOTOS, hero: M.POD_HERO, record: db.pod})
      : get<PodData>(`${BASE}/pod`),
  /** Server-side OTP check (the demo customer's OTP is 8462). */
  verifyOtp: async (otp: string): Promise<{verified: boolean; at?: string}> => {
    if (!isMockMode()) return post<{verified: boolean; at?: string}>(`${BASE}/pod/otp`, {otp});
    await wait(350);
    return otp === M.POD_OTP ? {verified: true, at: now()} : {verified: false};
  },
  completePod: async (p: PodSubmit): Promise<PodRecord> => {
    if (!isMockMode()) return post<PodRecord>(`${BASE}/pod/complete`, p);
    await wait(600);
    if (!p.otpVerified) throw new Error('Verify the receiver OTP first.');
    if (!p.signature) throw new Error('Capture the receiver e-signature.');
    if (!p.checks.every(Boolean)) throw new Error('Complete the Delivery Condition Checklist.');
    if (p.issueNote.length > 250) throw new Error('Issue details must be 250 characters or fewer.');
    db.pod = {completed: true, completedAt: now(), photos: p.photos, issues: [...p.issues], issueNote: p.issueNote, checks: [...p.checks]};
    save();
    return clone(db.pod);
  },
};
