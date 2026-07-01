import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import {
  AlertCard,
  Card,
  CustomButton,
  Header,
  ScreenHeader,
} from '../../components';
import { deleteAlert, getAlerts, resolveCase, clearAlerts } from '../../services/api';
import { getSession } from '../../services/session';
import { colors, spacing, typography } from '../../theme';
import { Swipeable } from 'react-native-gesture-handler';

/**
 * AdminAlertsScreen - "Alerts & Reports" view.
 *
 * Structure:
 *  - Title + subtitle
 *  - 2x2 grid of summary tiles (Total / Critical / Warnings / Resolved)
 *  - Critical section: alerts rendered with AlertCard + action buttons below
 *  - Warnings section: AlertCard + "Mark as Resolved" button
 *  - Recently Resolved: muted AlertCard with strike-through title
 */
export default function AdminAlertsScreen({ navigation }) {
  const [resolved, setResolved] = useState([]);
  const [avatarUri, setAvatarUri] = useState(null);
  const [rows, setRows] = useState([]);
  const [activeAlert, setActiveAlert] = useState(null);
  const [deleteConfirmAlert, setDeleteConfirmAlert] = useState(null);

  const handleClearAll = async () => {
    const toResolve = rows.filter(a => String(a?.status ?? '').toLowerCase() !== 'read');
    if (!toResolve.length) return;
    
    // Optimistic update
    setResolved((prev) => [...prev, ...toResolve.map(a => `alert-${a.alert_id}`)]);
    
    try {
      await clearAlerts();
    } catch {
      // ignore
    }
    const res = await getAlerts();
    setRows(Array.isArray(res?.data) ? res.data : []);
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await getSession();
        if (mounted) setAvatarUri(s?.avatarUri ?? null);
      } catch {
        // ignore
      }
      try {
        const res = await getAlerts();
        if (!mounted) return;
        setRows(Array.isArray(res?.data) ? res.data : []);
      } catch {
        // ignore
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const alerts = useMemo(() => mapAlertRowsToUi(rows), [rows]);

  const critical = useMemo(
    () =>
      alerts.filter(
        (a) => a.section === 'critical' && !resolved.includes(a.id),
      ),
    [resolved, alerts],
  );
  const warnings = useMemo(
    () =>
      alerts.filter(
        (a) => a.section === 'warning' && !resolved.includes(a.id),
      ),
    [resolved, alerts],
  );
  const resolvedList = alerts.filter((a) => a.section === 'resolved');

  const summaryTiles = useMemo(() => {
    const total = alerts.length;
    const criticalCount = alerts.filter((a) => a.section === 'critical').length;
    const warningCount = alerts.filter((a) => a.section === 'warning').length;
    const resolvedCount = alerts.filter((a) => a.section === 'resolved').length;
    return [
      { id: 'total', label: 'Total Alerts', value: String(total), tone: 'neutral' },
      { id: 'critical', label: 'Critical', value: String(criticalCount), tone: 'danger' },
      { id: 'warnings', label: 'Warnings', value: String(warningCount), tone: 'warning' },
      { id: 'resolved', label: 'Resolved', value: String(resolvedCount), tone: 'success' },
    ];
  }, [alerts]);

  const markResolved = async (id, alertId) => {
    setResolved((prev) => [...prev, id]);
    if (alertId) {
      try {
        await resolveCase({ alert_id: alertId });
      } catch {
        // ignore
      }
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard"
        avatarUri={avatarUri}
        
        
        onMenuPress={() => navigation.toggleDrawer()}
      />

      <ScrollView showsVerticalScrollIndicator={false}>
        <ScreenHeader
          title="Alerts & Reports"
          subtitle="Manage herd notifications and system warnings."
          rightSlot={
            <CustomButton
              label="Clear All"
              variant="secondary"
              fullWidth={false}
              onPress={handleClearAll}
              style={{ paddingHorizontal: spacing.sm, minHeight: 36 }}
            />
          }
        />

        <View style={styles.scroll}>

        {/* --- Summary grid --------------------------------------------- */}
        <View style={styles.summaryGrid}>
          {summaryTiles.map((tile, i) => (
            <View
              key={tile.id}
              style={[
                styles.summaryCell,
                i % 2 === 0 && styles.summaryCellLeft,
                i < 2 && styles.summaryCellTop,
              ]}
            >
              <SummaryTile tile={tile} />
            </View>
          ))}
        </View>

        {/* --- Critical section ----------------------------------------- */}
        {critical.length > 0 ? (
          <SectionHeader
            icon="warning"
            title="Critical"
            tint={colors.danger}
          />
        ) : null}
        {critical.map((alert) => (
          <View key={alert.id} style={styles.alertBlock}>
            <Swipeable
              renderRightActions={() => (
                <View style={styles.swipeActions}>
                  <CustomButton
                    label="Delete"
                    variant="danger"
                    fullWidth={false}
                    onPress={() => setDeleteConfirmAlert(alert)}
                  />
                </View>
              )}
            >
              <AdminAlertItem
                alert={alert}
                onPrimary={() => {
                  if (alert.primaryAction === 'View on Map') {
                    navigation.navigate('AdminMap');
                  } else if (alert.primaryAction === 'Mark as Resolved') {
                    markResolved(alert.id, alert.alertId);
                  }
                }}
                onSecondary={() => {
                  if (alert.secondaryAction === 'Mark as Resolved') {
                    markResolved(alert.id, alert.alertId);
                  }
                }}
                onViewMore={() => setActiveAlert(alert)}
              />
            </Swipeable>
          </View>
        ))}

        {/* --- Warnings section ----------------------------------------- */}
        {warnings.length > 0 ? (
          <SectionHeader
            icon="alert-circle"
            title="Warnings"
            tint={colors.warning}
            topGap={critical.length > 0}
          />
        ) : null}
        {warnings.map((alert) => (
          <View key={alert.id} style={styles.alertBlock}>
            <Swipeable
              renderRightActions={() => (
                <View style={styles.swipeActions}>
                  <CustomButton
                    label="Delete"
                    variant="danger"
                    fullWidth={false}
                    onPress={() => setDeleteConfirmAlert(alert)}
                  />
                </View>
              )}
            >
              <AdminAlertItem
                alert={alert}
                onPrimary={() => markResolved(alert.id, alert.alertId)}
                onSecondary={() => markResolved(alert.id, alert.alertId)}
                onViewMore={() => setActiveAlert(alert)}
              />
            </Swipeable>
          </View>
        ))}

        {/* --- Empty State ---------------------------------------------- */}
        {critical.length === 0 && warnings.length === 0 ? (
          <View style={{ padding: spacing.xl, alignItems: 'center', marginTop: spacing.lg }}>
            <Ionicons name="checkmark-circle-outline" size={56} color={colors.primary} />
            <Text style={[typography.headlineSm, { color: colors.textPrimary, marginTop: spacing.md }]}>
              No active alerts
            </Text>
            <Text style={[typography.bodyMd, { color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center' }]}>
              Everything is running smoothly.
            </Text>
          </View>
        ) : null}

        {/* --- Resolved section ----------------------------------------- */}
        {resolvedList.length > 0 ? (
          <>
            <SectionHeader
              icon="checkmark-circle"
              title="Recently Resolved"
              tint={colors.primary}
              topGap
            />
            {resolvedList.map((alert) => (
              <View key={alert.id} style={styles.alertBlock}>
                <AlertCard
                  title={alert.title}
                  description={alert.description}
                  timestamp={alert.timestamp}
                  severity={alert.severity}
                  iconName={alert.iconName}
                  muted
                  onPress={() => setActiveAlert(alert)}
                />
              </View>
            ))}
          </>
        ) : null}
        </View>
      </ScrollView>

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
            {activeAlert?.alertId ? (
              <>
                <View style={{ height: spacing.md }} />
                <CustomButton
                  label="Mark as Read"
                  variant="secondary"
                  fullWidth={false}
                  onPress={async () => {
                    try {
                      await resolveCase({ alert_id: activeAlert.alertId });
                    } catch {
                      // ignore
                    }
                    const res = await getAlerts();
                    setRows(Array.isArray(res?.data) ? res.data : []);
                    setActiveAlert(null);
                  }}
                />
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!deleteConfirmAlert}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteConfirmAlert(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={[typography.headlineSm, { color: colors.danger }]}>Delete Alert?</Text>
            </View>
            <Text style={[typography.bodyMd, { color: colors.textSecondary, marginBottom: spacing.lg }]}>
              Are you sure you want to delete this alert? This action cannot be undone.
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <CustomButton
                label="Cancel"
                variant="secondary"
                style={{ flex: 1 }}
                fullWidth={false}
                onPress={() => setDeleteConfirmAlert(null)}
              />
              <CustomButton
                label="Delete"
                variant="danger"
                style={{ flex: 1, backgroundColor: colors.danger, borderColor: colors.danger }}
                labelStyle={{ color: colors.white }}
                fullWidth={false}
                onPress={async () => {
                  const alertId = deleteConfirmAlert?.alertId;
                  setDeleteConfirmAlert(null);
                  if (!alertId) return;
                  try {
                    await deleteAlert({ alert_id: alertId });
                  } catch {}
                  const res = await getAlerts();
                  setRows(Array.isArray(res?.data) ? res.data : []);
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function mapAlertRowsToUi(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((a) => {
    const msg = String(a?.message ?? '');
    const created = a?.created_at ?? '';
    const isCritical = /outside the boundary/i.test(msg);
    const isResolved = String(a?.status ?? '').toLowerCase() === 'read';
    const severity = isCritical ? 'critical' : 'warning';
    const farmerName = a?.farmer_name ? String(a.farmer_name) : null;
    const lat = a?.latitude != null ? Number(a.latitude) : null;
    const lng = a?.longitude != null ? Number(a.longitude) : null;
    const coordsText =
      lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
        ? `${lat.toFixed(5)}, ${lng.toFixed(5)}`
        : '—';
    const distanceM = a?.distance_from_geofence_m != null ? Number(a.distance_from_geofence_m) : null;
    const distanceText =
      distanceM != null && Number.isFinite(distanceM) ? `${Math.round(distanceM)} m` : '—';
    const direction = a?.direction ? String(a.direction) : '—';
    const straySince = a?.stray_since ? String(a.stray_since).replace('T', ' ').slice(0, 16) : (created ? String(created).replace('T', ' ').slice(0, 16) : 'recently');
    const rich = [
      farmerName ? `Farmer: ${farmerName}` : null,
      `Distance: ${distanceText}`,
      `Direction: ${direction}`,
      `Stray since: ${straySince}`,
      `Coordinates: ${coordsText}`,
    ].filter(Boolean).join('\n');
    return {
      id: `alert-${a?.alert_id ?? Math.random()}`,
      alertId: a?.alert_id ?? null,
      section: isResolved ? 'resolved' : isCritical ? 'critical' : 'warning',
      category: isCritical ? 'Breach' : 'Warning',
      title: a?.cattle_name ? String(a.cattle_name) : `Alert #${a?.alert_id ?? ''}`,
      description: rich ? `${msg}\n${rich}` : msg,
      timestamp: created ? String(created).replace('T', ' ').slice(0, 16) : 'recently',
      severity,
      iconName: isCritical ? 'alert-circle' : 'alert-circle-outline',
      primaryAction: isResolved ? null : isCritical ? 'View on Map' : 'Mark as Resolved',
      secondaryAction: isResolved ? null : isCritical ? 'Mark as Resolved' : null,
      muted: isResolved,
    };
  });
}

function SummaryTile({ tile }) {
  const config = SUMMARY_TONE[tile.tone] ?? SUMMARY_TONE.neutral;

  return (
    <Card
      padded
      style={[styles.summaryCard, { backgroundColor: config.bg }]}
      contentStyle={styles.summaryContent}
    >
      <Text
        style={[
          typography.labelMd,
          styles.summaryLabel,
          { color: config.fg },
        ]}
      >
        {tile.label}
      </Text>
      <Text
        style={[
          typography.headlineLg,
          styles.summaryValue,
          { color: config.fg },
        ]}
      >
        {tile.value}
      </Text>
    </Card>
  );
}

function SectionHeader({ icon, title, tint, topGap }) {
  return (
    <View style={[styles.sectionHeader, topGap && styles.sectionHeaderGap]}>
      <Ionicons
        name={icon}
        size={18}
        color={tint}
        style={styles.sectionIcon}
      />
      <Text style={[typography.headlineMd, styles.sectionTitle]}>{title}</Text>
    </View>
  );
}

/**
 * Renders an AlertCard (reused) wrapped together with the admin-only category
 * tag and the 1-2 action buttons beneath it in a single visual block.
 */
function AdminAlertItem({ alert, onPrimary, onSecondary, onViewMore }) {
  return (
    <View>
      {alert.category ? (
        <View
          style={[
            styles.categoryPill,
            { backgroundColor: categoryBg(alert.severity) },
          ]}
        >
          <Text
            style={[
              typography.labelMd,
              styles.categoryText,
              { color: categoryFg(alert.severity) },
            ]}
          >
            {alert.category}
          </Text>
        </View>
      ) : null}

      <AlertCard
        title={alert.title}
        description={alert.description}
        timestamp={alert.timestamp}
        severity={alert.severity}
        iconName={alert.iconName}
        onPress={onViewMore}
      />

      <View style={styles.alertActions}>
        {alert.primaryAction ? (
          <CustomButton
            label={alert.primaryAction}
            variant={alert.severity === 'critical' ? 'danger' : 'primary'}
            fullWidth={false}
            style={styles.alertActionBtn}
            onPress={onPrimary}
          />
        ) : null}
        {alert.primaryAction && alert.secondaryAction ? (
          <View style={styles.alertActionGap} />
        ) : null}
        {alert.secondaryAction ? (
          <CustomButton
            label={alert.secondaryAction}
            variant="secondary"
            fullWidth={false}
            style={styles.alertActionBtn}
            onPress={onSecondary}
          />
        ) : null}
        {alert.primaryAction || alert.secondaryAction ? (
          <View style={styles.alertActionGap} />
        ) : null}
        <CustomButton
          label="View More"
          variant="ghost"
          fullWidth={false}
          style={styles.alertActionBtn}
          onPress={onViewMore}
        />
      </View>
    </View>
  );
}

function categoryBg(severity) {
  if (severity === 'critical') return colors.errorContainer;
  if (severity === 'warning') return '#FFE4C4';
  return colors.secondaryLight;
}

function categoryFg(severity) {
  if (severity === 'critical') return colors.danger;
  if (severity === 'warning') return colors.warning;
  return colors.primary;
}

const SUMMARY_TONE = {
  neutral: { bg: colors.cardBackground, fg: colors.textPrimary },
  danger: { bg: colors.errorContainer, fg: colors.danger },
  warning: { bg: '#FFF3E0', fg: colors.warning },
  success: { bg: colors.secondaryContainer, fg: colors.secondary },
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  title: {
    color: colors.textPrimary,
  },
  subtitle: {
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },

  // Summary tiles
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.md,
  },
  summaryCell: {
    width: '50%',
  },
  summaryCellLeft: {
    paddingRight: spacing.sm,
  },
  summaryCellTop: {
    marginBottom: spacing.sm,
  },
  summaryCard: {
    flex: 1,
  },
  summaryContent: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: 84,
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 11,
  },
  summaryValue: {
    marginTop: spacing.xs,
  },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  sectionHeaderGap: {
    marginTop: spacing.lg,
  },
  sectionIcon: {
    marginRight: spacing.sm,
  },
  sectionTitle: {
    color: colors.textPrimary,
  },

  // Alert block wrapping AlertCard + action buttons
  alertBlock: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  swipeActions: {
    justifyContent: 'center',
    paddingLeft: spacing.sm,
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
    borderRadius: 16,
    padding: spacing.md,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  categoryPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: spacing.xs,
    marginLeft: spacing.sm,
    zIndex: 1,
  },
  categoryText: {
    textTransform: 'none',
    fontSize: 11,
  },
  alertActions: {
    flexDirection: 'row',
    marginTop: spacing.sm,
  },
  alertActionBtn: {
    flex: 1,
    minHeight: 40,
  },
  alertActionGap: {
    width: spacing.sm,
  },
});
