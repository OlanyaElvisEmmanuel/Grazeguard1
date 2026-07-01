import { getApiBaseUrl } from "../config/apiConfig";
import { getSession } from "./session";

class ApiError extends Error {
  constructor(message, statusCode = 0, payload = null) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.payload = payload;
  }
}

async function postAction(action, payload = {}, options = {}) {
  const useFormData = options.useFormData ?? false;
  const timeoutMs = options.timeoutMs ?? 15000;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let body;
    let headers = {};

    const session = await getSession();
    if (session?.auth_token) {
      headers["Authorization"] = `Bearer ${session.auth_token}`;
    }

    if (useFormData) {
      const formData = new FormData();
      formData.append("action", action);
      Object.entries(payload).forEach(([key, value]) => {
        if (value === undefined || value === null) return;
        if (Array.isArray(value) || (typeof value === "object" && value !== null)) {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, String(value));
        }
      });
      body = formData;
    } else {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify({ action, ...payload });
    }

    const response = await fetch(getApiBaseUrl(), {
      method: "POST",
      headers,
      body,
      signal: controller.signal,
    });

    let data;
    try {
      data = await response.json();
    } catch {
      throw new ApiError("Invalid server response format.", response.status);
    }

    if (!response.ok) {
      throw new ApiError(
        data?.message || "Server returned an error.",
        response.status,
        data
      );
    }

    if (data?.status !== "success") {
      throw new ApiError(data?.message || "Request failed.", response.status, data);
    }

    return data;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new ApiError("Request timed out. Please try again.");
    }
    if (error instanceof ApiError) {
      throw error;
    }
    const hint = (typeof __DEV__ !== 'undefined' && __DEV__)
      ? ` (${String(error?.message || error || "unknown")})`
      : "";
    throw new ApiError(
      `Network error: cannot reach the API.${hint} ` +
        "On a phone, use the same Wi‑Fi as the PC, then set EXPO_PUBLIC_API_BASE_URL " +
        "or expo.extra.apiBaseUrl to http://<PC-LAN-IP>/scstds/api.php. " +
        "Emulator: Android uses 10.0.2.2, iOS Simulator uses localhost."
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export { ApiError, postAction, getApiBaseUrl };
export const API_BASE_URL = getApiBaseUrl();
export const BASE_URL = getApiBaseUrl();

export function getImageUrl(path) {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) return path;
  const base = getApiBaseUrl();
  const hostMatch = base.match(/^(https?:\/\/[^\/]+)/);
  const host = hostMatch ? hostMatch[1] : "";
  if (path.startsWith("/")) {
    return host + path;
  }
  return base.replace("/api.php", "/") + path;
}

