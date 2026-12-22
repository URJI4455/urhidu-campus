import { RequestTimeoutError } from "./shared/ux/errors";

const API =
  import.meta.env.VITE_API_BASE ??
  (import.meta.env.DEV
    ? "http://localhost:3000/api/v1"
    : "https://api.campus.urhidu.com/api/v1");
let csrfToken = "";
export type ApiError = Error & {
  status?: number;
  code?: string;
  fields?: string[];
  requestId?: string;
};
export const DEFAULT_REQUEST_TIMEOUT_MS = 60_000;
export async function api<T = any>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  if (
    ["POST", "PUT", "PATCH", "DELETE"].includes(
      (options.method ?? "GET").toUpperCase(),
    ) &&
    csrfToken
  )
    headers.set("X-CSRF-Token", csrfToken);
  const {
    timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
    signal,
    ...request
  } = options;
  const controller = new AbortController();
  let timedOut = false;
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const response = await fetch(`${API}${path}`, {
      ...request,
      headers,
      credentials: "include",
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (timedOut) throw new RequestTimeoutError();
    if (!response.ok) {
      const err = new Error(
        data?.error?.message ?? `Request failed (${response.status})`,
      ) as ApiError;
      err.status = response.status;
      err.code = data?.error?.code;
      err.fields = data?.error?.fields;
      err.requestId = data?.error?.requestId;
      throw err;
    }
    return data as T;
  } catch (error) {
    if (timedOut) throw new RequestTimeoutError();
    throw error;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
export function setCsrf(value: string) {
  csrfToken = value;
}
export async function refreshCsrf() {
  try {
    const data = await api<{ csrfToken: string }>("/auth/csrf");
    csrfToken = data.csrfToken;
  } catch {
    csrfToken = "";
  }
}
export function imageUrl(id: string) {
  return `${API}/media/${encodeURIComponent(id)}`;
}
export async function fetchImage(id: string): Promise<Blob> {
  const response = await fetch(imageUrl(id), { credentials: "include" });
  if (!response.ok) throw new Error("Image could not be loaded.");
  return response.blob();
}
