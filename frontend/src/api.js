export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api/v1";

export async function api(path, options = {}) {
  const token = localStorage.getItem("ga_token");
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  if (response.status === 401) {
    localStorage.removeItem("ga_token");
    localStorage.removeItem("ga_user");
    window.location.href = "/login";
  }

  const payload = await response.json().catch(() => ({
    error: { code: "INVALID_RESPONSE", message: "The warehouse returned an unreadable response.", details: [] },
  }));
  if (!response.ok) {
    const error = new Error(payload.error?.message || "Request failed");
    error.code = payload.error?.code;
    error.details = payload.error?.details || [];
    error.status = response.status;
    error.replay = response.headers.get("Idempotent-Replay") === "true";
    throw error;
  }
  return payload;
}
