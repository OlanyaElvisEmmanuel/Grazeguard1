import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  AppState,
  Dimensions,
} from 'react-native';
import { PieChart } from 'react-native-chart-kit';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MapView, {
  Marker,
  PROVIDER_DEFAULT,
} from 'react-native-maps';

import {
  Card,
  Header,
  ScreenHeader,
  CustomButton,
} from '../../components';
import { RANCH_CENTER } from '../../data/constants';
import { getAlerts, getCattle, getRecentActivity, getUsers, getAnalytics } from '../../services/api';
import { getSession } from '../../services/session';
import { colors, radii, shadows, spacing, typography } from '../../theme';

/**
 * AdminDashboardScreen - "Overview".
 *
 * Layout (top → bottom):
 *   1. Overview title + subtitle.
 *   2. 2×2 grid of stat cards (total / stray / alerts / farmers).
 *   3. Live Tracking Overview card with a small map preview.
 *   4. Recent Activity card driven by the audit log + recent stray alerts.
 */
const TONE_MAP = {
  primary: {
    strip: colors.primary,
    icon: colors.primary,
    bubble: colors.secondaryLight,
  },
  danger: {
    strip: colors.danger,
    icon: colors.danger,
    bubble: colors.errorContainer,
  },
  warning: {
    strip: colors.warning,
    icon: colors.warning,
    bubble: colors.errorContainer,
  },
  secondary: {
    strip: colors.secondary,
    icon: colors.secondary,
    bubble: colors.secondaryLight,
  },
};

export default function AdminDashboardScreen({ navigation }) {
  const [avatarUri, setAvatarUri] = useState(null);
  const [cattleRows, setCattleRows] = useState([]);
  const [userRows, setUserRows] = useState([]);
  const [alertRows, setAlertRows] = useState([]);
  const [activity, setActivity] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [activityLimit, setActivityLimit] = useState(8);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await getSession();
        if (mounted) setAvatarUri(s?.avatar_uri ?? s?.avatarUri ?? null);
      } catch {
        // ignore
      }
    })();
    const loadData = async () => {
      try {
        const [c, u, a, act, an] = await Promise.all([
          getCattle(),
          getUsers(),
          getAlerts(),
          getRecentActivity({ limit: activityLimit }),
          getAnalytics().catch(() => null),
        ]);
        if (!mounted) return;
        setCattleRows(Array.isArray(c?.data) ? c.data : []);
        setUserRows(Array.isArray(u?.data) ? u.data : []);
        setAlertRows(Array.isArray(a?.data) ? a.data : []);
        setActivity(Array.isArray(act?.data) ? act.data : []);
        if (an?.data) setAnalytics(an.data);
      } catch {
        // keep UI; error banners handled elsewhere
      }
    };
    
    loadData();
    let intervalId;
    const startPolling = () => {
      clearInterval(intervalId);
      intervalId = setInterval(loadData, 10000);
    };
    startPolling();

    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        loadData();
        startPolling();
      } else if (nextAppState === 'background' || nextAppState === 'inactive') {
        clearInterval(intervalId);
      }
    });

    const unsubscribe = navigation.addListener('focus', async () => {
      try {
        const s = await getSession();
        if (mounted) setAvatarUri(s?.avatar_uri ?? s?.avatarUri ?? null);
      } catch {}
    });

    return () => {
      mounted = false;
      clearInterval(intervalId);
      subscription.remove();
      unsubscribe();
    };
  }, [navigation, activityLimit]);

  const cattle = useMemo(() => mapCattleRowsToUi(cattleRows), [cattleRows]);
  const stats = useMemo(() => {
    const total = analytics?.total_cattle ?? cattle.length;
    const stray = analytics?.stray_count ?? cattle.filter((c) => c.status === 'stray').length;
    const warning = analytics?.warning_count ?? cattle.filter((c) => c.status === 'warning').length;
    const alerts = analytics?.alerts_24h ?? alertRows.length;
    const farmers = analytics?.total_farmers ?? userRows.filter((u) => (u.role ?? '').toLowerCase() === 'farmer').length;
    return [
      { id: 'total', label: 'Total Cattle', value: String(total), tone: 'primary', icon: 'paw' },
      { id: 'farmers', label: 'Total Farmers', value: String(farmers), tone: 'secondary', icon: 'people' },
      { id: 'stray', label: 'Stray Cattle', value: String(stray), tone: 'danger', icon: 'alert-circle' },
      { id: 'warning', label: 'Warning Status', value: String(warning), tone: 'warning', icon: 'warning' },
    ];
  }, [cattle, alertRows, userRows, analytics]);

  const chartData = useMemo(() => {
    const total = analytics?.total_cattle ?? cattle.length;
    if (!total) return [];
    const stray = analytics?.stray_count ?? cattle.filter((c) => c.status === 'stray').length;
    const warning = analytics?.warning_count ?? cattle.filter((c) => c.status === 'warning').length;
    const critical = analytics?.critical_count ?? cattle.filter((c) => c.status === 'critical').length;
    const safe = total - stray - warning - critical;

    return [
      { name: 'Safe', population: safe, color: colors.primary, legendFontColor: colors.textPrimary, legendFontSize: 13 },
      { name: 'Warning', population: warning, color: colors.warning, legendFontColor: colors.textPrimary, legendFontSize: 13 },
      { name: 'Stray', population: stray + critical, color: colors.danger, legendFontColor: colors.textPrimary, legendFontSize: 13 },
    ].filter(d => d.population > 0);
  }, [cattle, analytics]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard"
        avatarUri={avatarUri}
        
        
        onMenuPress={() => navigation.toggleDrawer()}
        rightIconName="notifications-outline"
        onRightPress={() => navigation.navigate('AdminAlerts')}
        unreadCount={alertRows.filter((a) => String(a.status).toLowerCase() !== 'read').length}
      />

      <ScrollView showsVerticalScrollIndicator={false}>
        <ScreenHeader
          title="Overview"
          subtitle="System status and key metrics across all monitored zones."
        />

        <View style={styles.scroll}>

        {/* --- Stats grid ------------------------------------------------ */}
        <View style={styles.grid}>
          {stats.map((stat, i) => (
            <View
              key={stat.id}
              style={[
                styles.gridItem,
                i % 2 === 0 && styles.gridItemLeft,
                i < 2 && styles.gridItemTop,
              ]}
            >
              <StatCard stat={stat} />
            </View>
          ))}
        </View>

        {/* --- Analytics Chart ------------------------------------------------ */}
        <Card padded style={styles.sectionCard}>
          <View style={styles.sectionHead}>
            <Text style={[typography.headlineSm, styles.sectionTitle]}>
              Herd Health Distribution
            </Text>
          </View>
          {chartData.length > 0 ? (
            <PieChart
              data={chartData}
              width={Dimensions.get('window').width - spacing.lg * 2 - spacing.md * 2}
              height={180}
              chartConfig={{
                color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
              }}
              accessor={"population"}
              backgroundColor={"transparent"}
              paddingLeft={"15"}
              absolute
            />
          ) : (
            <Text style={[typography.bodyMd, styles.activityMeta]}>
              No herd data available.
            </Text>
          )}
        </Card>

        {/* --- Live Tracking Overview ------------------------------------ */}
        <Card padded style={styles.sectionCard}>
          <View style={styles.sectionHead}>
            <Text style={[typography.headlineSm, styles.sectionTitle]}>
              Live Tracking Overview
            </Text>
            <Text
              style={[typography.bodyMd, styles.sectionLink]}
              onPress={() => navigation.navigate('AdminMap')}
            >
              View Map →
            </Text>
          </View>

          <LiveMiniMap onPress={() => navigation.navigate('AdminMap')} cattleRows={cattleRows} />
        </Card>

        <Card padded style={styles.sectionCard}>
          <View style={styles.sectionHead}>
            <Text style={[typography.headlineSm, styles.sectionTitle]}>
              Recent Activity
            </Text>
          </View>

          <View style={styles.activityList}>
            {activity.length ? (
              activity.map((row, i) => (
                <View
                  key={row.id ?? `act-${i}`}
                  style={[styles.activityRow, i > 0 && styles.activityRowTop]}
                >
                  <ActivityIcon
                    tone={toneForActivity(row)}
                    icon={row.icon_type || iconForActivity(row)}
                  />
                  <View style={styles.activityText}>
                    <Text
                      style={[typography.bodyMd, styles.activityTitle]}
                      numberOfLines={1}
                    >
                      {row.title ?? row.action ?? 'Activity'}
                    </Text>
                    {row.description ? (
                      <Text style={[typography.bodySm, { color: colors.textSecondary, marginTop: 2 }]} numberOfLines={2}>
                        {row.description}
                      </Text>
                    ) : null}
                    {row.created_at ? (
                      <Text style={[typography.labelSm, styles.activityMeta]}>
                        {getRelativeTime(row.created_at)}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))
            ) : (
              <Text style={[typography.bodyMd, styles.activityMeta]}>
                No activity yet.
              </Text>
            )}
          </View>

          <CustomButton
            label="Load More Activity"
            variant="secondary"
            fullWidth={false}
            onPress={() => setActivityLimit((prev) => prev + 10)}
            style={{ marginTop: spacing.md }}
          />
        </Card>

        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function getRelativeTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const diffMs = new Date() - date;
  if (diffMs < 60000) return 'Just now';
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString();
}

function toneForActivity(row) {
  const action = String(row?.action ?? '').toLowerCase();
  if (action === 'strayalert') return 'warning';
  if (action.includes('delete') || action.includes('clearalerts')) return 'danger';
  if (action.includes('resolve') || action.includes('changepassword')) return 'primary';
  if (action.includes('assign') || action.includes('userstatus')) return 'warning';
  if (action.includes('geofence')) return 'secondary';
  if (action.includes('avatar')) return 'secondary';
  return 'primary';
}

function iconForActivity(row) {
  const action = String(row?.action ?? '').toLowerCase();
  if (action === 'strayalert') return 'warning';
  if (action.includes('createuser')) return 'person-add';
  if (action.includes('createcattle')) return 'paw';
  if (action.includes('create')) return 'add-circle';
  if (action.includes('userstatus')) return 'lock-closed';
  if (action.includes('avatar')) return 'image';
  if (action.includes('changepassword')) return 'key';
  if (action.includes('update')) return 'create';
  if (action.includes('delete')) return 'trash';
  if (action.includes('resolve')) return 'checkmark-circle';
  if (action.includes('assign')) return 'person-add';
  if (action.includes('geofence')) return 'map';
  if (action.includes('clearalerts')) return 'notifications-off';
  return 'time';
}

function StatCard({ stat }) {
  const stripColor = TONE_MAP[stat.tone].strip;
  const iconColor = TONE_MAP[stat.tone].icon;

  return (
    <Card
      padded={false}
      statusStripColor={stripColor}
      contentStyle={styles.statInner}
      style={shadows.level1}
    >
      <View style={styles.statRow}>
        <Text style={[typography.bodyMd, styles.statLabel]} numberOfLines={2}>
          {stat.label}
        </Text>
        <Ionicons name={stat.icon} size={18} color={iconColor} />
      </View>
      <Text style={[typography.headlineLg, styles.statValue]}>{stat.value}</Text>
    </Card>
  );
}

function ActivityIcon({ tone, icon }) {
  const config = TONE_MAP[tone] ?? TONE_MAP.primary;
  return (
    <View style={[styles.activityIcon, { backgroundColor: config.bubble }]}>
      <Ionicons name={icon} size={18} color={config.icon} />
    </View>
  );
}

/**
 * Live mini-map shown under the "Live Tracking Overview" card. This is an
 * interaction-light preview (no pan/zoom/rotate) — tapping the card header's
 * "View Map" link opens the full admin map. Markers reuse the same status
 * tint scheme as AdminMapScreen so the two views stay visually consistent.
 */
function LiveMiniMap({ onPress, cattleRows = [] }) {
  const cattle = useMemo(() => mapCattleRowsToUi(cattleRows), [cattleRows]);

  return (
    <Pressable onPress={onPress} style={styles.mapWrap}>
      <MapView
        provider={PROVIDER_DEFAULT}
        style={StyleSheet.absoluteFill}
        initialRegion={RANCH_CENTER}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
        pointerEvents="none"
      >
        {cattle
          .filter((c) => !!c.coordinate)
          .slice(0, 25)
          .map((c) => (
          <Marker
            key={c.id}
            coordinate={c.coordinate}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <MiniMarker status={c.status} />
          </Marker>
        ))}
      </MapView>
    </Pressable>
  );
}

function MiniMarker({ status }) {
  const color =
    status === 'critical'
      ? colors.danger
      : status === 'stray'
      ? colors.warning
      : colors.primary;
  return (
    <View style={[styles.mapDot, { borderColor: color }]}>
      <View style={[styles.mapDotInner, { backgroundColor: color }]} />
    </View>
  );
}

function mapCattleRowsToUi(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const lat = r?.latitude != null ? Number(r.latitude) : NaN;
    const lng = r?.longitude != null ? Number(r.longitude) : NaN;
    const hasCoord = !Number.isNaN(lat) && !Number.isNaN(lng);
    const rawStatus = String(r?.computed_status ?? r?.status ?? 'safe').toLowerCase();
    const status =
      rawStatus === 'critical'
        ? 'critical'
        : rawStatus === 'stray'
        ? 'stray'
        : rawStatus === 'warning'
        ? 'warning'
        : 'safe';
    return {
      id: String(r?.cattle_id ?? r?.id ?? Math.random()),
      tagId: String(r?.cattle_id ?? ''),
      name: r?.name ?? `Cattle #${r?.cattle_id ?? ''}`,
      status,
      updatedLabel: r?.recorded_at ?? null,
      coordinate: hasCoord ? { latitude: lat, longitude: lng } : null,
    };
  });
}


const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl + spacing.md,
  },

  // Overview header (migrated to ScreenHeader)

  // Stats grid
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    width: '50%',
  },
  gridItemLeft: {
    paddingRight: spacing.sm,
  },
  gridItemTop: {
    marginBottom: spacing.md,
  },
  statInner: {
    paddingVertical: spacing.md,
    paddingLeft: spacing.md + 6,
    paddingRight: spacing.md,
    minHeight: 88,
    justifyContent: 'space-between',
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  statLabel: {
    color: colors.textSecondary,
    flex: 1,
    marginRight: spacing.sm,
  },
  statValue: {
    color: colors.textPrimary,
  },

  // Section cards
  sectionCard: {
    marginTop: spacing.md,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    color: colors.textPrimary,
  },
  sectionLink: {
    color: colors.primary,
    fontWeight: '600',
  },

  // Live mini-map
  mapWrap: {
    height: 180,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceContainer,
    position: 'relative',
  },
  mapDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapDotInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  // Recent activity
  activityList: {
    marginTop: spacing.xs,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  activityRowTop: {
    marginTop: spacing.md,
  },
  activityIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  activityText: {
    flex: 1,
  },
  activityTitle: {
    color: colors.textPrimary,
  },
  activityMeta: {
    color: colors.textSecondary,
    marginTop: 2,
  },
});
