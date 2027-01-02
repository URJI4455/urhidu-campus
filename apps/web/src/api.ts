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

export function adminBusinessImageUrl(id: string) {
  return `${API}/admin/services/businesses/${encodeURIComponent(id)}/image`;
}
export function adminServiceFileUrl(id: string, kind: string) {
  return `${API}/admin/services/orders/${encodeURIComponent(id)}/files/${encodeURIComponent(kind)}`;
}
export function businessImageUrl(id: string) {
  return `${API}/services/business-image/${encodeURIComponent(id)}`;
}

export function submitServiceOrder<T>(
  data: FormData,
  onProgress: (percent: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API}/services/orders`);
    xhr.withCredentials = true;
    xhr.timeout = DEFAULT_REQUEST_TIMEOUT_MS;
    if (csrfToken) xhr.setRequestHeader("X-CSRF-Token", csrfToken);
    xhr.setRequestHeader(
      "X-Idempotency-Key",
      String(data.get("idempotencyKey")),
    );
    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable)
        onProgress(Math.round((e.loaded / e.total) * 100));
    });
    xhr.addEventListener("load", () => {
      let result: any = {};
      try {
        result = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(result as T);
        return;
      }
      const error = new Error(
        result?.error?.message ?? `Request failed (${xhr.status})`,
      ) as ApiError;
      error.status = xhr.status;
      error.code = result?.error?.code;
      reject(error);
    });
    xhr.addEventListener("error", () =>
      reject(new Error("Upload failed. Please try again.")),
    );
    xhr.addEventListener("timeout", () => reject(new RequestTimeoutError()));
    xhr.send(data);
  });
}
