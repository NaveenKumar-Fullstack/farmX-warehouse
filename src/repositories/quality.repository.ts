/** Quality & Compliance guided flow: sampling/COA, cold chain, quarantine, recall, exceptions, documents, licences, audit. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/quality.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/quality';
const {db, save} = mockDb('quality', () => ({
  samples: clone(M.MOCK_SAMPLES),
  held: clone(M.MOCK_HELD),
  sensors: clone(M.MOCK_SENSORS),
  exceptions: clone(M.MOCK_Q_EXCEPTIONS),
  docs: clone(M.MOCK_Q_DOCS),
  audit: clone(M.MOCK_AUDIT),
  rxVerified: false,
}));

export type QualityData = {
  kpis: typeof M.MOCK_Q_KPIS;
  samples: M.SampleBatch[];
  held: M.HeldBatch[];
  sensors: M.ColdSensor[];
  exceptions: M.QualityException[];
  coverage: typeof M.MOCK_COVERAGE;
  docs: M.DocRow[];
  prescription: typeof M.MOCK_PRESCRIPTION;
  rxVerified: boolean;
  audit: M.AuditRow[];
};

const now = () => new Date().toTimeString().slice(0, 5);
const log = (entity: string, operation: string, result: M.AuditRow['result']) => db.audit.unshift({time: now(), entity, operation, actor: 'Aisha', result});

export const qualityRepository = {
  data: (): Promise<QualityData> =>
    isMockMode()
      ? mock({kpis: M.MOCK_Q_KPIS, samples: db.samples, held: db.held, sensors: db.sensors, exceptions: db.exceptions, coverage: M.MOCK_COVERAGE, docs: db.docs, prescription: M.MOCK_PRESCRIPTION, rxVerified: db.rxVerified, audit: db.audit})
      : get<QualityData>(BASE),
  /** Records a QC sample result for a batch. */
  setSample: async (batch: string, status: M.QcStatus): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/samples/${encodeURIComponent(batch)}`, {status});
    await wait(350);
    const s = db.samples.find(x => x.batch === batch);
    if (!s) throw new Error('Batch not found.');
    s.status = status;
    log(batch, 'QC sample result', status === 'Failed' ? 'Flagged' : 'Passed');
    save();
  },
  /** Acknowledges a cold-chain excursion (moves the affected lot to quarantine review). */
  ackSensor: async (id: string): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/sensors/${encodeURIComponent(id)}/ack`, {});
    await wait(350);
    const s = db.sensors.find(x => x.id === id);
    if (!s) throw new Error('Sensor not found.');
    if (!db.exceptions.some(e => e.evidence === `${id} logger trace`))
      db.exceptions.push({id: `QC-${440 + db.exceptions.length}`, sku: 'FX-VET-121', issue: `Temperature excursion · ${s.zone}`, evidence: `${id} logger trace`, review: 'Pending'});
    log(id, 'Cold-chain excursion acknowledged', 'Flagged');
    save();
  },
  /** Flags (or clears) a batch for recall; recalled lots are blocked from FEFO. */
  toggleRecall: async (batch: string): Promise<boolean> => {
    if (!isMockMode()) return post<boolean>(`${BASE}/recall/${encodeURIComponent(batch)}`, {});
    await wait(350);
    const h = db.held.find(x => x.batch === batch);
    if (!h) throw new Error('Batch not found.');
    h.recalled = !h.recalled;
    log(batch, h.recalled ? 'Batch recall initiated' : 'Batch recall withdrawn', h.recalled ? 'Flagged' : 'Approved');
    save();
    return h.recalled;
  },
  /** Moves an exception through review with an authorized disposition. */
  review: async (id: string, review: M.ReviewStatus, disposition?: string): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/exceptions/${encodeURIComponent(id)}`, {review, disposition});
    await wait(400);
    const e = db.exceptions.find(x => x.id === id);
    if (!e) throw new Error('Exception not found.');
    e.review = review;
    if (disposition) e.disposition = disposition;
    log(id, `Exception ${review.toLowerCase()}${disposition ? ` · ${disposition}` : ''}`, 'Approved');
    save();
  },
  /** Generates a pending document (e.g. pushes the e-way bill to the GST portal). */
  generateDoc: async (id: string): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/documents/${encodeURIComponent(id)}/generate`, {});
    await wait(500);
    const d = db.docs.find(x => x.id === id);
    if (!d) throw new Error('Document not found.');
    d.status = 'Generated';
    log(id, 'Document generated', 'Approved');
    save();
  },
  verifyPrescription: async (): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/prescriptions/verify`, {});
    await wait(400);
    db.rxVerified = true;
    log(M.MOCK_PRESCRIPTION.ref, 'Prescription verified', 'Approved');
    save();
  },
};
