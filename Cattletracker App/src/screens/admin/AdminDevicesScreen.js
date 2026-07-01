import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { Card, CustomButton, Header, InputField, ScreenHeader, StatusPill } from '../../components';
import {
  getDeviceHealth,
  getDeviceKeys,
  registerDeviceKey,
  deleteDeviceKey,
  checkDeviceHealth,
} from '../../services/api';
import { getSession } from '../../services/session';
import { colors, radii, shadows, spacing, typography } from '../../theme';

/**
 * AdminDevicesScreen — Device Management for GPS trackers.
 *
 * Shows all registered tracker devices with battery, status, and assignment.
 * Admin can register new device keys, view health, and delete registrations.
 */
export default function AdminDevicesScreen({ navigation }) {
  const [avatarUri, setAvatarUri] = useState(null);
  const [devices, setDevices] = useState([]);
  const [deviceKeys, setDeviceKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [newDeviceId, setNewDeviceId] = useState('');
  const [newApiKey, setNewApiKey] = useState('');
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [devRes, keysRes] = await Promise.all([
        getDeviceHealth(),
        getDeviceKeys(),
      ]);
      setDevices(Array.isArray(devRes?.data) ? devRes.data : []);
      setDeviceKeys(Array.isArray(keysRes?.data) ? keysRes.data : []);
      setError('');
    } catch (e) {
      setError(e.message || 'Failed to load devices.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await getSession();
        if (mounted) setAvatarUri(s?.avatar_uri ?? s?.avatarUri ?? null);
      } catch { /* ignore */ }
      await refresh();
    })();
    return () => { mounted = false; };
  }, [refresh]);

  // Auto-refresh every 10 seconds + device health check
  useFocusEffect(
    useCallback(() => {
      const id = setInterval(async () => {
        try { await checkDeviceHealth(); } catch { /* ignore */ }
        await refresh();
      }, 10000);
      return () => clearInterval(id);
    }, [refresh])
  );

  // Merge devices + keys for display
  const mergedDevices = useMemo(() => {
    const keyMap = new Map();
    (Array.isArray(deviceKeys) ? deviceKeys : []).forEach((k) => {
      keyMap.set(k.device_id, k);
    });

    const devMap = new Map();
    (Array.isArray(devices) ? devices : []).forEach((d) => {
      devMap.set(d.device_unique_id, d);
    });

    // Start with device keys (they represent registered IoT devices)
    const result = [];
    const seen = new Set();
    for (const k of (Array.isArray(deviceKeys) ? deviceKeys : [])) {
      const dev = devMap.get(k.device_id);
      seen.add(k.device_id);
      result.push({
        keyId: k.id,
        deviceId: k.device_id,
        apiKeyMasked: k.api_key_masked ?? '****',
        isActive: k.is_active,
        keyCreatedAt: k.created_at,
        dbDeviceId: dev?.device_id ?? k.db_device_id ?? null,
        battery: dev?.last_battery_level ?? k.last_battery_level ?? null,
        connectionStatus: dev?.connection_status ?? k.connection_status ?? 'OFFLINE',
        lastSeen: dev?.last_seen ?? k.last_seen ?? null,
        cattleName: dev?.cattle_name ?? k.cattle_name ?? null,
        cattleId: dev?.cattle_id ?? k.cattle_id ?? null,
        ownerName: dev?.owner_name ?? null,
        farmName: dev?.farm_name ?? null,
      });
    }

    // Add devices that are not in device_keys
    for (const d of (Array.isArray(devices) ? devices : [])) {
      if (!seen.has(d.device_unique_id)) {
        result.push({
          keyId: null,
          deviceId: d.device_unique_id,
          apiKeyMasked: null,
          isActive: null,
          keyCreatedAt: null,
          dbDeviceId: d.device_id,
          battery: d.last_battery_level,
          connectionStatus: d.connection_status ?? 'OFFLINE',
          lastSeen: d.last_seen,
          cattleName: d.cattle_name ?? null,
          cattleId: d.cattle_id ?? null,
          ownerName: d.owner_name ?? null,
          farmName: d.farm_name ?? null,
        });
      }
    }

    return result;
  }, [devices, deviceKeys]);

  const handleRegister = async () => {
    if (!newDeviceId.trim()) {
      setRegisterError('Device ID is required (e.g. GG001).');
      return;
    }
    if (!newApiKey.trim()) {
      setRegisterError('API key is required.');
      return;
    }
    setRegisterError('');
    setRegistering(true);
    try {
      await registerDeviceKey({ device_id: newDeviceId.trim(), api_key: newApiKey.trim() });
      setRegisterOpen(false);
      setNewDeviceId('');
      setNewApiKey('');
      await refresh();
    } catch (e) {
      setRegisterError(e.message || 'Registration failed.');
    } finally {
      setRegistering(false);
    }
  };

  const handleDelete = (item) => {
    if (!item.keyId) return;
    Alert.alert(
      'Delete Device Key',
      `Remove ${item.deviceId}? The tracker will no longer be able to send GPS data.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDeviceKey({ id: item.keyId });
              await refresh();
            } catch (e) {
              Alert.alert('Error', e.message || 'Could not delete device key.');
            }
          },
        },
      ]
    );
  };

  const renderDevice = ({ item }) => {
    const statusColor = getStatusColor(item.connectionStatus);
    const batteryColor = getBatteryColor(item.battery);
    const lastSeenText = formatLastSeen(item.lastSeen);

    return (
      <Card padded style={styles.deviceCard}>
        <View style={styles.deviceHeader}>
          <View style={styles.deviceIdRow}>
            <View style={[styles.deviceIcon, { backgroundColor: statusColor + '20' }]}>
              <Ionicons name="hardware-chip" size={20} color={statusColor} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[typography.bodyLg, styles.deviceIdText]}>{item.deviceId}</Text>
              {item.apiKeyMasked ? (
                <Text style={[typography.bodyMd, { color: colors.textMuted }]}>
                  Key: {item.apiKeyMasked}
                </Text>
              ) : null}
            </View>
            <StatusPill
              label={item.connectionStatus ?? 'UNKNOWN'}
              color={statusColor}
            />
          </View>
        </View>

        <View style={styles.deviceStats}>
          {/* Battery */}
          <View style={styles.statItem}>
            <Ionicons
              name={getBatteryIcon(item.battery)}
              size={16}
              color={batteryColor}
            />
            <Text style={[typography.bodyMd, { color: batteryColor, marginLeft: 4 }]}>
              {item.battery != null ? `${item.battery}%` : '—'}
            </Text>
          </View>

          {/* Last Seen */}
          <View style={styles.statItem}>
            <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
            <Text style={[typography.bodyMd, { color: colors.textSecondary, marginLeft: 4 }]}>
              {lastSeenText}
            </Text>
          </View>

          {/* Assigned Cattle */}
          <View style={styles.statItem}>
            <Text style={{ fontSize: 14 }}>🐄</Text>
            <Text style={[typography.bodyMd, { color: colors.textSecondary, marginLeft: 4 }]} numberOfLines={1}>
              {item.cattleName || 'Unassigned'}
            </Text>
          </View>
        </View>

        {/* Owner / Farm info */}
        {(item.ownerName || item.farmName) ? (
          <View style={styles.ownerRow}>
            <Ionicons name="person-outline" size={14} color={colors.textMuted} />
            <Text style={[typography.bodyMd, { color: colors.textMuted, marginLeft: 4 }]} numberOfLines={1}>
              {[item.ownerName, item.farmName].filter(Boolean).join(' · ')}
            </Text>
          </View>
        ) : null}

        {/* Actions */}
        {item.keyId ? (
          <View style={styles.deviceActions}>
            <Pressable
              style={styles.deleteBtn}
              onPress={() => handleDelete(item)}
              hitSlop={8}
            >
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
              <Text style={[typography.labelSm, { color: colors.danger, marginLeft: 4 }]}>
                Remove
              </Text>
            </Pressable>
          </View>
        ) : null}
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard"
        avatarUri={avatarUri}
        onMenuPress={() => navigation.toggleDrawer()}
      />
      <ScreenHeader
        title="Devices"
        subtitle="Manage GPS tracker devices and monitor their health."
      />

      <View style={styles.container}>
        {/* Stats bar */}
        <View style={styles.statsBar}>
          <StatBox
            icon="hardware-chip"
            label="Total"
            value={mergedDevices.length}
            color={colors.primary}
          />
          <StatBox
            icon="checkmark-circle"
            label="Online"
            value={mergedDevices.filter((d) => d.connectionStatus === 'ONLINE').length}
            color={colors.success}
          />
          <StatBox
            icon="alert-circle"
            label="Low Battery"
            value={mergedDevices.filter((d) => d.connectionStatus === 'LOW_BATTERY').length}
            color={colors.warning}
          />
          <StatBox
            icon="close-circle"
            label="Offline"
            value={mergedDevices.filter((d) => d.connectionStatus === 'OFFLINE').length}
            color={colors.danger}
          />
        </View>

        {/* Action buttons */}
        <View style={styles.actionRow}>
          <CustomButton
            label="Register Tracker"
            leftIcon={<Ionicons name="add-circle-outline" size={18} color={colors.white} />}
            fullWidth={false}
            onPress={() => {
              setRegisterOpen(true);
              setRegisterError('');
              setNewDeviceId('');
              setNewApiKey('');
            }}
            style={{ marginBottom: spacing.md, marginRight: spacing.sm, flex: 1 }}
          />
          <Pressable
            onPress={() => {
              setLoading(true);
              refresh();
            }}
            style={({ pressed }) => [
              {
                width: 48,
                height: 48,
                borderRadius: 12,
                backgroundColor: colors.white,
                borderWidth: 1.5,
                borderColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: spacing.md,
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            {loading && mergedDevices.length > 0 ? (
              <ActivityIndicator color={colors.primary} size="small" />
            ) : (
              <Ionicons name="refresh" size={22} color={colors.primary} />
            )}
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={[typography.bodyMd, { color: colors.danger, marginBottom: spacing.md }]}>
              {error}
            </Text>
            <CustomButton label="Retry" fullWidth={false} onPress={refresh} />
          </View>
        ) : mergedDevices.length === 0 ? (
          <View style={styles.center}>
            <Ionicons name="hardware-chip-outline" size={48} color={colors.textMuted} />
            <Text style={[typography.bodyLg, { color: colors.textSecondary, marginTop: spacing.md, textAlign: 'center' }]}>
              No tracker devices registered.{'\n'}Tap "Register Tracker" to add your first ESP32 device.
            </Text>
          </View>
        ) : (
          <FlatList
            data={mergedDevices}
            keyExtractor={(item) => String(item.deviceId)}
            renderItem={renderDevice}
            contentContainerStyle={{ paddingBottom: spacing.xl }}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      {/* Register Device Modal */}
      <Modal visible={registerOpen} transparent animationType="fade" onRequestClose={() => setRegisterOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setRegisterOpen(false)} />
        <View style={styles.modalSheet}>
          <Text style={[typography.headlineSm, { color: colors.textPrimary, marginBottom: spacing.md }]}>
            Register Tracker Device
          </Text>
          <Text style={[typography.bodyMd, { color: colors.textSecondary, marginBottom: spacing.lg }]}>
            Enter the device ID and API key configured in the ESP32 firmware. Both must match exactly.
          </Text>

          {registerError ? (
            <Text style={[typography.bodyMd, { color: colors.danger, marginBottom: spacing.md }]}>
              {registerError}
            </Text>
          ) : null}

          <InputField
            label="Device ID"
            value={newDeviceId}
            onChangeText={setNewDeviceId}
            placeholder="e.g. GG001"
            leftIconName="hardware-chip-outline"
          />
          <View style={{ height: spacing.md }} />
          <InputField
            label="API Key"
            value={newApiKey}
            onChangeText={setNewApiKey}
            placeholder="Secret key from firmware"
            leftIconName="key-outline"
            secureTextEntry
          />
          <View style={{ height: spacing.lg }} />

          <View style={styles.modalActions}>
            <CustomButton
              label="Register"
              fullWidth={false}
              loading={registering}
              onPress={handleRegister}
              style={{ flex: 1, marginRight: spacing.sm }}
            />
            <CustomButton
              label="Cancel"
              variant="secondary"
              fullWidth={false}
              onPress={() => setRegisterOpen(false)}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function StatBox({ icon, label, value, color }) {
  return (
    <View style={styles.statBox}>
      <View style={[styles.statIconWrap, { backgroundColor: color + '18' }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={[typography.headlineSm, { color: colors.textPrimary }]}>{value}</Text>
      <Text style={[typography.labelSm, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

function getStatusColor(status) {
  switch (status) {
    case 'ONLINE': return colors.success ?? '#4CAF50';
    case 'LOW_BATTERY': return colors.warning ?? '#FB8C00';
    case 'OFFLINE': return colors.danger ?? '#E53935';
    default: return colors.textMuted ?? '#999';
  }
}

function getBatteryColor(pct) {
  if (pct == null) return colors.textMuted ?? '#999';
  if (pct >= 50) return colors.success ?? '#4CAF50';
  if (pct >= 20) return colors.warning ?? '#FB8C00';
  return colors.danger ?? '#E53935';
}

function getBatteryIcon(pct) {
  if (pct == null) return 'battery-dead-outline';
  if (pct >= 80) return 'battery-full';
  if (pct >= 50) return 'battery-half';
  if (pct >= 20) return 'battery-half';
  return 'battery-dead';
}

function formatLastSeen(ts) {
  if (!ts) return 'Never';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  const now = Date.now();
  const diff = Math.floor((now - d.getTime()) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.appBackground },
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    paddingVertical: spacing.sm,
    marginHorizontal: 3,
    ...shadows.level1,
  },
  statIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  deviceCard: {
    marginBottom: spacing.md,
  },
  deviceHeader: {
    marginBottom: spacing.sm,
  },
  deviceIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deviceIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  deviceIdText: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  deviceStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ownerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  deviceActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  modalSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.white,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    ...shadows.level2,
  },
  modalActions: {
    flexDirection: 'row',
  },
});
