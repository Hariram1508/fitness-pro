const TOKEN_KEY = "fitness_pro_token";
const rawApiBase = (import.meta.env.VITE_API_URL || "").trim().replace(/\/$/, "");
export const API_BASE =
  rawApiBase && !/^https?:\/\//i.test(rawApiBase) ? `https://${rawApiBase}` : rawApiBase;

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, { method = "GET", body, token } = {}) {
  const authToken = token ?? getStoredToken();
  const headers = { "Content-Type": "application/json" };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const url = path.startsWith("http") ? path : `${API_BASE}${path}`;
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const contentType = res.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const data = isJson ? await res.json().catch(() => ({})) : {};

  if (!res.ok) {
    const message =
      data.error ||
      (res.status === 404
        ? "API not found (404). Make sure the backend server is running and VITE_API_URL is set."
        : `Request failed (${res.status})`);
    const error = new Error(message);
    error.status = res.status;
    throw error;
  }

  if (!isJson) {
    throw new Error(
      API_BASE
        ? `Expected JSON from ${API_BASE}, received HTML/text. Check your backend deployment.`
        : "VITE_API_URL is not configured for this deployed frontend (received HTML instead of API JSON)."
    );
  }

  return data;
}
