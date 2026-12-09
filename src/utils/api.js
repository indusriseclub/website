const configuredApiBase =
  typeof document !== "undefined"
    ? document.querySelector('meta[name="indus-api-base"]')?.getAttribute("content")
    : "";

export const DEFAULT_LOCAL_API_URL = "http://127.0.0.1:8000";
const REQUEST_TIMEOUT_MS = 35000;

function normalizeBaseUrl(rawUrl) {
  if (!rawUrl) return "";
  return String(rawUrl)
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api$/i, "");
}

export function getApiBaseUrl() {
  if (typeof window === "undefined") return DEFAULT_LOCAL_API_URL;
  if (window.INDUS_API_BASE_URL) {
    return normalizeBaseUrl(window.INDUS_API_BASE_URL);
  }

  const { protocol, port, hostname } = window.location;
  if (protocol === "file:" || hostname === "localhost" || hostname === "127.0.0.1") {
    if (port === "8000") return "";
    return DEFAULT_LOCAL_API_URL;
  }

  const isDevServer = ["5500", "3000", "5173", "4173"].includes(port);
  if (isDevServer) return DEFAULT_LOCAL_API_URL;

  const configuredBase = normalizeBaseUrl(configuredApiBase);
  if (!configuredBase) return "";
  try {
    if (new URL(configuredBase, window.location.origin).origin === window.location.origin) {
      return "";
    }
  } catch {
    return configuredBase;
  }
  return configuredBase;
}

export function resolveMediaUrl(url) {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:") || url.startsWith("blob:")) {
    return url;
  }
  const base = getApiBaseUrl();
  if (url.startsWith("/uploads/")) {
    return `${base}${url}`;
  }
  if (url.startsWith("/")) {
    return url.slice(1);
  }
  return url;
}

async function apiRequest(path, options = {}) {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), options.timeoutMs || REQUEST_TIMEOUT_MS)
    : null;

  let response;
  try {
    response = await fetch(`${base}${normalizedPath}`, {
      ...options,
      headers,
      signal: options.signal || controller?.signal
    });
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new Error("The server took too long to respond (it may be waking up). Please try again.");
    }
    throw new Error("Unable to reach the INDUS RISE backend server. Please verify the API is running and try again.");
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    let message =
      response.status === 502 || response.status === 503 || response.status === 504
        ? "The backend service or database is waking up or temporarily unavailable. Please try again in a few seconds."
        : `Request failed (${response.status})`;
    if (payload && typeof payload.detail === "string") {
      message = payload.detail;
    } else if (payload && Array.isArray(payload.detail) && payload.detail.length) {
      message = payload.detail
        .map((err) => {
          const field = Array.isArray(err.loc) ? err.loc[err.loc.length - 1] : null;
          const text = err.msg || "Invalid input";
          return field && field !== "body" ? `${field}: ${text}` : text;
        })
        .join("; ");
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }
  return payload;
}

export async function fetchPublishedEvents() {
  return apiRequest("/api/events?limit=100");
}

export async function fetchEventPhotos(eventId) {
  return apiRequest(`/api/events/${eventId}/photos`);
}

export async function fetchTeamMembers() {
  return apiRequest("/api/team?limit=200");
}

export async function submitMembershipApplication(payload) {
  return apiRequest("/api/membership", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function submitContactSubmission(payload) {
  return apiRequest("/api/contact", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
