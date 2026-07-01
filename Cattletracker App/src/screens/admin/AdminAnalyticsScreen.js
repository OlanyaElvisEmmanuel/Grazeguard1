import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PieChart } from 'react-native-chart-kit';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Card, Header, ScreenHeader } from '../../components';
import { getAnalytics } from '../../services/api';
import { colors, radii, shadows, spacing, typography } from '../../theme';

const screenW = Dimensions.get('window').width;

export default function AdminAnalyticsScreen({ navigation }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [avatarUri, setAvatarUri] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { getSession } = require('../../services/session');
      const s = await getSession();
      setAvatarUri(s?.avatarUri ?? null);
      const res = await getAnalytics();
      setData(res?.data ?? null);
    } catch (e) {
      setError(e.message || 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const safe = data?.safe_count ?? 0;
  const stray = data?.stray_count ?? 0;
  const totalC = data?.total_cattle ?? 0;
  const pieData = [
    {
      name: 'Safe',
      population: safe,
      color: colors.statusSafe,
      legendFontColor: colors.textPrimary,
    },
    {
      name: 'Stray',
      population: stray,
      color: colors.statusStray,
      legendFontColor: colors.textPrimary,
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard"
        avatarUri={avatarUri}
        onMenuPress={() => navigation.toggleDrawer()}
      />

      <ScrollView showsVerticalScrollIndicator={false}>
        <ScreenHeader
          title="Analytics"
          subtitle="Operational summary from live data."
        />

        <View style={styles.scroll}>

        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[typography.bodyMd, { marginTop: spacing.sm, color: colors.textSecondary }]}>
              Loading…
            </Text>
          </View>
        ) : null}
        {error ? (
          <Text style={[typography.bodyMd, styles.err]}>{error}</Text>
        ) : null}

        {!loading && !error && data ? (
          <>
            <View style={styles.row}>
              <StatBox
                label="Total cattle"
                value={String(data.total_cattle ?? 0)}
                icon="paw"
                tone="primary"
              />
              <StatBox
                label="Active alerts"
                value={String(data.active_alerts ?? 0)}
                icon="notifications"
                tone="warning"
              />
            </View>
            <View style={styles.row}>
              <StatBox
                label="Avg speed (m/s)"
                value={String(data.avg_movement_mps ?? 0)}
                icon="swap-horizontal"
                tone="primary"
              />
              <StatBox
                label="Time in pasture (est.)"
                value={
                  data.time_inside_geofence_pct == null
                    ? '—'
                    : `${data.time_inside_geofence_pct}%`
                }
                icon="time"
                tone="primary"
              />
            </View>

            <Card padded style={styles.chartCard}>
              <Text style={[typography.headlineSm, styles.sectionTitle]}>
                Safe vs stray
              </Text>
              {safe + stray > 0 ? (
                <PieChart
                  data={pieData}
                  width={screenW - spacing.lg * 4}
                  height={200}
                  chartConfig={{ color: (opacity = 1) => `rgba(46, 125, 50, ${opacity})` }}
                  accessor="population"
                  backgroundColor="transparent"
                  paddingLeft="0"
                  absolute
                />
              ) : (
                <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
                  No classified cattle yet.
                </Text>
              )}
            </Card>
          </>
        ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatBox({ label, value, icon, tone }) {
  return (
    <View
      style={[
        styles.stat,
        { borderLeftColor: tone === 'warning' ? colors.warning : colors.primary },
        shadows.level1,
      ]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={tone === 'warning' ? colors.warning : colors.primary}
        style={styles.statIcon}
      />
      <Text style={[typography.labelSm, styles.statLabel]}>{label}</Text>
      <Text style={[typography.headlineSm, styles.statValue]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.appBackground },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  title: { color: colors.textPrimary, marginBottom: spacing.xs },
  sub: { color: colors.textSecondary, marginBottom: spacing.lg },
  row: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    justifyContent: 'space-between',
  },
  stat: {
    width: '48%',
    backgroundColor: colors.cardBackground,
    borderRadius: radii.md,
    borderLeftWidth: 4,
    padding: spacing.md,
  },
  statIcon: { marginBottom: spacing.xs },
  statLabel: { color: colors.textSecondary, textTransform: 'none' },
  statValue: { color: colors.textPrimary, marginTop: spacing.xs },
  chartCard: { marginTop: spacing.sm },
  sectionTitle: { marginBottom: spacing.md, color: colors.textPrimary },
  centered: { paddingVertical: spacing.xl, alignItems: 'center' },
  err: { color: colors.danger, marginBottom: spacing.md },
});
