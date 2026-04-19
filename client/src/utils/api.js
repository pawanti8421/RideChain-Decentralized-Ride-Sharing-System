/**
 * API Utility
 * Centralized HTTP client that handles auth headers and error parsing.
 */

const BASE_URL = process.env.REACT_APP_API_URL || "/api";

async function request(method, path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();

  if (!res.ok) {
    const message =
      data?.error ||
      (data?.errors && data.errors[0]?.msg) ||
      "Something went wrong";
    throw new Error(message);
  }

  return data;
}

export const api = {
  get:    (path, token)              => request("GET",    path, null, token),
  post:   (path, body, token)        => request("POST",   path, body, token),
  patch:  (path, body, token)        => request("PATCH",  path, body, token),
  put:    (path, body, token)        => request("PUT",    path, body, token),
  delete: (path, token)              => request("DELETE", path, null, token),
};
