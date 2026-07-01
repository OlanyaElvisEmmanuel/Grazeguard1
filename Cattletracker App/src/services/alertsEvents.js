import { DeviceEventEmitter } from 'react-native';

export const ALERTS_CHANGED_EVENT = 'grazeGuard.alertsChanged';

export function emitAlertsChanged() {
  DeviceEventEmitter.emit(ALERTS_CHANGED_EVENT);
}

