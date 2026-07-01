import Constants from "expo-constants";
import { Platform } from "react-native";
import * as Device from "expo-device";

const SUFFIX = "/scstds/api.php";

let warnedNoLanUrl = false;

function extractHostFromHostPort(s) {
  if (!s) return null;
  if (s.startsWith("[")) {
    const m = s.match(/^\[([^\]]+)\](?::\d+)?/);
    return m ? m[1] : null;
  }
  const idx = s.lastIndexOf(":");
  if (idx > 0) {
    const maybePort = s.slice(idx + 1);
    if (/^\d+$/.test(maybePort)) {
      return s.slice(0, idx);
    }
  }
  return s;
}

/**
 * In Expo Go on a LAN, `hostUri` is usually the dev machine (same host as XAMPP).
 * Does not apply to tunnel / cloud dev URLs.
 */
function baseUrlFromExpoHostUri() {
  let raw = Constants.expoConfig?.hostUri;
  if (typeof raw !== "string" || !raw.trim()) {
    const m2 = Constants.manifest2;
    const extra = m2 && typeof m2 === "object" ? m2.extra : null;
    const client = extra?.expoClient;
    if (client && typeof client.hostUri === "string") {
      raw = client.hostUri;
    }
  }
  if (typeof raw !== "string" || !raw.trim()) {
    return null;
  }
  const noScheme = raw.replace(/^exp:\/\//, "").replace(/^https?:\/\//, "");
  const hostPart = (noScheme.split("/")[0] || noScheme).trim();
  const host = extractHostFromHostPort(hostPart);
  if (!host || host === "localhost" || host === "127.0.0.1") {
    return null;
  }
  return `http://${host}${SUFFIX}`;
}

function envOverrideUrl() {
  const e = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (typeof e !== "string" || !e.trim()) {
    return null;
  }
  const u = e.trim();
  if (u.includes("api.php")) {
    return u;
  }
  return u.replace(/\/$/, "") + SUFFIX;
}

function defaultSimDevUrl() {
  if (Platform.OS === "android" && !Device.isDevice) {
    return `http://10.0.2.2${SUFFIX}`;
  }
  return `http://localhost${SUFFIX}`;
}

/**
 * XAMPP API URL. Resolution order:
 * 1) `expo.extra.apiBaseUrl` (app.config.js / app.json) or `EXPO_PUBLIC_API_BASE_URL` in `.env`
 * 2) Physical device: Metro / Expo `hostUri` → same LAN IP as the PC (Expo Go on Wi‑Fi)
 * 3) Android emulator: 10.0.2.2; iOS Simulator / local web: localhost
 */
export function getApiBaseUrl() {
  const extra = Constants.expoConfig?.extra?.apiBaseUrl;
  if (typeof extra === "string" && extra.trim().length > 0) {
    const u = extra.trim();
    if (u.includes("api.php")) {
      return u;
    }
    return u.replace(/\/$/, "") + SUFFIX;
  }

  const fromEnv = envOverrideUrl();
  if (fromEnv) {
    return fromEnv;
  }

  if (Device.isDevice) {
    const fromExpo = baseUrlFromExpoHostUri();
    if (fromExpo) {
      return fromExpo;
    }
  }

  const fallback = defaultSimDevUrl();
  if (
    __DEV__ &&
    Device.isDevice &&
    !warnedNoLanUrl &&
    (fallback.includes("localhost") || fallback.includes("10.0.2.2"))
  ) {
    warnedNoLanUrl = true;
    // eslint-disable-next-line no-console
    console.warn(
      "[Cattletracker] Set EXPO_PUBLIC_API_BASE_URL or expo.extra.apiBaseUrl to " +
        "http://<your-PC-LAN-IP>/scstds/api.php. Tunnel mode cannot reach local XAMPP."
    );
  }

  // Safety net: in a production APK on a real device we should NEVER reach this
  // point — it means Constants.expoConfig.extra.apiBaseUrl was not embedded at
  // build time. Return the known production URL rather than silently using
  // localhost (which is unreachable on a phone).
  if (!__DEV__ && Device.isDevice) {
    return "https://grazeguard.xyz/api/api.php";
  }

  return fallback;
}

export const API_BASE_URL = getApiBaseUrl();
