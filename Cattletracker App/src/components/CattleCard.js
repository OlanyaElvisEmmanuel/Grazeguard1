import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, spacing, typography } from '../theme';
import Card from './Card';
import StatusPill from './StatusPill';

/**
 * CattleCard
 *
 * Full-width card showing one animal. Matches the "My Cattle" screen:
 *  - colored status strip on the left (green = safe, orange = stray warn,
 *    red = critical)
 *  - avatar with optional alert-dot indicator
 *  - name + "ID · Location" meta
 *  - action row (edit + delete)
 *  - status pill + relative "Updated Xm ago" footer
 */
export default function CattleCard({
  cattle,
  onPress,
  onEdit,
  onDelete,
  onAnalytics,
}) {
  const statusColor = resolveStripColor(cattle.status);
  const showAlertDot = cattle.status === 'stray' || cattle.status === 'critical' || cattle.status === 'warning';

  return (
    <Card
      onPress={onPress}
      statusStripColor={statusColor}
      padded={false}
      contentStyle={styles.inner}
    >
      <View style={styles.row}>
        <View style={styles.avatarWrap}>
          {cattle.avatarUri ? (
            <Image source={{ uri: cattle.avatarUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Ionicons name="paw" size={22} color={colors.textMuted} />
            </View>
          )}
          {showAlertDot ? <View style={styles.alertDot} /> : null}
        </View>

        <View style={styles.body}>
          <View style={styles.headingRow}>
            <Text
              style={[typography.headlineSm, styles.name]}
              numberOfLines={1}
            >
              {cattle.name}
            </Text>

            <View style={styles.actions}>
              {onAnalytics ? (
                <Pressable
                  onPress={onAnalytics}
                  hitSlop={6}
                  style={styles.actionBtn}
                >
                  <Ionicons
                    name="bar-chart-outline"
                    size={18}
                    color={colors.textSecondary}
                  />
                </Pressable>
              ) : null}
              {onEdit ? (
                <Pressable
                  onPress={onEdit}
                  hitSlop={6}
                  style={styles.actionBtn}
                >
                  <Ionicons
                    name="pencil-outline"
                    size={18}
                    color={colors.textSecondary}
                  />
                </Pressable>
              ) : null}
              {onDelete ? (
                <Pressable
                  onPress={onDelete}
                  hitSlop={6}
                  style={styles.actionBtn}
                >
                  <Ionicons
                    name="trash-outline"
                    size={18}
                    color={colors.textSecondary}
                  />
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={styles.metaRow}>
            <Ionicons
              name="pricetag-outline"
              size={14}
              color={colors.textSecondary}
              style={styles.metaIcon}
            />
            <Text
              style={[typography.bodyMd, styles.meta]}
              numberOfLines={2}
            >
              ID: {cattle.tagId} · {cattle.location}
            </Text>
          </View>

          <View style={styles.footerRow}>
            <StatusPill status={cattle.status} />
            <Text style={[typography.labelSm, styles.updated]}>
              {cattle.status === 'stray' || cattle.status === 'critical' || cattle.status === 'warning'
                ? 'Alert active'
                : `Updated ${cattle.updatedLabel ?? 'recently'}`}
            </Text>
          </View>
        </View>
      </View>
    </Card>
  );
}

function resolveStripColor(status) {
  switch (status) {
    case 'warning':
      return colors.statusWarning;
    case 'stray':
      return colors.statusStray;
    case 'critical':
      return colors.statusCritical;
    case 'safe':
    default:
      return colors.statusSafe;
  }
}

const styles = StyleSheet.create({
  inner: {
    paddingVertical: spacing.md,
    paddingLeft: spacing.md + 6, // leave room for the status strip
    paddingRight: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  avatarWrap: {
    position: 'relative',
    marginRight: spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surfaceContainerHigh,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.danger,
    borderWidth: 2,
    borderColor: colors.white,
  },
  body: {
    flex: 1,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  name: {
    flex: 1,
    color: colors.textPrimary,
    marginRight: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
  },
  actionBtn: {
    padding: 4,
    marginLeft: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 2,
  },
  metaIcon: {
    marginRight: 4,
    marginTop: 3,
  },
  meta: {
    flex: 1,
    color: colors.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  updated: {
    color: colors.textSecondary,
  },
});
