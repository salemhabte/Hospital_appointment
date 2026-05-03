import { apiClient } from "./httpClient";

function normalizeAuthResponse(response) {
  const payload = response?.data || response;
  return {
    token:
      payload?.token ||
      payload?.accessToken ||
      payload?.data?.token ||
      payload?.data?.accessToken ||
      null,
    user: payload?.user || payload?.data?.user || null,
  };
}

async function loginRequest(credentials) {
  const response = await apiClient.post("/auth/login", credentials);
  return normalizeAuthResponse(response);
}

async function registerRequest(payload) {
  const response = await apiClient.post("/auth/register", payload);
  return normalizeAuthResponse(response);
}

async function getProfileRequest(token) {
  const options = token
    ? { headers: { Authorization: `Bearer ${token}` } }
    : undefined;
  const response = await apiClient.get("/auth/profile", options);
  const payload = response?.data || response;
  return payload?.user || payload;
}

export { getProfileRequest, loginRequest, registerRequest };
