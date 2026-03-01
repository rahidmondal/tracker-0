import type { Bug, UpdateBugPayload } from '@tracker-0/shared';

const API_KEY_STORAGE_KEY = 'tracker0_api_key';
const API_BASE = '/api';

export function getApiKey(): string {
  return localStorage.getItem(API_KEY_STORAGE_KEY) ?? '';
}

export function setApiKey(key: string): void {
  localStorage.setItem(API_KEY_STORAGE_KEY, key);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new ApiError(401, 'API key not configured. Go to Settings to set it.');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': apiKey,
      ...options.headers,
    },
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({ error: res.statusText }))) as { error?: string };
    throw new ApiError(res.status, body.error ?? `Request failed (${String(res.status)})`);
  }

  return res.json() as Promise<T>;
}

// ─── Typed API functions ────────────────────────────────────────────

export function fetchBugs(): Promise<Bug[]> {
  return apiFetch<Bug[]>('/bugs');
}

export function fetchBug(bugId: string): Promise<Bug> {
  return apiFetch<Bug>(`/bugs/${bugId}`);
}

export function updateBug(bugId: string, payload: UpdateBugPayload): Promise<Bug> {
  return apiFetch<Bug>(`/bugs/${bugId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteBug(bugId: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/bugs/${bugId}`, {
    method: 'DELETE',
  });
}

export function getAttachmentUrl(id: string): string {
  const apiKey = getApiKey();
  return `${API_BASE}/attachments/${id}?apiKey=${encodeURIComponent(apiKey)}`;
}
