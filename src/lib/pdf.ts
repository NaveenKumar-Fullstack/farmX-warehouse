/**
 * Tiny dependency-free PDF writer for slips and receipts (A5 portrait, Helvetica).
 * Each row is drawn as text; `rule` rows draw a divider. Enough for printable
 * documents without pulling a PDF library into the bundle.
 */
export type PdfRow = {text: string; size?: number; bold?: boolean; right?: string; color?: [number, number, number]} | {rule: true};

const W = 420; // A5 width in points
const H = 595;
const esc = (s: string) => s.replace(/[\\()]/g, m => `\\${m}`).replace(/[^\x20-\x7e]/g, c => (c === '–' || c === '—' ? '-' : c === '•' || c === '·' ? '-' : c === '₹' ? 'Rs.' : '?'));

export function makePdf(rows: PdfRow[]): Blob {
  let y = H - 48;
  const ops: string[] = [];
  const brand = '1 0.29 0.07';
  ops.push(`${brand} rg 0 ${H - 10} ${W} 10 re f`);
  for (const r of rows) {
    if ('rule' in r) {
      ops.push(`0.85 0.87 0.9 RG 0.6 w 32 ${y + 6} m ${W - 32} ${y + 6} l S`);
      y -= 12;
      continue;
    }
    const size = r.size ?? 10;
    const font = r.bold ? 'F2' : 'F1';
    const [cr, cg, cb] = r.color ?? [0.07, 0.08, 0.1];
    ops.push(`BT /${font} ${size} Tf ${cr} ${cg} ${cb} rg 32 ${y} Td (${esc(r.text)}) Tj ET`);
    if (r.right) {
      // Helvetica averages ~0.52em per glyph; good enough for right-aligned values.
      const x = W - 32 - r.right.length * size * 0.52;
      ops.push(`BT /F2 ${size} Tf ${cr} ${cg} ${cb} rg ${x.toFixed(1)} ${y} Td (${esc(r.right)}) Tj ET`);
    }
    y -= size + 9;
  }
  const stream = ops.join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([out], {type: 'application/pdf'});
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), {href: url, download: name}).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Opens a print window with the given body HTML (slips, labels). Returns false if pop-ups are blocked. */
export function printHtml(title: string, body: string, css = '') {
  const w = window.open('', '_blank', 'width=720,height=900');
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>
    *{box-sizing:border-box}body{font-family:Inter,Arial,sans-serif;color:#111318;margin:24px}
    h1{font-size:18px;margin:0 0 4px}.muted{color:#6b7280;font-size:12px}
    table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px}td{padding:6px 0;border-bottom:1px solid #eceef2}td:last-child{text-align:right;font-weight:600}
    .bar{height:6px;background:#ff4a12;margin:-24px -24px 18px}${css}
  </style></head><body>${body}<script>window.onload=()=>{window.print();}</script></body></html>`);
  w.document.close();
  return true;
}
