import type { ApiKey, Bug, GithubRepo, UpdateBugPayload } from '@tracker-0/shared';
import axios from 'axios';
import { db } from './db';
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
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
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
  try {
    const { data } = await apiClient.get<Bug[]>('/bugs');
    // Serialize ObjectId fields to strings before storing in Dexie
    const serialized = data.map(b => ({ ...b, _id: String(b._id) }));
    await db.bugs.bulkPut(serialized);
    return data;
  } catch (err) {
    if (axios.isAxiosError(err) && !err.response) {
      // Network error — serve from cache
      return db.bugs.orderBy('createdAt').reverse().toArray();
    }
    throw err;
  }
}

export async function fetchBug(bugId: string): Promise<Bug> {
  try {
    const { data } = await apiClient.get<Bug>(`/bugs/${bugId}`);
    await db.bugs.put({ ...data, _id: String(data._id) });
    return data;
  } catch (err) {
    if (axios.isAxiosError(err) && !err.response) {
      const cached = await db.bugs.get({ bugId });
      if (cached) return cached;
      throw new ApiError(503, 'This bug is not available offline.');
    }
    throw err;
  }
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

  const res = await fetch(`${API_BASE}/attachments/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new ApiError(res.status, `Failed to load attachment (${String(res.status)})`);
  }

  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

// ─── API Key Management ────────────────────────────────────────────

export async function fetchApiKeys(): Promise<ApiKey[]> {
  const { data } = await apiClient.get<ApiKey[]>('/settings/keys');
  return data;
}

export interface GenerateApiKeyResponse extends ApiKey {
  rawKey: string;
}

export async function generateApiKey(name: string, scopes: string[]): Promise<GenerateApiKeyResponse> {
  const { data } = await apiClient.post<GenerateApiKeyResponse>('/settings/keys/generate', { name, scopes });
  return data;
}

export async function revokeApiKey(id: string): Promise<void> {
  await apiClient.delete(`/settings/keys/${id}`);
}

// ─── Auth Mutations ────────────────────────────────────────────────

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>('/auth/change-password', payload);
  return data;
}

// ─── Project Management ────────────────────────────────────────────

export interface ProjectDetailed {
  _id: string;
  name: string;
  ownerId: string;
  role: 'owner' | 'editor' | 'viewer';
  authorizedDomains: string[];
  createdAt: string;
  members?: { _id: string; userId: string; role: string; name?: string; email: string }[];
}

export async function fetchProjects(): Promise<ProjectDetailed[]> {
  const { data } = await apiClient.get<ProjectDetailed[]>('/projects');
  return data;
}

export async function createProject(payload: { name: string; authorizedDomains?: string[] }): Promise<ProjectDetailed> {
  const { data } = await apiClient.post<ProjectDetailed>('/projects', payload);
  return data;
}

export async function deleteProject(projectId: string): Promise<{ message: string }> {
  const { data } = await apiClient.delete<{ message: string }>(`/projects/${projectId}`);
  return data;
}

export async function fetchProjectDetails(projectId: string): Promise<ProjectDetailed> {
  const { data } = await apiClient.get<ProjectDetailed>(`/projects/${projectId}`);
  return data;
}

export async function inviteMember(
  projectId: string,
  payload: { email: string; role: 'owner' | 'editor' | 'viewer' },
): Promise<{ message: string; template?: string }> {
  const { data } = await apiClient.post<{ message: string; template?: string }>(
    `/projects/${projectId}/members`,
    payload,
  );
  return data;
}

export async function removeMember(projectId: string, memberId: string): Promise<void> {
  await apiClient.delete(`/projects/${projectId}/members/${memberId}`);
}

export async function updateDomains(projectId: string, authorizedDomains: string[]): Promise<void> {
  await apiClient.put(`/projects/${projectId}/domains`, { authorizedDomains });
}

// ─── GitHub Integration ────────────────────────────────────────────

export async function linkGithubToken(token: string): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>('/github/token', { token });
  return data;
}

export async function unlinkGithubToken(): Promise<{ message: string }> {
  const { data } = await apiClient.delete<{ message: string }>('/github/token');
  return data;
}

export async function fetchGithubRepos(): Promise<GithubRepo[]> {
  const { data } = await apiClient.get<GithubRepo[]>('/github/repos');
  return data;
}

export async function createGithubIssue(
  bugId: string,
  repoFullName: string,
): Promise<{ issueUrl: string }> {
  const { data } = await apiClient.post<{ issueUrl: string }>('/github/issues', { bugId, repoFullName });
  return data;
}
