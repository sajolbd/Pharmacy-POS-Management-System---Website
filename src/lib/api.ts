import { ApiResponse } from '@/types';

function resolveApiBase(): string {
  // On deployed Vercel site, route via same-origin Next.js rewrite (/api/v1 -> backend)
  // to avoid cross-origin CORS issues and ISP-specific edge IP routing mismatches.
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app')) {
    return '/api/v1';
  }
  const fallback =
    process.env.NODE_ENV === 'production'
      ? '/api/v1'
      : 'http://localhost:5000/api/v1';
  return (process.env.NEXT_PUBLIC_API_URL || fallback).replace(/\/+$/, '');
}

const API_BASE = resolveApiBase();

const ACCESS_KEY = 'pc_access_token';
const REFRESH_KEY = 'pc_refresh_token';
const BRANCH_KEY = 'pc_active_branch';

export class ApiClientError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredTokens() {
  if (typeof window === 'undefined') return { accessToken: null, refreshToken: null };
  return {
    accessToken: localStorage.getItem(ACCESS_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
  };
}

export function setStoredTokens(accessToken: string, refreshToken?: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearStoredTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(BRANCH_KEY);
}

export function getStoredBranchId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(BRANCH_KEY);
}

export function setStoredBranchId(branchId: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(BRANCH_KEY, branchId);
}

let refreshPromise: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        clearStoredTokens();
        return null;
      }
      const json = await res.json();
      if (json?.data?.accessToken) {
        setStoredTokens(json.data.accessToken, json.data.refreshToken);
        return json.data.accessToken as string;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    branchId?: string | null;
    skipAuth?: boolean;
    retry?: boolean;
  } = {}
): Promise<ApiResponse<T>> {
  const { method = 'GET', body, branchId, skipAuth = false, retry = true } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (!skipAuth) {
    const { accessToken } = getStoredTokens();
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }
  }

  const effectiveBranch = branchId !== undefined ? branchId : getStoredBranchId();
  if (effectiveBranch) {
    headers['X-Branch-Id'] = effectiveBranch;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiClientError(
      0,
      'Cannot reach the backend API server. Please check your internet connection or backend Vercel deployment.',
      'NETWORK_ERROR'
    );
  }

  if (res.status === 401 && retry && !skipAuth) {
    const newAccess = await attemptTokenRefresh();
    if (newAccess) {
      return apiRequest<T>(path, { ...options, retry: false });
    }
  }

  const payload = await res.json().catch(() => ({
    success: false,
    error: res.statusText || 'Request failed',
  }));

  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      payload?.error || 'Request failed',
      payload?.code,
      payload?.details
    );
  }

  return payload as ApiResponse<T>;
}

export const api = {
  get: <T>(path: string, branchId?: string | null) =>
    apiRequest<T>(path, { method: 'GET', branchId }),
  post: <T>(path: string, body?: unknown, branchId?: string | null) =>
    apiRequest<T>(path, { method: 'POST', body, branchId }),
  patch: <T>(path: string, body?: unknown, branchId?: string | null) =>
    apiRequest<T>(path, { method: 'PATCH', body, branchId }),
  delete: <T>(path: string, branchId?: string | null) =>
    apiRequest<T>(path, { method: 'DELETE', branchId }),
};
