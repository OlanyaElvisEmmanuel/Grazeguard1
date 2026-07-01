import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Switch,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Card, Header, InputField, CustomButton } from '../components';
import { getUser, deleteOwnAccount, logout } from '../services/api';
import { clearSession, getSession } from '../services/session';
import { colors, spacing, typography, radii } from '../theme';

export default function ProfileScreen({ navigation }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState({
    pushEnabled: true,
    emailEnabled: false,
    criticalOnly: false,
  });

  const profileMenu = [
    {
      id: 'account',
      label: 'Account',
      description: 'Profile details & security',
      icon: 'person-circle-outline',
    },
    {
      id: 'notifications',
      label: 'Notifications',
      description: 'Alerts & push settings',
      icon: 'notifications-outline',
    },
    {
      id: 'help',
      label: 'Help',
      description: 'Support & documentation',
      icon: 'help-circle-outline',
    },
  ];

  useFocusEffect(
    useCallback(() => {
      loadProfile();
      loadNotifPrefs();
    }, [])
  );

  const loadNotifPrefs = async () => {
    try {
      const stored = await AsyncStorage.getItem('csts.notifPrefs');
      if (stored) {
        setNotifPrefs(JSON.parse(stored));
      }
    } catch {}
  };

  const saveNotifPrefs = async (newPrefs) => {
    setNotifPrefs(newPrefs);
    try {
      await AsyncStorage.setItem('csts.notifPrefs', JSON.stringify(newPrefs));
    } catch {}
  };

  const togglePref = (key) => {
    saveNotifPrefs({ ...notifPrefs, [key]: !notifPrefs[key] });
  };

  const loadProfile = async () => {
    setLoading(true);
    setError('');
    try {
      const session = await getSession();
      if (!session?.user_id) {
        throw new Error('No active session.');
      }

      const res = await getUser({ user_id: session.user_id });
      setUser(res?.data ?? session);
    } catch (err) {
      setError(err.message || 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleMenuPress = (item) => {
    if (item.id === 'account') {
      navigation.navigate('EditProfile');
    } else if (item.id === 'notifications') {
      setNotifModalOpen(true);
    } else if (item.id === 'help') {
      navigation.navigate('Help');
    }
  };

  const handleLogout = async () => {
    try { await logout(); } catch (e) {}
    await clearSession();
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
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

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard"
        avatarUri={null}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.stateWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[typography.bodyMd, styles.stateText]}>
              Loading profile...
            </Text>
          </View>
        ) : null}
        {error ? (
          <Text style={[typography.bodyMd, styles.errorText]}>{error}</Text>
        ) : null}

        <Card padded style={styles.profileCard}>
          <View style={styles.avatarRing}>
            {user?.avatar_uri || user?.avatarUri ? (
              <Image source={{ uri: user.avatar_uri || user.avatarUri }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Ionicons name="person" size={40} color={colors.textSecondary} />
              </View>
            )}
          </View>
          <Text style={[typography.headlineLg, styles.name]}>
            {user?.name ?? 'Unknown User'}
          </Text>
          <Text style={[typography.bodyLg, styles.role]}>
            {user?.role === 'admin' ? 'Administrator' : 'Farmer'}
          </Text>
          {user?.role === 'farmer' && user?.herdsman_phone_number ? (
            <Text style={[typography.bodyMd, styles.role, { marginTop: 4 }]}>
              Herdsman: {user.herdsman_phone_number}
            </Text>
          ) : null}
        </Card>

        <Card padded={false} style={styles.menuCard}>
          {profileMenu.map((item, i) => (
            <View key={item.id}>
              <Pressable
                style={({ pressed }) => [
                  styles.menuRow,
                  pressed && styles.menuRowPressed,
                ]}
                onPress={() => handleMenuPress(item)}
              >
                <View style={styles.menuIconWrap}>
                  <Ionicons
                    name={item.icon}
                    size={22}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.menuText}>
                  <Text
                    style={[typography.headlineSm, styles.menuLabel]}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={[typography.bodyMd, styles.menuDescription]}
                  >
                    {item.description}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={colors.textMuted}
                />
              </Pressable>
              {i < profileMenu.length - 1 ? (
                <View style={styles.menuDivider} />
              ) : null}
            </View>
          ))}
        </Card>

        <Card padded style={styles.logoutCard}>
          <Pressable
            style={({ pressed }) => [
              styles.logoutRow,
              pressed && styles.menuRowPressed,
            ]}
            onPress={handleLogout}
          >
            <Ionicons
              name="log-out-outline"
              size={22}
              color={colors.danger}
            />
            <Text style={[typography.headlineSm, styles.logoutLabel]}>
              Logout
            </Text>
          </Pressable>
        </Card>

        <Card padded style={styles.logoutCard}>
          <Pressable
            style={({ pressed }) => [
              styles.logoutRow,
              pressed && styles.menuRowPressed,
            ]}
            onPress={() => {
              setDeletePassword('');
              setDeleteConfirmText('');
              setDeleteError('');
              setDeleteModalOpen(true);
            }}
          >
            <Ionicons
              name="trash-outline"
              size={22}
              color={colors.danger}
            />
            <Text style={[typography.headlineSm, styles.logoutLabel]}>
              Delete Account
            </Text>
          </Pressable>
        </Card>
      </ScrollView>

      {/* Delete Account Modal */}
      <Modal transparent visible={deleteModalOpen} animationType="fade" onRequestClose={() => setDeleteModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <View style={styles.modalWarningIcon}>
                <Ionicons name="warning" size={36} color={colors.danger} />
              </View>
              <Pressable onPress={() => setDeleteModalOpen(false)} hitSlop={8} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>
            <Text style={[typography.headlineMd, { color: colors.textPrimary, marginBottom: spacing.xs, textAlign: 'center' }]}>
              Delete Account
            </Text>
            <Text style={[typography.bodyMd, { marginBottom: spacing.lg, color: colors.textSecondary, textAlign: 'center' }]}>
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

      {/* Notification Settings Modal */}
      <Modal transparent visible={notifModalOpen} animationType="slide" onRequestClose={() => setNotifModalOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setNotifModalOpen(false)} />
        <View style={styles.modalSheet}>
          <View style={styles.modalHeadSheet}>
            <Text style={[typography.headlineSm, { color: colors.textPrimary }]}>Notification Settings</Text>
            <Pressable onPress={() => setNotifModalOpen(false)} hitSlop={8}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>
          
          <View style={styles.notifRow}>
            <View style={styles.notifText}>
              <Text style={[typography.bodyLg, { color: colors.textPrimary }]}>Push Notifications</Text>
              <Text style={[typography.bodySm, { color: colors.textSecondary }]}>Receive alerts on your device</Text>
            </View>
            <Switch
              value={notifPrefs.pushEnabled}
              onValueChange={() => togglePref('pushEnabled')}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.white}
            />
          </View>
          <View style={styles.menuDivider} />

          <View style={styles.notifRow}>
            <View style={styles.notifText}>
              <Text style={[typography.bodyLg, { color: colors.textPrimary }]}>Email Summaries</Text>
              <Text style={[typography.bodySm, { color: colors.textSecondary }]}>Receive daily status reports</Text>
            </View>
            <Switch
              value={notifPrefs.emailEnabled}
              onValueChange={() => togglePref('emailEnabled')}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.white}
            />
          </View>
          <View style={styles.menuDivider} />

          <View style={styles.notifRow}>
            <View style={styles.notifText}>
              <Text style={[typography.bodyLg, { color: colors.textPrimary }]}>Critical Alerts Only</Text>
              <Text style={[typography.bodySm, { color: colors.textSecondary }]}>Mute warnings and safe statuses</Text>
            </View>
            <Switch
              value={notifPrefs.criticalOnly}
              onValueChange={() => togglePref('criticalOnly')}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.white}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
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
    paddingBottom: spacing.xl,
  },
  profileCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl - 4,
  },
  avatarRing: {
    width: 124,
    height: 124,
    borderRadius: 62,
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
    marginBottom: spacing.xs,
  },
  role: {
    color: colors.textSecondary,
  },
  menuCard: {
    marginTop: spacing.md,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  menuRowPressed: {
    backgroundColor: colors.surfaceContainerLow,
  },
  menuIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  menuText: {
    flex: 1,
  },
  menuLabel: {
    color: colors.textPrimary,
  },
  menuDescription: {
    color: colors.textSecondary,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: spacing.md + 44 + spacing.md, // align under text
  },
  logoutCard: {
    marginTop: spacing.md,
  },
  logoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutLabel: {
    color: colors.danger,
    marginLeft: spacing.sm,
  },
  stateWrap: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  stateText: {
    marginTop: spacing.sm,
    color: colors.textSecondary,
  },
  errorText: {
    color: colors.danger,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.white,
    borderRadius: radii.xl,
    padding: spacing.xl,
    paddingTop: spacing.lg,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    position: 'relative',
  },
  modalWarningIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(211, 47, 47, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  modalCloseBtn: {
    position: 'absolute',
    right: -spacing.sm,
    top: -spacing.xs,
  },
  modalSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  modalHeadSheet: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  notifText: {
    flex: 1,
    paddingRight: spacing.md,
  },
});
