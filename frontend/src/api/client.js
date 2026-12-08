const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5001";

export const TOKEN_KEY = "atlas_token";

// all API calls go through this
export async function apiFetch(
  path,
  { method = "GET", body, auth = false } = {},
) {
  const headers = { "Content-Type": "application/json" };
  // protected calls token
  if (auth) {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    // fetch is a string
    body: body ? JSON.stringify(body) : undefined,
  });
  //   204 has no body
  const data = res.status === 204 ? null : await res.json().catch(() => null);

  //   expired or invalid
  if (res.status === 401 && auth) {
    localStorage.removeItem(TOKEN_KEY);
    window.dispatchEvent(new Event("auth:expired"));
  }

  if (!res.ok) throw new Error(data?.error || `Request failed(${res.status})`);
  return data;
}
