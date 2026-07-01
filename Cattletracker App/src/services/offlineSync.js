import NetInfo from '@react-native-community/netinfo';
import { syncOfflineQueue } from './api';

/**
 * Initializes the global network listener.
 * Automatically triggers syncOfflineQueue() when the device comes back online.
 *
 * The actual queue read/write/remove logic lives in offlineQueue.js (key:
 * 'csts.sync.mutationQueue'). This file only owns the NetInfo subscription.
 */
export function initOfflineSync() {
  return NetInfo.addEventListener(state => {
    if (state.isConnected && state.isInternetReachable !== false) {
      syncOfflineQueue().catch(() => {});
    }
  });
}
