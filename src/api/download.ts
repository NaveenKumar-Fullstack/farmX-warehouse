import {api, type ApiClient, type RequestOptions} from './client';
import type {FileResult} from './types';

/** Hand a FileResult to the browser: blob → save as filename; url → open (signed URL). */
export function saveFile(file: FileResult, fallbackName = 'download') {
  if (typeof document === 'undefined') return;
  const a = document.createElement('a');
  if (file.kind === 'url') {
    a.href = file.url;
    a.target = '_blank';
    a.rel = 'noopener';
    if (file.filename) a.download = file.filename;
  } else {
    a.href = URL.createObjectURL(file.blob);
    a.download = file.filename || fallbackName;
  }
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (file.kind === 'blob') setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

/** Download a CSV / PDF export (`…/export.csv`, `…/pdf`) and save it. */
export async function download(path: string, o: RequestOptions & {fallbackName?: string; client?: ApiClient} = {}) {
  const {fallbackName, client = api, ...rest} = o;
  const file = await client.file(path, {timeoutMs: 120_000, ...rest});
  saveFile(file, fallbackName);
  return file;
}

/** Client-side CSV of rows already on screen (quoted, BOM for Excel). */
export function rowsToCsv(rows: readonly Record<string, unknown>[], columns?: readonly string[]): string {
  const cols = columns ?? [...new Set(rows.flatMap(r => Object.keys(r)))];
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [cols.join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(','))].join('\r\n');
}

export function saveCsv(filename: string, rows: readonly Record<string, unknown>[], columns?: readonly string[]) {
  saveFile({kind: 'blob', blob: new Blob([rowsToCsv(rows, columns)], {type: 'text/csv;charset=utf-8'}), filename, contentType: 'text/csv'});
}
