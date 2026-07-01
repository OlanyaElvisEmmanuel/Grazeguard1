import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

import {
  Card,
  CustomButton,
  Header,
  ScreenHeader,
  InputField,
} from '../../components';
import {
  getUser,
  updateUser,
  getTrackingMode,
  setTrackingMode,
  getWarningBuffer,
  setWarningBuffer,
  uploadAvatar,
  changePassword,
  deleteOwnAccount,
  logout,
} from '../../services/api';
import { getImageUrl } from '../../services/apiCore';
import { getSession, clearSession, saveSession } from '../../services/session';
import { colors, radii, spacing, typography } from '../../theme';

/**
 * AdminProfileScreen - pushed stack screen reached from the header avatar.
 *
 * Sections (top → bottom):
 *  - Back button + title + subtitle
 *  - Profile card: avatar, name, role, "Super Admin" badge, contact rows
 *  - Green System Status card with counters
 *  - Manage Account card with 3 rows
 *  - Notifications card with 3 toggles
 *  - Outlined Logout button at the bottom
 */
export default function AdminSettingsScreen({ navigation }) {
  const [profile, setProfile] = useState(null);
  const [trackingMode, setTrackingModeLocal] = useState(null); // 'real' | 'simulation' | null (loading)
  const [switchingMode, setSwitchingMode] = useState(false);
  const [warningBuffer, setWarningBufferLocal] = useState('20');
  const [savingBuffer, setSavingBuffer] = useState(false);

  const [toggles, setToggles] = useState({});
  const [editOpen, setEditOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await getSession();
        if (!s?.user_id) return;
        const res = await getUser({ user_id: s.user_id });
        if (!mounted) return;
        const p = res?.data ?? null;
        setProfile(p);
        setName(p?.name ?? '');
        setPhone(p?.phone_number ?? p?.phone ?? '');
      } catch (e) {}

      try {
        const tr = await getTrackingMode();
        if (mounted) setTrackingModeLocal(tr?.data?.tracking_mode ?? 'simulation');
      } catch {
        if (mounted) setTrackingModeLocal('simulation');
      }

      try {
        const wb = await getWarningBuffer();
        if (mounted) setWarningBufferLocal(String(wb?.data?.warning_buffer_m ?? '20'));
      } catch {
        if (mounted) setWarningBufferLocal('20');
      }

    })();
    return () => {
      mounted = false;
    };
  }, []);

  const display = useMemo(() => {
    const name = profile?.name ?? 'Admin';
    const email = profile?.email ?? '—';
    const phone = profile?.phone_number ?? profile?.phone ?? '—';
    const roleRaw = String(profile?.role ?? 'admin').toLowerCase();
    return {
      name,
      email,
      phone,
      role: roleRaw === 'admin' ? 'Administrator' : roleRaw,
      badge: roleRaw === 'admin' ? 'Super Admin' : 'User',
      avatarUri: profile?.avatar_uri ?? profile?.avatarUri ?? null,
      location: 'Gulu, Uganda',
    };
  }, [profile]);

  
  const handleToggleMode = async (wantReal) => {
    const newMode = wantReal ? 'real' : 'simulation';
    const label = wantReal ? 'Real GPS Mode' : 'Simulation Mode';
    const desc = wantReal
      ? 'Cattle positions will come from real ESP32 GPS trackers. Simulation movement will stop.'
      : 'Cattle positions will be simulated. Use this for demos or when trackers are not deployed.';

    Alert.alert(
      `Switch to ${label}?`,
      desc,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Switch',
          onPress: async () => {
            setSwitchingMode(true);
            try {
              const res = await setTrackingMode({ mode: newMode });
              setTrackingModeLocal(res?.data?.tracking_mode ?? newMode);
            } catch (e) {
              Alert.alert('Error', e.message || 'Could not change tracking mode.');
            } finally {
              setSwitchingMode(false);
            }
          },
        },
      ]
    );
  };

  const handleSaveBuffer = async () => {
    const val = Number(warningBuffer);
    if (isNaN(val) || val < 1) {
      alert("Please enter a valid number greater than 0");
      return;
    }
    setSavingBuffer(true);
    try {
      await setWarningBuffer({ distance_m: val });
      alert("Warning buffer updated successfully.");
    } catch (e) {
      alert(e.message || "Failed to save warning buffer.");
    } finally {
      setSavingBuffer(false);
    }
  };

  const isRealMode = trackingMode === 'real';

  const refresh = async () => {
    try {
      const s = await getSession();
      if (!s?.user_id) return;
      const res = await getUser({ user_id: s.user_id });
      const p = res?.data ?? null;
      setProfile(p);
      setName(p?.name ?? '');
      setPhone(p?.phone_number ?? p?.phone ?? '');
      await saveSession({ ...s, ...p });
    } catch {
      // ignore
    }
  };

  const handlePickPhoto = async () => {
    setUploading(true);
    try {
      const perms = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perms?.granted) return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        base64: true,
        allowsEditing: true,
        aspect: [1, 1],
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      const base64 = asset?.base64;
      if (!base64) return;
      const mime = asset?.mimeType || 'image/jpeg';
      await uploadAvatar({ image_base64: base64, mime });
      await refresh();
    } finally {
      setUploading(false);
    }
  };

  const handleRemovePhoto = async () => {
    setUploading(true);
    try {
      await uploadAvatar({ action: 'remove', image_base64: null });
      await refresh();
    } finally {
      setUploading(false);
    }
  };

  const handleSaveInfo = async () => {
    setSaving(true);
    try {
      const s = await getSession();
      if (!s?.user_id) return;
      await updateUser({ user_id: s.user_id, name: name.trim(), phone: phone.trim() });
      await refresh();
      setEditOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePassword = async () => {
    if (!currentPassword || !newPassword || newPassword.length < 6) return;
    if (newPassword !== confirmPassword) {
      alert("New passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setEditOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') {
      setDeleteError('Please type DELETE to confirm.');
      return;
    }
    if (!deletePassword) {
      setDeleteError('Password is required.');
      return;
    }
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteOwnAccount({ password: deletePassword });
      await clearSession();
      setDeleteModalOpen(false);
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete account.');
      setDeleting(false);
    }
  };

  const systemStatus = useMemo(
    () => [
      { id: 'collars', label: 'Active Collars', value: '—' },
      { id: 'gateways', label: 'Gateways Online', value: '—' },
    ],
    [],
  );

  const accountMenu = useMemo(
    () => [
      {
        id: 'personal',
        icon: 'person-outline',
        label: 'Personal Information',
        description: 'Update name and phone',
      },
      {
        id: 'security',
        icon: 'lock-closed-outline',
        label: 'Security',
        description: 'Password reset and 2FA (not implemented)',
      },
    ],
    [],
  );

  const notificationPrefs = useMemo(
    () => [
      {
        id: 'breach',
        label: 'Breach Alerts',
        description: 'Push notifications for boundary breaches',
        defaultEnabled: true,
      },
      {
        id: 'health',
        label: 'Health Alerts',
        description: 'Push notifications for low battery / anomalies',
        defaultEnabled: true,
      },
    ],
    [],
  );

  useEffect(() => {
    // Initialize toggles once prefs are known.
    setToggles((prev) => {
      if (Object.keys(prev || {}).length) return prev;
      return Object.fromEntries(notificationPrefs.map((p) => [p.id, !!p.defaultEnabled]));
    });
  }, [notificationPrefs]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard"
        onMenuPress={() => navigation.toggleDrawer()}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="Settings & Profile"
          subtitle="Manage tracking mode, account details, and preferences."
        />



        {/* --- Profile card --------------------------------------------- */}
        <Card padded style={styles.profileCard}>
          <View style={styles.avatarRing}>
            {display.avatarUri ? (
              <Image source={{ uri: getImageUrl(display.avatarUri) }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Ionicons name="person" size={28} color={colors.textMuted} />
              </View>
            )}
          </View>
          <View style={[styles.profileActions, { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }]}>
            <Pressable
              onPress={handlePickPhoto}
              disabled={uploading}
              style={({ pressed }) => [
                styles.photoBtn,
                pressed && { opacity: 0.9 },
              ]}
            >
              <Ionicons name="camera-outline" size={16} color={colors.primary} />
              <Text style={[typography.labelMd, styles.photoBtnText]}>
                {uploading ? 'Uploading…' : 'Change profile photo'}
              </Text>
            </Pressable>

            {display.avatarUri ? (
              <Pressable
                onPress={handleRemovePhoto}
                disabled={uploading}
                style={({ pressed }) => [
                  styles.photoBtn,
                  { backgroundColor: colors.errorContainer },
                  pressed && { opacity: 0.9 },
                ]}
              >
                <Ionicons name="trash-outline" size={16} color={colors.danger} />
                <Text style={[typography.labelMd, styles.photoBtnText, { color: colors.danger }]}>
                  Remove
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => setEditOpen(true)}
              style={({ pressed }) => [
                styles.photoBtn,
                { backgroundColor: colors.surfaceContainerHigh },
                pressed && { opacity: 0.9 },
              ]}
            >
              <Ionicons name="pencil" size={16} color={colors.textSecondary} />
              <Text style={[typography.labelMd, styles.photoBtnText, { color: colors.textPrimary }]}>
                Edit profile
              </Text>
            </Pressable>
          </View>
          <Text style={[typography.headlineMd, styles.name]}>
            {display.name}
          </Text>
          <Text style={[typography.bodyMd, styles.role]}>
            {display.role}
          </Text>

          <View style={styles.badge}>
            <Ionicons
              name="shield-checkmark"
              size={14}
              color={colors.primary}
              style={styles.badgeIcon}
            />
            <Text style={[typography.labelMd, styles.badgeText]}>
              {display.badge}
            </Text>
          </View>

          <View style={styles.profileDivider} />

          <ContactRow icon="mail-outline" text={display.email} />
          <ContactRow icon="call-outline" text={display.phone} />
          <ContactRow icon="business-outline" text={display.location} />
        </Card>

        {/* --- System status (green card) ------------------------------ */}
        <Card
          padded
          style={[styles.systemCard, { backgroundColor: colors.primary }]}
        >
          <View style={styles.systemTitleRow}>
            <Ionicons
              name="pulse"
              size={16}
              color={colors.white}
              style={styles.systemIcon}
            />
            <Text style={[typography.headlineSm, styles.systemTitle]}>
              System Status
            </Text>
          </View>
          <View style={styles.systemDivider} />
          <View style={styles.systemGrid}>
            {systemStatus.map((item, i) => (
              <View
                key={item.id}
                style={[styles.systemCell, i === 1 && styles.systemCellRight]}
              >
                <Text style={[typography.labelMd, styles.systemLabel]}>
                  {item.label}
                </Text>
                <Text style={[typography.headlineLg, styles.systemValue]}>
                  {item.value}
                </Text>
              </View>
            ))}
          </View>
        </Card>

        {/* --- Manage Account ------------------------------------------ */}
        <Card padded style={styles.sectionCard}>
          <Text style={[typography.headlineSm, styles.sectionTitle]}>
            Manage Account
          </Text>
          <View style={styles.sectionDivider} />
          {accountMenu.map((item, i) => (
            <View key={item.id}>
              <Pressable
                onPress={() => setEditOpen(true)}
                style={({ pressed }) => [
                  styles.menuRow,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.menuIconWrap}>
                  <Ionicons
                    name={item.icon}
                    size={18}
                    color={colors.textSecondary}
                  />
                </View>
                <View style={styles.menuText}>
                  <Text style={[typography.bodyLg, styles.menuLabel]}>
                    {item.label}
                  </Text>
                  <Text style={[typography.bodyMd, styles.menuDescription]}>
                    {item.description}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textMuted}
                />
              </Pressable>
              {i < accountMenu.length - 1 ? (
                <View style={styles.menuDivider} />
              ) : null}
            </View>
          ))}
        </Card>

        {/* --- Notifications ------------------------------------------- */}
        <Card padded style={styles.sectionCard}>
          <Text style={[typography.headlineSm, styles.sectionTitle]}>
            Notifications
          </Text>
          <View style={styles.sectionDivider} />
          {notificationPrefs.map((pref, i) => (
            <View key={pref.id}>
              <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                  <Text style={[typography.bodyLg, styles.menuLabel]}>
                    {pref.label}
                  </Text>
                  <Text style={[typography.bodyMd, styles.menuDescription]}>
                    {pref.description}
                  </Text>
                </View>
                <Switch
                  value={!!toggles[pref.id]}
                  onValueChange={(v) =>
                    setToggles((prev) => ({ ...prev, [pref.id]: v }))
                  }
                  thumbColor={colors.white}
                  trackColor={{
                    true: colors.primary,
                    false: colors.surfaceContainerHigh,
                  }}
                  ios_backgroundColor={colors.surfaceContainerHigh}
                />
              </View>
              {i < notificationPrefs.length - 1 ? (
                <View style={styles.menuDivider} />
              ) : null}
            </View>
          ))}
        </Card>

        {/* === Warning Buffer === */}
        <Card padded style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.iconWrap, { backgroundColor: '#FFF3E0' }]}>
              <Ionicons
                name="warning-outline"
                size={18}
                color="#E65100"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[typography.bodyLg, styles.rowTitle]}>Warning Buffer</Text>
              <Text style={[typography.bodyMd, styles.rowDesc]}>
                Distance (in meters) inside the boundary where cattle are marked as 'warning'.
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm }}>
            <View style={{ flex: 1, marginRight: spacing.md }}>
              <InputField
                value={warningBuffer}
                onChangeText={setWarningBufferLocal}
                placeholder="20"
                keyboardType="numeric"
              />
            </View>
            <CustomButton
              label="Save"
              fullWidth={false}
              loading={savingBuffer}
              onPress={handleSaveBuffer}
            />
          </View>
        </Card>

        {/* === Tracking Mode === */}
        <Card padded style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.iconWrap, { backgroundColor: isRealMode ? '#E8F5E9' : '#FFF3E0' }]}>
              <Ionicons
                name={isRealMode ? 'navigate' : 'play-circle'}
                size={18}
                color={isRealMode ? '#2E7D32' : '#E65100'}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[typography.bodyLg, styles.rowTitle]}>Tracking Mode</Text>
              <Text style={[typography.bodyMd, styles.rowDesc]}>
                {trackingMode === null
                  ? 'Loading...'
                  : isRealMode
                  ? 'Real GPS — positions come from ESP32 trackers.'
                  : 'Simulation — positions are auto-generated for demo.'}
              </Text>
            </View>
          </View>

          <View style={styles.modeToggle}>
            <View style={styles.modeOption}>
              <View style={[styles.modeDot, !isRealMode && styles.modeDotActive]} />
              <Text style={[typography.bodyMd, !isRealMode && styles.modeTextActive]}>
                Simulation
              </Text>
            </View>

            {switchingMode ? (
              <ActivityIndicator size="small" color={colors.primary} style={{ marginHorizontal: spacing.md }} />
            ) : (
              <Switch
                value={isRealMode}
                onValueChange={handleToggleMode}
                trackColor={{ false: '#E0E0E0', true: colors.primary + '60' }}
                thumbColor={isRealMode ? colors.primary : '#BDBDBD'}
                disabled={trackingMode === null}
              />
            )}

            <View style={styles.modeOption}>
              <View style={[styles.modeDot, isRealMode && styles.modeDotActive]} />
              <Text style={[typography.bodyMd, isRealMode && styles.modeTextActive]}>
                Real GPS
              </Text>
            </View>
          </View>

          {isRealMode ? (
            <View style={styles.modeNote}>
              <Ionicons name="checkmark-circle" size={16} color="#2E7D32" />
              <Text style={[typography.bodyMd, { color: '#2E7D32', marginLeft: 6, flex: 1 }]}>
                Live GPS data is active. Ensure ESP32 trackers are powered and registered.
              </Text>
            </View>
          ) : (
            <View style={styles.modeNote}>
              <Ionicons name="information-circle" size={16} color="#E65100" />
              <Text style={[typography.bodyMd, { color: '#E65100', marginLeft: 6, flex: 1 }]}>
                Simulation mode. Cattle positions are automatically generated. Switch to Real GPS when trackers are deployed.
              </Text>
            </View>
          )}
        </Card>

        <CustomButton
          label="Delete Account"
          variant="secondary"
          leftIcon={
            <Ionicons name="trash-outline" size={18} color={colors.danger} />
          }
          onPress={() => {
            setDeletePassword('');
            setDeleteConfirmText('');
            setDeleteError('');
            setDeleteModalOpen(true);
          }}
          labelStyle={{ color: colors.danger }}
          style={{ borderColor: colors.danger, marginTop: spacing.md }}
        />

        <Modal transparent visible={editOpen} animationType="fade" onRequestClose={() => setEditOpen(false)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHead}>
                <Text style={[typography.headlineSm, { color: colors.textPrimary }]}>
                  Edit account
                </Text>
                <Pressable onPress={() => setEditOpen(false)} hitSlop={8}>
                  <Ionicons name="close" size={20} color={colors.textSecondary} />
                </Pressable>
              </View>

              <InputField label="Full Name" value={name} onChangeText={setName} />
              <View style={{ height: spacing.md }} />
              <InputField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              <View style={{ height: spacing.md }} />
              <CustomButton label="Save info" loading={saving} onPress={handleSaveInfo} />

              <View style={styles.modalDivider} />
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>
                Change password
              </Text>
              <View style={{ height: spacing.sm }} />
              <InputField label="Current password" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
              <View style={{ height: spacing.md }} />
              <InputField label="New password" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
              <View style={{ height: spacing.md }} />
              <InputField label="Confirm new password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry />
              <View style={{ height: spacing.md }} />
              <CustomButton
                label="Update password"
                variant="secondary"
                loading={saving}
                onPress={handleSavePassword}
              />
            </View>
          </View>
        </Modal>

        {/* Delete Account Modal */}
        <Modal transparent visible={deleteModalOpen} animationType="fade" onRequestClose={() => setDeleteModalOpen(false)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHead}>
                <Text style={[typography.headlineSm, { color: colors.danger }]}>
                  Delete Account
                </Text>
                <Pressable onPress={() => setDeleteModalOpen(false)} hitSlop={8}>
                  <Ionicons name="close" size={20} color={colors.textSecondary} />
                </Pressable>
              </View>
              <Text style={[typography.bodyMd, { marginBottom: spacing.md, color: colors.textSecondary }]}>
                This action is permanent and cannot be undone. All your data will be erased.
              </Text>
              {deleteError ? (
                <Text style={[typography.bodySm, { color: colors.danger, marginBottom: spacing.sm }]}>
                  {deleteError}
                </Text>
              ) : null}
              <InputField 
                label="Enter current password:" 
                value={deletePassword} 
                onChangeText={setDeletePassword} 
                secureTextEntry 
              />
              <View style={{ height: spacing.md }} />
              <InputField 
                label="Type DELETE to confirm:" 
                value={deleteConfirmText} 
                onChangeText={setDeleteConfirmText} 
              />
              <View style={{ height: spacing.lg }} />
              <CustomButton 
                label="Permanently Delete Account" 
                variant="secondary"
                loading={deleting} 
                onPress={handleDeleteAccount} 
                labelStyle={{ color: colors.danger }}
                style={{ borderColor: colors.danger }}
                disabled={deleteConfirmText !== 'DELETE'}
              />
            </View>
          </View>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
}

function ContactRow({ icon, text }) {
  return (
    <View style={styles.contactRow}>
      <Ionicons
        name={icon}
        size={18}
        color={colors.textSecondary}
        style={styles.contactIcon}
      />
      <Text style={[typography.bodyLg, styles.contactText]} numberOfLines={1}>
        {text}
      </Text>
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
    paddingTop: spacing.md,
    paddingBottom: spacing.xl + spacing.lg,
  },

  card: { marginBottom: spacing.md },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  modeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceContainerLow ?? '#F5F5F5',
    borderRadius: radii.lg,
    marginBottom: spacing.sm,
  },
  modeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
  },
  modeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#BDBDBD',
    marginRight: 6,
  },
  modeDotActive: {
    backgroundColor: colors.primary,
  },
  modeTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  modeNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  rowTitle: { color: colors.textPrimary, fontWeight: '700' },
  rowDesc: { color: colors.textSecondary, marginTop: 2 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondaryLight,
    marginRight: spacing.md,
  },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  titleText: {
    flex: 1,
    marginLeft: spacing.md,
  },
  title: {
    color: colors.textPrimary,
  },
  subtitle: {
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },

  // Profile card
  profileCard: {
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  avatarRing: {
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 3,
    borderColor: colors.primary,
    padding: 4,
    marginBottom: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 100,
    backgroundColor: colors.surfaceContainer,
    alignSelf: 'center',
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    color: colors.textPrimary,
  },
  role: {
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.secondaryLight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    marginTop: spacing.sm,
  },
  badgeIcon: {
    marginRight: spacing.xs + 2,
  },
  badgeText: {
    color: colors.primaryDark,
    textTransform: 'none',
    fontSize: 12,
  },
  profileDivider: {
    alignSelf: 'stretch',
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  profileActions: {
    marginTop: spacing.md,
    marginBottom: spacing.md,
    width: '100%',
  },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.secondaryLight,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    gap: spacing.xs,
  },
  photoBtnText: {
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: '600',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    marginBottom: spacing.sm,
  },
  contactIcon: {
    marginRight: spacing.sm,
  },
  contactText: {
    color: colors.textPrimary,
    flex: 1,
  },

  // System status card
  systemCard: {
    marginTop: spacing.md,
    borderColor: colors.primary,
  },
  systemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  systemIcon: {
    marginRight: spacing.sm,
  },
  systemTitle: {
    color: colors.white,
  },
  systemDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginVertical: spacing.sm + 2,
  },
  systemGrid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  systemCell: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  systemCellRight: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: 'rgba(255,255,255,0.25)',
    paddingLeft: spacing.md,
    paddingRight: 0,
  },
  systemLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
  },
  systemValue: {
    color: colors.white,
    marginTop: spacing.xs,
  },

  // Section cards (Manage Account, Notifications)
  sectionCard: {
    marginTop: spacing.md,
  },
  sectionTitle: {
    color: colors.textPrimary,
  },
  sectionDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  menuText: {
    flex: 1,
  },
  menuLabel: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  menuDescription: {
    color: colors.textSecondary,
    marginTop: 2,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: 36 + spacing.md,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
  },
  toggleText: {
    flex: 1,
    marginRight: spacing.md,
  },
  pressed: {
    opacity: 0.8,
  },

  // Logout
  logoutBtn: {
    marginTop: spacing.lg,
    borderColor: colors.danger,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  modalDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.lg,
  },
});
