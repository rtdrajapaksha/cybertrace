// Talks to the CyberTrace backend (backend/ folder).
// Set EXPO_PUBLIC_API_URL in frontend/.env (e.g. http://localhost:4000) to use
// real scans. If it's empty, the app stays in demo mode.
import { supabase } from './supabase';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
export const API_ENABLED = Boolean(API_URL);

// An error whose message is safe to show the user.
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// fetch() with the user's login token. Returns the raw Response.
// Pass an AbortController's `signal` to be able to cancel the request.
export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch {
    if (signal?.aborted) throw new Error('cancelled');
    throw new ApiError(0, 'Couldn’t reach the CyberTrace server. Check your connection and try again.');
  }
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new ApiError(res.status, payload.error || 'Something went wrong on the server. Please try again.');
  }
  return res;
}

export async function apiJson(path, options) {
  const res = await apiRequest(path, options);
  return res.status === 204 ? null : res.json();
}
