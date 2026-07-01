import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { subscribeSyncStatus } from '../services/api';
import { subscribeNetwork } from '../services/networkState';
import { colors, spacing, typography, radii, shadows } from '../theme';

/**
 * Shows when there is no connectivity or when the offline mutation queue is syncing.
 */
export default function OfflineStatusBar() {
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const u1 = subscribeNetwork(setOnline);
    const u2 = subscribeSyncStatus(setSyncing);
    return () => {
      u1();
      u2();
    };
  }, []);

  const insets = useSafeAreaInsets();

  if (online && !syncing) {
    return null;
  }

  return (
    <View style={[styles.container, { top: Math.max(insets.top + spacing.sm, spacing.xl) }]} pointerEvents="none">
      <View
        style={[
          styles.pill,
          { backgroundColor: online ? colors.secondary : colors.warning },
        ]}
      >
        {syncing ? (
          <>
            <ActivityIndicator size="small" color={colors.white} style={{ marginRight: spacing.xs }} />
            <Text style={[typography.labelSm, styles.text]}>Syncing…</Text>
          </>
        ) : (
          <>
            <Ionicons name="cloud-offline" size={14} color={colors.white} style={{ marginRight: spacing.xs }} />
            <Text style={[typography.labelSm, styles.text]}>Offline mode</Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    ...shadows.sm,
  },
  text: {
    color: colors.white,
    textTransform: 'none',
    letterSpacing: 0.2,
  },
});
