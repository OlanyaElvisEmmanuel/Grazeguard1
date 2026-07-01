import React, { useEffect } from 'react';
import * as Notifications from 'expo-notifications';

import { syncOfflineQueue } from '../services/api';
import { registerForPushNotificationsAsync } from '../services/pushRegistration';
import { navigationRef } from '../navigation/navigationRef';
import { subscribeNetwork } from '../services/networkState';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

function navigateFromPushData(data) {
  if (!data || !navigationRef.isReady()) return;
  const screen = data.screen;
  const cattleId = data.cattleId ?? data.cattle_id;
  if (screen === 'Alerts' || screen === 'Map') {
    try {
      navigationRef.navigate('Main', {
        screen,
        params: cattleId != null ? { focusCattleId: Number(cattleId) } : undefined,
      });
    } catch {
      // ignore
    }
  }
}

function registerPushIfSignedIn() {
  registerForPushNotificationsAsync().catch(() => {});
}

/**
 * Push permissions, token registration, offline queue sync on reconnect, notification tap routing.
 */
export default function AppServicesBootstrap() {
  useEffect(() => {
    registerPushIfSignedIn();
    syncOfflineQueue();

    const unsubNet = subscribeNetwork((online) => {
      if (online) {
        syncOfflineQueue();
      }
    });

    const subOpen = Notifications.addNotificationResponseReceivedListener((res) => {
      const data = res.notification.request.content.data || {};
      navigateFromPushData(data);
    });

    return () => {
      unsubNet();
      subOpen.remove();
    };
  }, []);

  return null;
}
