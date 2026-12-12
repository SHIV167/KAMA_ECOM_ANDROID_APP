import Constants from 'expo-constants';
import { getToken } from './token';

type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export function getBaseUrl(): string {
  const envBase = process.env.EXPO_PUBLIC_API_URL;
  const extraBase =
    (Constants.expoConfig as any)?.extra?.EXPO_PUBLIC_API_URL ||
    (Constants.expoConfig as any)?.extra?.apiUrl ||
    (Constants.manifest as any)?.extra?.EXPO_PUBLIC_API_URL ||
    (Constants.manifest as any)?.extra?.apiUrl;
  const base = envBase || extraBase;

  if (!base) {
    throw new Error(
      'Missing EXPO_PUBLIC_API_URL. Set it in native/.env for dev and as an EAS secret/env for release builds.'
    );
  }

  const raw = String(base).trim().replace(/\/+$/, '');
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  return `https://${raw}`;
}

export async function apiRequest<T>(
  method: ApiMethod,
  path: string,
  body?: unknown,
  options?: { returnToken?: boolean; auth?: boolean; signal?: AbortSignal }
): Promise<T> {
  const baseUrl = getBaseUrl();
  const url = path.startsWith('http') ? path : `${baseUrl}${path}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (options?.returnToken) {
    headers['x-return-token'] = 'true';
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (options?.auth !== false) {
    const token = await getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(url, {
    method,
    headers,
    credentials: 'omit',
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: options?.signal,
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const message = (data as any)?.message || res.statusText || 'Request failed';
    throw new ApiError(message, res.status, data);
  }

  return data as T;
}
