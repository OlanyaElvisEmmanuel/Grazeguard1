import NetInfo from '@react-native-community/netinfo';

let lastOnline = true;

/**
 * @returns {Promise<boolean>}
 */
export async function isOnline() {
  try {
    const s = await NetInfo.fetch();
    const ok =
      s.isConnected === true &&
      (s.isInternetReachable === null || s.isInternetReachable === true);
    lastOnline = ok;
    return ok;
  } catch {
    return true;
  }
}

export function getLastOnlineFlag() {
  return lastOnline;
}

/**
 * @param {(online: boolean) => void} listener
 * @returns {() => void} unsubscribe
 */
export function subscribeNetwork(listener) {
  return NetInfo.addEventListener((s) => {
    const ok =
      s.isConnected === true &&
      (s.isInternetReachable === null || s.isInternetReachable === true);
    lastOnline = ok;
    listener(ok);
  });
}
