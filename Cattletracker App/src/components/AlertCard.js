import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, spacing, typography } from '../theme';
import Card from './Card';
import StatusPill from './StatusPill';

/**
 * AlertCard
 *
 * Used on the Alerts screen. Variants:
 *  - severity: 'critical' | 'warning' | 'info'
 *    Drives the left status strip and icon color.
 *  - isNew: renders the small "New" pill in the top-right.
 *  - muted: visually de-emphasizes older alerts (lower contrast).
 */
export default function AlertCard({
  title,
  description,
  timestamp,
  severity = 'critical',
  iconName = 'alert-circle',
  isNew = false,
  muted = false,
  onPress,
}) {
  const severityStyle = SEVERITY_MAP[severity] ?? SEVERITY_MAP.critical;

  return (
    <Card
      onPress={onPress}
      statusStripColor={muted ? colors.outlineVariant : severityStyle.strip}
      padded={false}
      contentStyle={styles.inner}
    >
      <View style={styles.row}>
        <View
          style={[
            styles.iconWrap,
            { backgroundColor: severityStyle.iconBg },
            muted && styles.iconWrapMuted,
          ]}
        >
          <Ionicons
            name={iconName}
            size={20}
            color={muted ? colors.textSecondary : severityStyle.iconColor}
          />
        </View>

        <View style={[styles.body, muted && styles.bodyMuted]}>
          <View style={styles.headingRow}>
            <Text
              style={[
                typography.headlineSm,
                styles.title,
                muted && styles.titleMuted,
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
            {isNew ? <StatusPill status="new" /> : null}
          </View>

          {description ? (
            <Text
              style={[typography.bodyMd, styles.description]}
              numberOfLines={3}
            >
              {description}
            </Text>
          ) : null}

          {timestamp ? (
            <View style={styles.timestampRow}>
              <Ionicons
                name="time-outline"
                size={14}
                color={colors.textMuted}
                style={styles.timestampIcon}
              />
              <Text style={[typography.labelSm, styles.timestamp]}>
                {timestamp}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

const SEVERITY_MAP = {
  critical: {
    strip: colors.danger,
    iconBg: colors.errorContainer,
    iconColor: colors.danger,
  },
  warning: {
    strip: colors.warning,
    iconBg: '#FFE4C4',
    iconColor: colors.warning,
  },
  info: {
    strip: colors.primary,
    iconBg: colors.secondaryLight,
    iconColor: colors.primary,
  },
};

const styles = StyleSheet.create({
  inner: {
    paddingVertical: spacing.md,
    paddingLeft: spacing.md + 6,
    paddingRight: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  iconWrapMuted: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  body: {
    flex: 1,
  },
  bodyMuted: {
    opacity: 0.6,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  title: {
    flex: 1,
    color: colors.textPrimary,
    marginRight: spacing.sm,
  },
  titleMuted: {
    color: colors.textSecondary,
  },
  description: {
    color: colors.textSecondary,
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  timestampIcon: {
    marginRight: 4,
  },
  timestamp: {
    color: colors.textMuted,
  },
});
