import {api, type ApiClient, type RequestOptions} from './client';

/**
 * Multipart upload through the client (Bearer, refresh + replay, timeout). `fields` are added
 * before the file, as the backend's multipart parsers expect. Default field name `file`.
 */
export async function uploadFile<T>(
  path: string,
  file: Blob,
  {fields, fieldName = 'file', filename, client = api, ...o}: RequestOptions & {fields?: Record<string, string | number | boolean>; fieldName?: string; filename?: string; client?: ApiClient} = {},
): Promise<T> {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields ?? {})) form.append(k, String(v));
  form.append(fieldName, file, filename ?? (file as File).name ?? 'upload');
  return client.post<T>(path, form, {timeoutMs: 120_000, ...o});
}
