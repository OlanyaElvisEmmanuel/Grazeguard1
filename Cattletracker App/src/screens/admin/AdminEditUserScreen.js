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
import { getFarmGeofence, setFarmGeofencePolygon, updateUser } from '../../services/api';
import { getSession } from '../../services/session';
import { colors, spacing, typography } from '../../theme';

export default function AdminEditUserScreen({ navigation, route }) {
  const [localUser, setLocalUser] = useState(route?.params?.user);
  const user = localUser || route?.params?.user;

  const [avatarUri, setAvatarUri] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.metaValue ?? '');
  const [farmName, setFarmName] = useState(user?.farm_name ?? user?.farmName ?? '');
  const [herdsmanPhone, setHerdsmanPhone] = useState(user?.herdsman_phone_number ?? '');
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

      // Load existing farm boundary for farmers.
      try {
        const isFarmer = String(user?.role ?? '').toLowerCase() !== 'admin';
        const uid = Number(user?.id ?? 0);
        if (isFarmer && uid) {
          const r = await getFarmGeofence({ owner_id: uid });
          const raw = r?.data?.polygon_json;
          const st = r?.data?.shape_type || 'polygon';
          const sm = r?.data?.shape_meta;
          if (raw) {
            const j = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (Array.isArray(j) && j.length >= 3) {
              const coords = j
                .map((p) => ({
                  latitude: Number(p.latitude != null ? p.latitude : p[0] != null ? p[0] : p.lat),
                  longitude: Number(p.longitude != null ? p.longitude : p[1] != null ? p[1] : p.lng),
                }))
                .filter((c) => !Number.isNaN(c.latitude) && !Number.isNaN(c.longitude));
              if (mounted) setFarmGeofence({ coordinates: coords, shapeType: st, shapeMeta: sm });
            }
          }
        }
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
        setFarmName(route.params.draftState.farmName ?? '');
        setHerdsmanPhone(route.params.draftState.herdsmanPhone ?? '');
        if (route.params.draftState.user) {
          setLocalUser(route.params.draftState.user);
        }
      }
      navigation.setParams({ savedFarmGeofence: undefined, draftState: undefined });
    }
  }, [route.params?.savedFarmGeofence, navigation]);

  const userId = useMemo(() => Number(user?.id ?? 0), [user]);

  async function handleSave() {
    if (saving) return;
    setError('');
    if (!userId) return setError('Invalid user.');
    if (name.trim().length < 2) return setError('Name is required.');
    const isFarmer = String(user?.role ?? '').toLowerCase() !== 'admin';
    if (isFarmer && farmName.trim().length < 2) return setError('Farm name is required for farmers.');

    setSaving(true);
    try {
      await updateUser({
        user_id: userId,
        name: name.trim(),
        phone: phone.trim(),
        farm_name: isFarmer ? (farmName.trim() || null) : null,
        herdsman_phone: isFarmer ? (herdsmanPhone.trim() || null) : null,
      });

      if (isFarmer && Array.isArray(farmGeofence.coordinates) && farmGeofence.coordinates.length >= 3) {
        await setFarmGeofencePolygon({
          owner_id: userId,
          coordinates: farmGeofence.coordinates,
          shape_type: farmGeofence.shapeType,
          shape_meta: farmGeofence.shapeMeta,
        });
      }
      navigation.goBack();
    } catch (e) {
      setError(String(e?.message || 'Failed to update user.'));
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
              <Text style={[typography.headlineLg, styles.title]}>Edit User</Text>
              <Text style={[typography.bodyMd, styles.subtitle]} numberOfLines={2}>
                {user?.email || 'Update user details'}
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

            <InputField
              label="Full name"
              required
              value={name}
              onChangeText={setName}
              placeholder="Full name"
            />
            <View style={styles.gap} />
            <InputField
              label="Phone number"
              value={phone}
              onChangeText={setPhone}
              placeholder="Phone"
              keyboardType="phone-pad"
            />

            {String(user?.role ?? '').toLowerCase() !== 'admin' ? (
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
                      previousScreen: 'AdminEditUser',
                      draftState: { name, phone, farmName, herdsmanPhone, user: user },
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
                label="Save Changes"
                style={styles.actionBtn}
                loading={saving}
                disabled={saving}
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
  safe: { flex: 1, backgroundColor: colors.appBackground },
  flex: { flex: 1 },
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
  titleText: { flex: 1, marginLeft: spacing.md },
  title: { color: colors.textPrimary },
  subtitle: { color: colors.textSecondary, marginTop: spacing.xs },
  card: { paddingTop: spacing.md },
  gap: { height: spacing.md },
  actions: { marginTop: spacing.lg },
  actionBtn: {},
  actionGap: { height: spacing.sm },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.errorContainer,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  errorText: { marginLeft: spacing.sm, color: colors.danger, flex: 1 },
});

