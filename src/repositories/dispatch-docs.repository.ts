/** Dispatch documents & compliance (Figma "Documents & Compliance Dashboard") and the 07.06 Invoice / Challan / E-way Bill wizard. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/dispatch-docs.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/dispatch/documents';
const {db, save} = mockDb('dispatch-docs', () => ({
  checklist: clone(M.MOCK_CHECKLIST),
  templates: clone(M.MOCK_TEMPLATES),
  recent: clone(M.MOCK_RECENT_DOCS),
  audit: clone(M.MOCK_AUDIT),
  draft: clone(M.MOCK_INVOICE_DRAFT),
  seq: 512,
}));

const stamp = () => {
  const d = new Date();
  return `${d.getDate()} ${d.toLocaleString('en-IN', {month: 'short'})}, ${d.toLocaleTimeString('en-IN', {hour: 'numeric', minute: '2-digit'}).toUpperCase()}`;
};

export type DocsDashboard = {
  kpis: typeof M.MOCK_DOC_KPIS;
  compliance: typeof M.MOCK_COMPLIANCE;
  generation: typeof M.MOCK_GENERATION;
  readiness: typeof M.MOCK_READINESS;
  templates: M.DocTemplate[];
  checklist: M.CheckItem[];
  recent: M.RecentDoc[];
  preview: typeof M.MOCK_PREVIEW;
  audit: M.AuditEvent[];
};
export type InvoiceData = {
  shipment: string;
  seller: typeof M.MOCK_SELLER;
  consignees: typeof M.MOCK_CONSIGNEES;
  catalog: typeof M.MOCK_CATALOG;
  options: typeof M.INVOICE_OPTIONS;
  draft: M.InvoiceDraft;
};

export const dispatchDocsRepository = {
  dashboard: (): Promise<DocsDashboard> =>
    isMockMode()
      ? mock({kpis: M.MOCK_DOC_KPIS, compliance: M.MOCK_COMPLIANCE, generation: M.MOCK_GENERATION, readiness: M.MOCK_READINESS, templates: db.templates, checklist: db.checklist, recent: db.recent, preview: M.MOCK_PREVIEW, audit: db.audit})
      : get<DocsDashboard>(BASE),

  /** Marks every pending checklist item verified. */
  verifyChecklist: async (): Promise<M.CheckItem[]> => {
    if (!isMockMode()) return post<M.CheckItem[]>(`${BASE}/checklist/verify`, {});
    await wait(500);
    db.checklist.forEach(c => {
      c.verified = true;
      c.pending = 0;
    });
    db.audit.unshift({title: 'Compliance checklist verified', detail: 'All pending compliance checks verified for DSP-3184', at: stamp(), by: 'A', icon: 'shield'});
    save();
    return clone(db.checklist);
  },
  toggleTemplate: async (id: string): Promise<M.DocTemplate[]> => {
    if (!isMockMode()) return post<M.DocTemplate[]>(`${BASE}/templates/${encodeURIComponent(id)}/toggle`, {});
    await wait(250);
    const t = db.templates.find(x => x.id === id);
    if (t) t.active = !t.active;
    save();
    return clone(db.templates);
  },
  addTemplate: async (name: string, kind: string): Promise<M.DocTemplate[]> => {
    if (!isMockMode()) return post<M.DocTemplate[]>(`${BASE}/templates`, {name, kind});
    await wait(400);
    const n = name.trim();
    if (n.length < 2) throw new Error('Enter a template name.');
    if (db.templates.some(t => t.name.toLowerCase() === n.toLowerCase())) throw new Error('A template with this name already exists.');
    db.templates.push({id: `TPL-${++db.seq}`, name: n, kind, updated: new Date().toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'}), active: true});
    save();
    return clone(db.templates);
  },
  removeTemplate: async (id: string): Promise<M.DocTemplate[]> => {
    if (!isMockMode()) return post<M.DocTemplate[]>(`${BASE}/templates/${encodeURIComponent(id)}`, {}, 'DELETE');
    await wait(250);
    db.templates = db.templates.filter(t => t.id !== id);
    save();
    return clone(db.templates);
  },
  uploadLr: async (file: {name: string; size: number}): Promise<{recent: M.RecentDoc[]; audit: M.AuditEvent[]}> => {
    if (!isMockMode()) return post(`${BASE}/lr`, file);
    await wait(600);
    if (file.size > 10 * 1024 * 1024) throw new Error('LR file must be 10 MB or smaller.');
    const no = `LR-${66781 + ++db.seq - 512}`;
    db.recent.unshift({no, type: 'LR', order: 'DSP-3184', generated: stamp(), status: 'Uploaded'});
    db.audit.unshift({title: 'LR uploaded', detail: `${no} uploaded (${file.name})`, at: stamp(), by: 'A', icon: 'upload'});
    save();
    return {recent: clone(db.recent), audit: clone(db.audit)};
  },

  invoice: (): Promise<InvoiceData> =>
    isMockMode()
      ? mock({shipment: M.MOCK_SHIPMENT, seller: M.MOCK_SELLER, consignees: M.MOCK_CONSIGNEES, catalog: M.MOCK_CATALOG, options: M.INVOICE_OPTIONS, draft: db.draft})
      : get<InvoiceData>('/dispatch/invoice'),
  saveDraft: async (d: M.InvoiceDraft): Promise<M.InvoiceDraft> => {
    if (!isMockMode()) return post<M.InvoiceDraft>('/dispatch/invoice/draft', d, 'PUT');
    await wait(400);
    db.draft = {...clone(d), savedAt: stamp()};
    save();
    return clone(db.draft);
  },
  /** Generates an Invoice / Challan / E-way Bill PDF for the draft and records it. */
  generate: async (kind: M.GeneratedDoc['kind'], d: M.InvoiceDraft): Promise<M.GeneratedDoc> => {
    if (!isMockMode()) return post<M.GeneratedDoc>('/dispatch/invoice/generate', {kind, draft: d});
    await wait(700);
    if (!d.items.length) throw new Error('Add at least one line item.');
    if (d.items.some(i => !(i.qty > 0) || !(i.price > 0))) throw new Error('Every line item needs a quantity and unit price above 0.');
    if (kind === 'E-way Bill' && !d.vehicle.trim()) throw new Error('Vehicle number is required for an E-way Bill.');
    const suffix = d.invoiceNo.replace(/^INV-/, '');
    const n = ++db.seq;
    const name = kind === 'Invoice' ? `Invoice_${d.invoiceNo}_v${n}.pdf` : kind === 'Challan' ? `Challan_CHL-${suffix}_v${n}.pdf` : `EwayBill_EWB${7800 + n}.pdf`;
    const doc: M.GeneratedDoc = {id: `gd${n}`, kind, name, size: Math.round((0.9 + Math.random() * 0.4) * 1024 * 1024), at: stamp()};
    db.draft = {...clone(d), generated: [...d.generated, doc]};
    if (kind === 'E-way Bill') db.draft.ewbNo = `EWB${7800 + n}`;
    db.audit.unshift({title: `${kind} generated`, detail: `${name} generated for ${M.MOCK_SHIPMENT}`, at: stamp(), by: 'A', icon: 'doc'});
    save();
    return clone(doc);
  },
};
