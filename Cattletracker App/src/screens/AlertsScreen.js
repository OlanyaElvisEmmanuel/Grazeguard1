import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Swipeable } from 'react-native-gesture-handler';

import {
  AlertCard,
  Card,
  CustomButton,
  Header,
} from '../components';
import { clearAlerts, deleteAlert, getAlerts, resolveCase } from '../services/api';
import { emitAlertsChanged } from '../services/alertsEvents';
import { colors, radii, spacing, typography } from '../theme';

export default function AlertsScreen() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [clearing, setClearing] = useState(false);
  const [activeAlert, setActiveAlert] = useState(null);

  useEffect(() => {
    fetchAlerts();
  }, []);

  const fetchAlerts = async () => {
    setLoading(true);
    setError('');
    try {
      const alertsResponse = await getAlerts();
      const apiAlerts = alertsResponse?.data ?? [];
      const normalized = Array.isArray(apiAlerts) ? normalizeAlerts(apiAlerts) : [];
      setAlerts(normalized);
    } catch (err) {
      setError(err.message || 'Failed to load alerts.');
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    if (clearing) return;
    setClearing(true);
    setError('');
    try {
      await clearAlerts();
      await fetchAlerts();
      emitAlertsChanged();
    } catch (e) {
      setError(String(e?.message || 'Failed to clear alerts.'));
    } finally {
      setClearing(false);
    }
  };

  const markRead = async (alert) => {
    try {
      const idNum = Number(String(alert?.id ?? '').replace('a-', ''));
      if (!idNum) return;
      await resolveCase({ alert_id: idNum });
      await fetchAlerts();
      emitAlertsChanged();
    } catch {
      // ignore
    }
  };

  const criticalCount = useMemo(
    () => alerts.filter((a) => a.severity === 'critical').length,
    [alerts]
  );
  const warningCount = useMemo(
    () => alerts.filter((a) => a.severity === 'warning').length,
    [alerts]
  );
  const total24h = alerts.length;

  if (alerts.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="GrazeGuard" avatarUri={null} />
        {loading ? (
          <View style={styles.empty}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[typography.bodyMd, styles.loadingText]}>
              Loading alerts...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.empty}>
            <Text style={[typography.bodyMd, styles.errorText]}>{error}</Text>
            <CustomButton
              label="Retry"
              fullWidth={false}
              onPress={fetchAlerts}
            />
          </View>
        ) : (
          <EmptyState onRefresh={fetchAlerts} />
        )}
      </SafeAreaView>
    );
  }

  const sections = buildSections(alerts);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="GrazeGuard" avatarUri={null} />

      <FlatList
        data={sections}
        keyExtractor={(section) => section.key}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.titleRow}>
              <Text style={[typography.headlineLg, styles.title]}>Alerts</Text>
              <CustomButton
                label="Clear"
                variant="ghost"
                size="md"
                fullWidth={false}
                loading={clearing}
                onPress={handleClear}
              />
            </View>

            {loading ? (
              <View style={styles.inlineState}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : null}
            {error ? (
              <Text style={[typography.bodyMd, styles.errorText]} selectable>{error}</Text>
            ) : null}

            <View style={styles.summaryRow}>
              <Card
                padded
                style={[styles.summaryCard, styles.summaryCritical]}
                contentStyle={styles.summaryContent}
              >
                <Ionicons
                  name="warning"
                  size={40}
                  color="rgba(255,255,255,0.15)"
                  style={styles.summaryBgIcon}
                />
                <Text style={[typography.headlineLg, styles.summaryNumberLight]}>
                  {criticalCount}
                </Text>
                <Text
                  style={[typography.labelMd, styles.summaryLabelLight]}
                >
                  Critical
                </Text>
              </Card>

              <Card
                padded
                style={[styles.summaryCard, styles.summaryWarning]}
                contentStyle={styles.summaryContent}
              >
                <Ionicons
                  name="warning-outline"
                  size={40}
                  color="rgba(255,255,255,0.25)"
                  style={styles.summaryBgIcon}
                />
                <Text style={[typography.headlineLg, styles.summaryNumberLight]}>
                  {warningCount}
                </Text>
                <Text
                  style={[typography.labelMd, styles.summaryLabelLight]}
                >
                  Warning
                </Text>
              </Card>

              <Card
                padded
                style={styles.summaryCard}
                contentStyle={styles.summaryContent}
              >
                <Ionicons
                  name="notifications-outline"
                  size={20}
                  color={colors.textSecondary}
                  style={styles.summaryIcon}
                />
                <Text style={[typography.headlineLg, styles.summaryNumber]}>
                  {total24h}
                </Text>
                <Text
                  style={[typography.labelMd, styles.summaryLabel]}
                >
                  Total (24h)
                </Text>
              </Card>
            </View>
          </View>
        }
        renderItem={({ item: section }) => (
          <View style={styles.section}>
            {section.title ? (
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text
                  style={[typography.labelMd, styles.dividerLabel]}
                >
                  {section.title}
                </Text>
                <View style={styles.dividerLine} />
              </View>
            ) : null}

            {section.items.map((alert, i) => (
              <View
                key={alert.id}
                style={i > 0 ? styles.cardGap : null}
              >
                <Swipeable
                  renderLeftActions={() => (
                    alert.isNew ? (
                      <View style={styles.swipeLeftActions}>
                        <CustomButton
                          label="Mark as Read"
                          variant="secondary"
                          fullWidth={false}
                          onPress={() => {
                            // To close the swipeable we would ideally hold a ref, but re-fetching often re-renders it closed.
                            markRead(alert);
                          }}
                        />
                      </View>
                    ) : null
                  )}
                  renderRightActions={() => (
                    <View style={styles.swipeRightActions}>
                      <CustomButton
                        label="Delete"
                        variant="danger"
                        fullWidth={false}
                        onPress={async () => {
                          const idNum = Number(String(alert?.id ?? '').replace('a-', ''));
                          if (!idNum) return;
                          try {
                            await deleteAlert({ alert_id: idNum });
                          } catch {
                            // ignore
                          }
                          fetchAlerts();
                          emitAlertsChanged();
                        }}
                      />
                    </View>
                  )}
                >
                  <View>
                    <AlertCard
                      title={alert.title}
                      description={alert.description}
                      timestamp={alert.timestamp}
                      severity={alert.severity}
                      iconName={alert.iconName}
                      isNew={alert.isNew}
                      muted={alert.muted}
                      onPress={() => setActiveAlert(alert)}
                    />
                  </View>
                </Swipeable>
              </View>
            ))}
          </View>
        )}
        showsVerticalScrollIndicator={false}
      />

      <Modal
        visible={!!activeAlert}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveAlert(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={[typography.headlineSm, { color: colors.textPrimary }]}>
                {activeAlert?.title ?? 'Alert'}
              </Text>
              <CustomButton
                label="Close"
                variant="ghost"
                fullWidth={false}
                onPress={() => setActiveAlert(null)}
              />
            </View>
            <Text style={[typography.bodyMd, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
              {activeAlert?.timestamp ?? ''}
            </Text>
            <Text style={[typography.bodyMd, { color: colors.textPrimary }]} selectable>
              {activeAlert?.description ?? ''}
            </Text>
            <View style={{ height: spacing.md }} />
            <View style={styles.modalActions}>
              <CustomButton
                label="Mark as Read"
                variant="secondary"
                fullWidth={false}
                onPress={async () => {
                  if (activeAlert) await markRead(activeAlert);
                  setActiveAlert(null);
                }}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function buildSections(alerts) {
  const today = alerts.filter((a) => a.section === 'today');
  const yesterday = alerts.filter((a) => a.section === 'yesterday');
  return [
    { key: 'today', title: null, items: today },
    { key: 'yesterday', title: 'Yesterday', items: yesterday },
  ].filter((section) => section.items.length > 0);
}

function normalizeAlerts(rows) {
  const now = Date.now();
  return rows.map((row) => {
    const message = String(row.message ?? '');
    const created = row.created_at ? new Date(row.created_at) : new Date();
    const ageHours = Math.abs(now - created.getTime()) / (1000 * 60 * 60);
    const section = ageHours <= 24 ? 'today' : 'yesterday';
    const isBoundary = message.toLowerCase().includes('outside');

    const distanceM = row.distance_from_geofence_m != null ? Number(row.distance_from_geofence_m) : null;
    const distanceText =
      distanceM != null && Number.isFinite(distanceM) ? `${Math.round(distanceM)} m` : '—';
    const direction = row.direction ? String(row.direction) : '—';
    const lat = row.latitude != null ? Number(row.latitude) : null;
    const lng = row.longitude != null ? Number(row.longitude) : null;
    const coordsText =
      lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
        ? `${lat.toFixed(5)}, ${lng.toFixed(5)}`
        : '—';
    const straySince = row.stray_since ? new Date(row.stray_since).toLocaleString() : created.toLocaleString();

    const richLines = [
      message || 'System-generated alert',
      `Distance from boundary: ${distanceText}`,
      `Direction: ${direction}`,
      `Stray since: ${straySince}`,
      `Coordinates: ${coordsText}`,
    ];

    return {
      id: `a-${row.alert_id}`,
      cattleId: String(row.cattle_id),
      title: row.cattle_name ? `${row.cattle_name} Alert` : `Cattle #${row.cattle_id}`,
      description: richLines.join('\n'),
      timestamp: created.toLocaleString(),
      severity: isBoundary ? 'critical' : 'warning',
      iconName: isBoundary ? 'alert-circle' : 'notifications-outline',
      isNew: String(row.status).toLowerCase() === 'sent',
      muted: String(row.status).toLowerCase() !== 'sent',
      section,
    };
  });
}

function EmptyState({ onRefresh }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyRingOuter}>
        <View style={styles.emptyRingInner}>
          <Ionicons name="shield" size={48} color={colors.primary} />
        </View>
      </View>
      <Text style={[typography.headlineMd, styles.emptyTitle]}>
        No active alerts.
      </Text>
      <Text style={[typography.bodyLg, styles.emptySubtitle]}>
        Your cattle are safe.
      </Text>
      <View style={styles.emptyCta}>
        <CustomButton
          label="Refresh Status"
          onPress={onRefresh}
          fullWidth={false}
          style={styles.refreshBtn}
          leftIcon={
            <Ionicons name="refresh" size={16} color={colors.white} />
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  headerBlock: {
    paddingTop: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: {
    color: colors.textPrimary,
  },
  summaryRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  summaryCard: {
    flex: 1,
    overflow: 'hidden',
  },
  summaryCritical: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
    marginRight: spacing.xs,
  },
  summaryWarning: {
    backgroundColor: colors.warning,
    borderColor: colors.warning,
    marginRight: spacing.xs,
  },
  summaryContent: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: 96,
    justifyContent: 'space-between',
  },
  summaryBgIcon: {
    position: 'absolute',
    right: -8,
    top: -8,
  },
  summaryIcon: {
    marginBottom: spacing.sm,
  },
  summaryNumber: {
    color: colors.textPrimary,
  },
  summaryNumberLight: {
    color: colors.white,
  },
  summaryLabel: {
    color: colors.textSecondary,
  },
  summaryLabelLight: {
    color: colors.white,
  },
  section: {
    marginBottom: spacing.md,
  },
  cardGap: {
    marginTop: spacing.md,
  },
  swipeRightActions: {
    justifyContent: 'center',
    paddingLeft: spacing.sm,
  },
  swipeLeftActions: {
    justifyContent: 'center',
    paddingRight: spacing.sm,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  modalActions: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.outlineVariant,
  },
  dividerLabel: {
    color: colors.textSecondary,
    marginHorizontal: spacing.sm + 4,
  },
  // Empty state styles --------------------------------------------------------
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  emptyRingOuter: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  emptyRingInner: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  emptySubtitle: {
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  emptyCta: {
    marginTop: spacing.sm,
  },
  refreshBtn: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.sm,
    color: colors.textSecondary,
  },
  inlineState: {
    marginBottom: spacing.sm,
  },
  errorText: {
    color: colors.danger,
    marginBottom: spacing.sm,
  },
});
