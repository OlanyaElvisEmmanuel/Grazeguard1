import { postAction, ApiError } from "./apiCore";
import { getSession } from "./session";
import { isOnline } from "./networkState";
import { enqueueMutation, readQueue, removeFromQueue } from "./offlineQueue";
import {
  saveCattleCache,
  getCattleCache,
  saveAlertsCache,
  getAlertsCache,
  saveLocationCache,
  getLocationCache,
  saveFarmGeofenceCache,
  getFarmGeofenceCache,
} from "./dataCache";

export { BASE_URL, ApiError, postAction } from "./apiCore";

// IMPORTANT: Production rule — never fabricate/demo data.
// All data must come from the real database/API only.
const ENABLE_BACKEND_SIMULATION = false;

let syncInProgress = false;
let syncListeners = [];

function notifySyncState() {
  syncListeners.forEach((fn) => {
    try {
      fn(syncInProgress);
    } catch {
      // ignore
    }
  });
}

/**
 * @param {(syncing: boolean) => void} fn
 * @returns {() => void}
 */
export function subscribeSyncStatus(fn) {
  syncListeners.push(fn);
  return () => {
    syncListeners = syncListeners.filter((f) => f !== fn);
  };
}

export async function withActor(base = {}) {
  // We now use Authorization headers with a secure token.
  // actor_user_id is no longer injected into payloads.
  return { ...base };
}

export async function syncOfflineQueue() {
  if (syncInProgress) return { processed: 0, pending: 0 };
  const online = await isOnline();
  if (!online) {
    return { processed: 0, pending: (await readQueue()).length };
  }
  const list = await readQueue();
  if (!list.length) {
    return { processed: 0, pending: 0 };
  }
  syncInProgress = true;
  notifySyncState();
  let processed = 0;
  try {
    for (const op of list) {
      if (op.type === "createCattle") {
        await postAction("createCattle", await withActor(op.payload));
      } else if (op.type === "updateCattle") {
        await postAction("updateCattle", await withActor(op.payload));
      } else if (op.type === "deleteCattle") {
        await postAction("deleteCattle", await withActor(op.payload));
      } else if (op.type === "setGeofence") {
        await postAction("setGeofence", await withActor(op.payload));
      } else if (op.type === "setGeofencePolygon") {
        await postAction("setGeofencePolygon", await withActor(op.payload));
      } else if (op.type === "setFarmGeofencePolygon") {
        await postAction("setFarmGeofencePolygon", await withActor(op.payload));
      } else if (op.type === "assignCase") {
        await postAction("assignCase", await withActor(op.payload));
      } else if (op.type === "resolveCase") {
        await postAction("resolveCase", await withActor(op.payload));
      } else if (op.type === "deleteAlert") {
        await postAction("deleteAlert", await withActor(op.payload));
      } else if (op.type === "clearAlerts") {
        await postAction("clearAlerts", await withActor(op.payload));
      } else if (op.type === "addCaseUpdate") {
        await postAction("addCaseUpdate", await withActor(op.payload));
      } else if (op.type === "registerPushToken") {
        await postAction("registerPushToken", await withActor(op.payload));
      } else if (op.type === "updateUser") {
        await postAction("updateUser", await withActor(op.payload));
      } else if (op.type === "setUserStatus") {
        await postAction("setUserStatus", await withActor(op.payload));
      } else if (op.type === "changePassword") {
        await postAction("changePassword", await withActor(op.payload));
      } else {
        // Unknown op type: drop it so it doesn't block the entire queue forever.
        await removeFromQueue(op.id);
        processed += 1;
        continue;
      }
      await removeFromQueue(op.id);
      processed += 1;
    }
  } catch (e) {
    // keep queue; retry later
  } finally {
    syncInProgress = false;
    notifySyncState();
  }
  return { processed, pending: (await readQueue()).length };
}

export function getIsSyncing() {
  return syncInProgress;
}

// Simulation APIs intentionally disabled in production builds.

export async function login(email, password) {
  return postAction("login", { email, password });
}

export async function logout() {
  return postAction("logout", await withActor());
}

export async function createUser({
  name,
  phone,
  email,
  password,
  role = "farmer",
  farm_name,
  herdsman_phone,
}) {
  return postAction("createUser", { name, phone, email, password, role, farm_name, herdsman_phone });
}

export async function getUsers() {
  return postAction("getUsers", await withActor());
}

export async function getFarms() {
  return postAction("getFarms", await withActor());
}

export async function getUser({ user_id }) {
  return postAction("getUser", await withActor({ user_id }));
}

export async function getCattle() {
  const online = await isOnline();
  if (!online) {
    const cached = await getCattleCache();
    if (cached) {
      return {
        status: "success",
        message: "cache",
        data: cached,
        _offline: true,
      };
    }
    throw new ApiError("Offline. Connect once to load cattle, or add items when back online.");
  }
  const res = await postAction("getCattle", await withActor());
  if (res?.data) {
    if (__DEV__) {
      console.log('[API] getCattle received data from server:', JSON.stringify(res.data, null, 2));
    }
    await saveCattleCache(res.data);
  }
  return res;
}

export async function createCattle({
  name,
  device_id,
  owner_id,
  breed,
  date_of_birth,
  weight_kg,
  gender,
  notes,
}) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "createCattle",
      payload: { name, device_id, owner_id, breed, date_of_birth, weight_kg, gender, notes },
    });
    return {
      status: "success",
      message: "Queued; will sync when you are back online.",
      data: { _queued: true, name, device_id, owner_id, breed, date_of_birth, weight_kg, gender, notes },
    };
  }
  return postAction(
    "createCattle",
    await withActor({ name, device_id, owner_id, breed, date_of_birth, weight_kg, gender, notes })
  );
}

export async function updateCattle({
  cattle_id,
  name,
  device_id,
  breed,
  date_of_birth,
  weight_kg,
  gender,
  notes,
}) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "updateCattle",
      payload: { cattle_id, name, device_id, breed, date_of_birth, weight_kg, gender, notes },
    });
    return {
      status: "success",
      message: "Queued; will sync when you are back online.",
      data: { _queued: true, cattle_id, name, device_id, breed, date_of_birth, weight_kg, gender, notes },
    };
  }
  return postAction(
    "updateCattle",
    await withActor({ cattle_id, name, device_id, breed, date_of_birth, weight_kg, gender, notes })
  );
}

export async function deleteCattle({ cattle_id }) {
  if (!(await isOnline())) {
    await enqueueMutation({ type: "deleteCattle", payload: { cattle_id } });
    return {
      status: "success",
      message: "Queued; will sync when you are back online.",
      data: { _queued: true, cattle_id },
    };
  }
  return postAction("deleteCattle", await withActor({ cattle_id }));
}

export async function getAlerts() {
  const online = await isOnline();
  if (!online) {
    const cached = await getAlertsCache();
    if (cached) {
      return {
        status: "success",
        message: "cache",
        data: cached,
        _offline: true,
      };
    }
    throw new ApiError("Offline. No cached alerts yet.");
  }

  const res = await postAction("getAlerts", await withActor());
  if (res?.data) {
    await saveAlertsCache(res.data);
  }
  return res;
}

export async function getAlertsUnreadCount() {
  // Database-backed count. If offline, don't guess.
  if (!(await isOnline())) {
    return { status: "success", message: "offline", data: { unread: 0 }, _offline: true };
  }
  return postAction("getAlertsUnreadCount", await withActor());
}

export async function updateUser({ user_id, name, phone, farm_name, herdsman_phone }) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "updateUser",
      payload: { user_id, name, phone, farm_name, herdsman_phone },
      dedupeKey: `updateUser:${user_id}:${String(name ?? "")}:${String(phone ?? "")}:${String(farm_name ?? "")}`,
    });
    return {
      status: "success",
      message: "Queued; will sync when you are back online.",
      data: { _queued: true, user_id, name, phone, farm_name, herdsman_phone },
    };
  }
  return postAction("updateUser", await withActor({ user_id, name, phone, farm_name, herdsman_phone }));
}

export async function changePassword({ current_password, new_password }) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "changePassword",
      payload: { current_password, new_password },
      dedupeKey: `changePassword:${String(current_password ?? "").length}:${String(new_password ?? "").length}`,
    });
    return {
      status: "success",
      message: "Queued; will sync when you are back online.",
      data: { _queued: true },
    };
  }
  return postAction("changePassword", await withActor({ current_password, new_password }));
}

export async function uploadAvatar({ action, image_base64, mime }) {
  if (!(await isOnline())) {
    throw new ApiError("Offline. Connect to upload your profile photo.");
  }
  return postAction("uploadAvatar", await withActor({ action, image_base64, mime }));
}

export async function deleteUser({ user_id }) {
  return postAction("deleteUser", await withActor({ user_id }));
}

export async function deleteOwnAccount({ password }) {
  if (!(await isOnline())) {
    throw new ApiError("Offline. Connect to delete your account.");
  }
  return postAction("deleteOwnAccount", await withActor({ password }));
}

export async function setUserStatus({ user_id, status }) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "setUserStatus",
      payload: { user_id, status },
      dedupeKey: `setUserStatus:${user_id}:${String(status ?? "")}`,
    });
    return {
      status: "success",
      message: "Queued; will sync when you are back online.",
      data: { _queued: true, user_id, status },
    };
  }
  return postAction("setUserStatus", await withActor({ user_id, status }));
}

export async function assignCase({ alert_id, assigned_user_id, assigned_by }) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "assignCase",
      payload: { alert_id, assigned_user_id, assigned_by },
      dedupeKey: `assignCase:${alert_id}:${assigned_user_id}`,
    });
    return {
      status: "success",
      message: "Queued; will sync when you are back online.",
      data: { _queued: true, alert_id, assigned_user_id, assigned_by },
    };
  }
  return postAction("assignCase", await withActor({ alert_id, assigned_user_id, assigned_by }));
}

export async function addCaseUpdate({ alert_id, user_id, message }) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "addCaseUpdate",
      payload: { alert_id, user_id, message },
      dedupeKey: `addCaseUpdate:${alert_id}:${user_id}:${String(message ?? "")}`,
    });
    return {
      status: "success",
      message: "Queued; will sync when you are back online.",
      data: { _queued: true, alert_id, user_id, message },
    };
  }
  return postAction("addCaseUpdate", await withActor({ alert_id, user_id, message }));
}

export async function resolveCase({ alert_id }) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "resolveCase",
      payload: { alert_id },
      dedupeKey: `resolveCase:${alert_id}`,
    });
    return {
      status: "success",
      message: "Queued; will sync when you are back online.",
      data: { _queued: true, alert_id },
    };
  }
  return postAction("resolveCase", await withActor({ alert_id }));
}

export async function deleteAlert({ alert_id }) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "deleteAlert",
      payload: { alert_id },
      dedupeKey: `deleteAlert:${alert_id}`,
    });
    return {
      status: "success",
      message: "Queued; will sync when you are back online.",
      data: { _queued: true, alert_id },
    };
  }
  return postAction("deleteAlert", await withActor({ alert_id }));
}

export async function clearAlerts() {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "clearAlerts",
      payload: {},
      dedupeKey: "clearAlerts",
    });
    return {
      status: "success",
      message: "Queued; will sync when you are back online.",
      data: { _queued: true },
    };
  }
  return postAction("clearAlerts", await withActor());
}

export async function getLocations(cattle_id) {
  const online = await isOnline();
  if (!online) {
    const c = await getLocationCache(cattle_id);
    if (c) {
      return { status: "success", data: c, _offline: true };
    }
    return { status: "success", data: [], _offline: true };
  }
  const res = await postAction("getLocations", await withActor({ cattle_id }));
  if (res?.data) {
    await saveLocationCache(cattle_id, res.data);
  }
  return res;
}

export async function saveLocation({ device_id, cattle_id, latitude, longitude }) {
  return postAction(
    "saveLocation",
    await withActor({ device_id, cattle_id, latitude, longitude })
  );
}

export async function getGeofence({ cattle_id }) {
  return postAction("getGeofence", await withActor({ cattle_id }));
}

export async function getFarmGeofence({ owner_id } = {}) {
  const online = await isOnline();
  if (!online) {
    const cached = await getFarmGeofenceCache();
    if (cached) {
      return { status: "success", data: cached, _offline: true };
    }
    return { status: "success", data: null, _offline: true };
  }
  const res = await postAction("getFarmGeofence", await withActor({ owner_id }));
  if (res?.data) {
    await saveFarmGeofenceCache(res.data);
  }
  return res;
}

export async function setGeofence({ cattle_id, center_lat, center_lng, radius }) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "setGeofence",
      payload: { cattle_id, center_lat, center_lng, radius },
      dedupeKey: `setGeofence:${cattle_id}:${center_lat}:${center_lng}:${radius}`,
    });
    return { status: "success", message: "Queued; will sync when online.", data: { _queued: true } };
  }
  return postAction("setGeofence", await withActor({ cattle_id, center_lat, center_lng, radius }));
}

export async function setGeofencePolygon({ cattle_id, coordinates, shape_type, shape_meta }) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "setGeofencePolygon",
      payload: { cattle_id, coordinates, shape_type, shape_meta },
      dedupeKey: `setGeofencePolygon:${cattle_id}:${JSON.stringify(coordinates ?? [])}`,
    });
    return { status: "success", message: "Queued; will sync when online.", data: { _queued: true } };
  }
  return postAction("setGeofencePolygon", await withActor({ cattle_id, coordinates, shape_type, shape_meta }));
}

export async function setFarmGeofencePolygon({ owner_id, coordinates, shape_type, shape_meta }) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "setFarmGeofencePolygon",
      payload: { owner_id, coordinates, shape_type, shape_meta },
      dedupeKey: `setFarmGeofencePolygon:${owner_id ?? "me"}:${JSON.stringify(coordinates ?? [])}`,
    });
    return { status: "success", message: "Queued; will sync when online.", data: { _queued: true } };
  }
  return postAction("setFarmGeofencePolygon", await withActor({ owner_id, coordinates, shape_type, shape_meta }));
}

export async function forgotPassword({ email, new_password }) {
  return postAction("forgotPassword", { email, new_password });
}

export async function registerPushToken({ user_id, token, platform }) {
  if (!(await isOnline())) {
    await enqueueMutation({
      type: "registerPushToken",
      payload: { user_id, token, platform },
      dedupeKey: `registerPushToken:${user_id}:${String(token ?? "")}`,
    });
    return { status: "success", message: "Queued; will sync when online.", data: { _queued: true } };
  }
  return postAction("registerPushToken", await withActor({ user_id, token, platform }));
}

export async function getRecentActivity({ limit = 15 } = {}) {
  return postAction("getRecentActivity", await withActor({ limit }));
}

export async function getAnalytics() {
  return postAction("getAnalytics", await withActor());
}

// ================= GPS TRACKING / DEVICE MANAGEMENT =================

export async function getTrackingMode() {
  return postAction("getTrackingMode", await withActor());
}

export async function setTrackingMode({ mode }) {
  return postAction("setTrackingMode", await withActor({ mode }));
}

export async function getUpdateInterval() {
  return postAction("getUpdateInterval", await withActor());
}

export async function setUpdateInterval({ seconds }) {
  return postAction("setUpdateInterval", await withActor({ seconds }));
}

export async function registerDeviceKey({ device_id, api_key }) {
  return postAction("registerDeviceKey", await withActor({ device_id, api_key }));
}

export async function getWarningBuffer() {
  return postAction("getWarningBuffer", await withActor());
}

export async function setWarningBuffer({ distance_m }) {
  return postAction("setWarningBuffer", await withActor({ distance_m }));
}

export async function getDeviceKeys() {
  return postAction("getDeviceKeys", await withActor());
}

export async function deleteDeviceKey({ id }) {
  return postAction("deleteDeviceKey", await withActor({ id }));
}

export async function getDeviceHealth() {
  return postAction("getDeviceHealth", await withActor());
}

export async function getDeviceStatus({ device_id }) {
  return postAction("getDeviceStatus", await withActor({ device_id }));
}

export async function checkDeviceHealth() {
  return postAction("checkDeviceHealth", await withActor());
}

export { ENABLE_BACKEND_SIMULATION };
