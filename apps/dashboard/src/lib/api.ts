import type { Bug, UpdateBugPayload } from '@tracker-0/shared';
import axios from 'axios';
import { useAuthStore } from '../store/auth';

const API_BASE = '/api';

export const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  config => {
    const state = useAuthStore.getState();
    const token = state.token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const apiKey = state.user?.apiKey ?? 'tk0_dev_placeholder_key_12345';
    config.headers['x-api-key'] = apiKey;
    return config;
  },
  (error: unknown) => Promise.reject(error instanceof Error ? error : new Error(String(error))),
);

apiClient.interceptors.response.use(
  response => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      useAuthStore.getState().clearAuth();
    }
    return Promise.reject(error instanceof Error ? error : new Error(String(error)));
  },
);

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// ─── Typed API functions ────────────────────────────────────────────

export async function fetchBugs(): Promise<Bug[]> {
  const { data } = await apiClient.get<Bug[]>('/bugs');
  return data;
}

export async function fetchBug(bugId: string): Promise<Bug> {
  const { data } = await apiClient.get<Bug>(`/bugs/${bugId}`);
  return data;
}

export async function updateBug(bugId: string, payload: UpdateBugPayload): Promise<Bug> {
  const { data } = await apiClient.put<Bug>(`/bugs/${bugId}`, payload);
  return data;
}

export async function deleteBug(bugId: string): Promise<{ message: string }> {
  const { data } = await apiClient.delete<{ message: string }>(`/bugs/${bugId}`);
  return data;
}

/**
 * Fetch an attachment via the `x-api-key` header and return a blob URL.
 * The caller is responsible for revoking the URL when no longer needed
 * (via URL.revokeObjectURL) to avoid memory leaks.
 */
export async function fetchAttachmentBlobUrl(id: string): Promise<string> {
  const state = useAuthStore.getState();
  const token = state.token;
  if (!token) {
    throw new ApiError(401, 'Not authenticated');
  }

  const apiKey = state.user?.apiKey ?? 'tk0_dev_placeholder_key_12345';

  const res = await fetch(`${API_BASE}/attachments/${id}`, {
    headers: { Authorization: `Bearer ${token}`, 'x-api-key': apiKey },
  });

  if (!res.ok) {
    throw new ApiError(res.status, `Failed to load attachment (${String(res.status)})`);
  }

  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
