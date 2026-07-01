import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Card, CustomButton, Header, InputField } from '../../components';
import { createUser, setFarmGeofencePolygon } from '../../services/api';
import { getSession } from '../../services/session';
import { colors, radii, spacing, typography } from '../../theme';

export default function AdminAddUserScreen({ navigation, route }) {
  const [avatarUri, setAvatarUri] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('farmer'); // 'farmer' | 'admin'
  const [farmName, setFarmName] = useState('');
  const [herdsmanPhone, setHerdsmanPhone] = useState('');
  const [farmGeofence, setFarmGeofence] = useState({ coordinates: [], shapeType: 'polygon', shapeMeta: null });

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await getSession();
        if (!mounted) return;
        setAvatarUri(s?.avatarUri ?? null);
      } catch {
        // ignore
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (route.params?.savedFarmGeofence) {
      setFarmGeofence(route.params.savedFarmGeofence);
      if (route.params.draftState) {
        setName(route.params.draftState.name ?? '');
        setPhone(route.params.draftState.phone ?? '');
        setEmail(route.params.draftState.email ?? '');
        setPassword(route.params.draftState.password ?? '');
        setRole(route.params.draftState.role ?? 'farmer');
        setFarmName(route.params.draftState.farmName ?? '');
        setHerdsmanPhone(route.params.draftState.herdsmanPhone ?? '');
      }
      navigation.setParams({ savedFarmGeofence: undefined, draftState: undefined });
    }
  }, [route.params?.savedFarmGeofence, navigation]);

  const canSave = useMemo(() => {
    return (
      name.trim().length >= 2 &&
      email.trim().includes('@') &&
      password.trim().length >= 4
    );
  }, [name, email, password]);

  async function handleSave() {
    if (saving) return;
    setError('');

    const n = name.trim();
    const e = email.trim();
    const p = password.trim();
    if (n.length < 2) return setError('Name is required.');
    if (!e.includes('@')) return setError('Enter a valid email address.');
    if (p.length < 4) return setError('Password must be at least 4 characters.');

    setSaving(true);
    try {
      const created = await createUser({
        name: n,
        phone: phone.trim(),
        email: e,
        password: p,
        role,
        farm_name: role === 'farmer' ? farmName.trim() || null : null,
        herdsman_phone: role === 'farmer' ? herdsmanPhone.trim() || null : null,
      });

      const newUserId = Number(created?.data?.user_id ?? 0);
      if (role === 'farmer' && newUserId && Array.isArray(farmGeofence.coordinates) && farmGeofence.coordinates.length >= 3) {
        await setFarmGeofencePolygon({
          owner_id: newUserId,
          coordinates: farmGeofence.coordinates,
          shape_type: farmGeofence.shapeType,
          shape_meta: farmGeofence.shapeMeta,
        });
      }
      navigation.goBack();
    } catch (e2) {
      setError(String(e2?.message || 'Failed to create user.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard"
        avatarUri={avatarUri}
        
        
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.titleRow}>
            <Pressable hitSlop={8} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
            </Pressable>
            <View style={styles.titleText}>
              <Text style={[typography.headlineLg, styles.title]}>
                Add New User
              </Text>
              <Text style={[typography.bodyMd, styles.subtitle]}>
                Create a farmer or admin account.
              </Text>
            </View>
          </View>

          <Card padded style={styles.card}>
            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <Text style={[typography.bodyMd, styles.errorText]}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.roleRow}>
              <Pressable
                onPress={() => setRole('farmer')}
                style={[
                  styles.roleChip,
                  role === 'farmer' && styles.roleChipSelected,
                ]}
              >
                <Text
                  style={[
                    typography.bodyMd,
                    styles.roleChipText,
                    role === 'farmer' && styles.roleChipTextSelected,
                  ]}
                >
                  Farmer
                </Text>
              </Pressable>
              <View style={{ width: spacing.sm }} />
              <Pressable
                onPress={() => setRole('admin')}
                style={[
                  styles.roleChip,
                  role === 'admin' && styles.roleChipSelected,
                ]}
              >
                <Text
                  style={[
                    typography.bodyMd,
                    styles.roleChipText,
                    role === 'admin' && styles.roleChipTextSelected,
                  ]}
                >
                  Admin
                </Text>
              </Pressable>
            </View>

            <InputField
              label="Full name"
              required
              value={name}
              onChangeText={setName}
              placeholder="e.g. John Okello"
            />
            <View style={styles.gap} />
            <InputField
              label="Phone number"
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. +256..."
              keyboardType="phone-pad"
            />
            <View style={styles.gap} />
            <InputField
              label="Email"
              required
              value={email}
              onChangeText={setEmail}
              placeholder="user@example.com"
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <View style={styles.gap} />
            <InputField
              label="Password"
              required
              value={password}
              onChangeText={setPassword}
              placeholder="Set a password"
              secureTextEntry
            />

            {role === 'farmer' ? (
              <>
                <View style={styles.gap} />
                <InputField
                  label="Farm name"
                  required
                  value={farmName}
                  onChangeText={setFarmName}
                  placeholder="e.g. Okello Ranch"
                />
                <View style={styles.gap} />
                <InputField
                  label="Herdsman Phone"
                  value={herdsmanPhone}
                  onChangeText={setHerdsmanPhone}
                  placeholder="e.g. +256..."
                  keyboardType="phone-pad"
                />
                <View style={styles.gap} />
                <CustomButton
                  label={farmGeofence.coordinates.length >= 3 ? 'Edit farm boundary' : 'Set farm boundary'}
                  variant="secondary"
                  onPress={() =>
                    navigation.navigate('AdminFarmBoundary', {
                      initialPayload: farmGeofence,
                      previousScreen: 'AdminAddUser',
                      draftState: { name, phone, email, password, role, farmName, herdsmanPhone }
                    })
                  }
                />
              </>
            ) : null}

            <View style={styles.actions}>
              <CustomButton
                label="Cancel"
                variant="secondary"
                style={styles.actionBtn}
                onPress={() => navigation.goBack()}
              />
              <View style={styles.actionGap} />
              <CustomButton
                label="Create User"
                style={styles.actionBtn}
                loading={saving}
                disabled={saving || !canSave}
                onPress={handleSave}
              />
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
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
  card: {
    paddingTop: spacing.md,
  },
  gap: {
    height: spacing.md,
  },
  actions: {
    marginTop: spacing.lg,
  },
  actionBtn: {},
  actionGap: {
    height: spacing.sm,
  },
  roleRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  roleChip: {
    flex: 1,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm - 2,
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  roleChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  roleChipText: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  roleChipTextSelected: {
    color: colors.white,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.errorContainer,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  errorText: {
    marginLeft: spacing.sm,
    color: colors.danger,
    flex: 1,
  },
});

