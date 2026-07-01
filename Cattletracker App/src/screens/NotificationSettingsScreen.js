import React from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Card, Header } from '../components';
import { colors, spacing, typography } from '../theme';

/**
 * Push notification preferences are partially managed by the OS.
 * This screen documents behavior and offers a path to system settings.
 */
export default function NotificationSettingsScreen({ navigation }) {
  const [breach, setBreach] = React.useState(true);
  const [alerts, setAlerts] = React.useState(true);

  const openSystemSettings = () => {
    Linking.openSettings().catch(() => {});
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="GrazeGuard" onBackPress={() => navigation.goBack()} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[typography.headlineLg, styles.title]}>Notifications</Text>
        <Text style={[typography.bodyMd, styles.subtitle]}>
          Boundary breaches and alerts use push notifications when permission is granted.
          Use system settings to enable or disable alerts for this app.
        </Text>

        <Card padded style={styles.card}>
          <RowToggle
            icon="warning-outline"
            label="Geofence alerts"
            description="Notify when cattle leave the pasture boundary."
            value={breach}
            onValueChange={setBreach}
          />
          <View style={styles.divider} />
          <RowToggle
            icon="notifications-outline"
            label="Alert updates"
            description="Notify when new alerts are raised."
            value={alerts}
            onValueChange={setAlerts}
          />
        </Card>

        <Text style={[typography.labelMd, styles.note]}>
          In-app toggles are reminders only until backed by a preferences API. Granting permission happens in iOS / Android settings.
        </Text>

        <Pressable style={styles.cta} onPress={openSystemSettings}>
          <Ionicons name="settings-outline" size={20} color={colors.white} />
          <Text style={[typography.buttonLabel, styles.ctaText]}>
            Open system notification settings
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function RowToggle({ icon, label, description, value, onValueChange }) {
  return (
    <View style={styles.row}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
      <View style={styles.rowText}>
        <Text style={[typography.headlineSm, styles.rowLabel]}>{label}</Text>
        <Text style={[typography.bodyMd, styles.rowDesc]}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.surfaceContainerHigh, true: colors.primary }}
        thumbColor={colors.white}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  title: {
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  card: {
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  rowText: {
    flex: 1,
    marginRight: spacing.sm,
  },
  rowLabel: {
    color: colors.textPrimary,
  },
  rowDesc: {
    color: colors.textSecondary,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  note: {
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 12,
    gap: spacing.sm,
  },
  ctaText: {
    color: colors.white,
  },
});
