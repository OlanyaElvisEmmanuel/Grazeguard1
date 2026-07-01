import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, radii, spacing, typography } from '../theme';

/**
 * StatusPill - compact colored pill used on cards to show the current
 * monitoring state of a cattle record.
 *
 * Supported statuses: 'safe' | 'stray' | 'critical' | 'new'.
 * Exported individually and consumed by CattleCard / AlertCard.
 */
export const STATUS_CONFIG = {
  safe: {
    label: 'Safe',
    icon: 'checkmark-circle',
    background: colors.secondaryContainer,
    foreground: colors.secondary,
  },
  warning: {
    label: 'Warning',
    icon: 'warning-outline',
    background: '#FFE4C4',
    foreground: colors.warning,
  },
  stray: {
    label: 'Stray',
    icon: 'warning',
    background: colors.errorContainer,
    foreground: colors.danger,
  },
  critical: {
    label: 'Critical',
    icon: 'alert-circle',
    background: colors.errorContainer,
    foreground: colors.danger,
  },
  new: {
    label: 'New',
    icon: null,
    background: colors.errorContainer,
    foreground: colors.danger,
  },
};

export default function StatusPill({ status = 'safe', label, style }) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.safe;

  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: config.background },
        style,
      ]}
    >
      {config.icon ? (
        <Ionicons
          name={config.icon}
          size={14}
          color={config.foreground}
          style={styles.icon}
        />
      ) : null}
      <Text
        style={[
          typography.labelMd,
          styles.label,
          { color: config.foreground },
        ]}
        numberOfLines={1}
      >
        {label ?? config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  icon: {
    marginRight: 4,
  },
  label: {
    textTransform: 'none',
    letterSpacing: 0.2,
    fontSize: 12,
  },
});
