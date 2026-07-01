import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY_CATTLE = 'csts.cache.cattleList';
const KEY_ALERTS = 'csts.cache.alertsList';
const KEY_LOC = (cattleId) => `csts.cache.locations_${cattleId}`;
const KEY_FARM_GEOFENCE = 'csts.cache.farmGeofence';

export async function saveCattleCache(data) {
  if (!data) return;
  try {
    await AsyncStorage.setItem(KEY_CATTLE, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export async function getCattleCache() {
  const raw = await AsyncStorage.getItem(KEY_CATTLE);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function saveAlertsCache(data) {
  if (!data) return;
  try {
    await AsyncStorage.setItem(KEY_ALERTS, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export async function getAlertsCache() {
  const raw = await AsyncStorage.getItem(KEY_ALERTS);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function saveLocationCache(cattleId, data) {
  if (!cattleId || !data) return;
  try {
    await AsyncStorage.setItem(KEY_LOC(cattleId), JSON.stringify(data));
  } catch {
    // ignore
  }
}

export async function getLocationCache(cattleId) {
  if (!cattleId) return null;
  const raw = await AsyncStorage.getItem(KEY_LOC(cattleId));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function saveFarmGeofenceCache(data) {
  if (!data) return;
  try {
    await AsyncStorage.setItem(KEY_FARM_GEOFENCE, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export async function getFarmGeofenceCache() {
  const raw = await AsyncStorage.getItem(KEY_FARM_GEOFENCE);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
