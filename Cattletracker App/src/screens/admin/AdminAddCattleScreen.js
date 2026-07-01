import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';

import {
  Card,
  CustomButton,
  Header,
  InputField,
} from '../../components';
import { createCattle, getUsers, updateCattle, getDeviceKeys } from '../../services/api';
import { getSession } from '../../services/session';
import { colors, spacing, typography } from '../../theme';

/**
 * AdminAddCattleScreen - "Add New Cattle" form mock.
 *
 * Single scrolling Card with three sectioned groups:
 *  - Identification (Cattle ID / RFID)
 *  - Details (Breed / DOB / Weight / Gender)
 *  - Assignment & Status (Zone / Health Status / Notes)
 * Bottom actions: Cancel (secondary) + Save Cattle Profile (primary).
 */
export default function AdminAddCattleScreen({ navigation, route }) {
  const [cattleId, setCattleId] = useState('');
  const [trackerId, setTrackerId] = useState('');
  const [breed, setBreed] = useState('');
  const [dob, setDob] = useState(''); // YYYY-MM-DD (optional)
  const [weight, setWeight] = useState('');
  const [gender, setGender] = useState('unknown'); // male|female|unknown
  const [assignedFarmer, setAssignedFarmer] = useState(null); // { user_id, name, email }
  const [notes, setNotes] = useState('');
  const [avatarUri, setAvatarUri] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [farmers, setFarmers] = useState([]);
  const [loadingFarmers, setLoadingFarmers] = useState(true);
  const [devices, setDevices] = useState([]);
  const [loadingDevices, setLoadingDevices] = useState(true);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const insets = useSafeAreaInsets();

  const editingCattle = route?.params?.cattle ?? null;
  const mode = route?.params?.mode === 'edit' ? 'edit' : 'create';
  const isEdit = mode === 'edit' && !!editingCattle;

  const screenTitle = useMemo(() => (isEdit ? 'Edit Cattle' : 'Add New Cattle'), [isEdit]);
  const screenSubtitle = useMemo(() => (isEdit ? 'Update details for this animal.' : 'Register a new animal to the tracking system.'), [isEdit]);

  useEffect(() => {
    if (isEdit && farmers.length > 0) {
      setCattleId(editingCattle.name ?? '');
      setTrackerId(editingCattle.device_id ? String(editingCattle.device_id) : '');
      setBreed(editingCattle.breed ?? '');
      setDob(editingCattle.date_of_birth ?? '');
      setWeight(editingCattle.weight_kg != null ? String(editingCattle.weight_kg) : '');
      setGender(editingCattle.gender ?? 'unknown');
      setNotes(editingCattle.notes ?? '');

      if (editingCattle.owner_id) {
        const match = farmers.find((f) => String(f.user_id) === String(editingCattle.owner_id));
        if (match) setAssignedFarmer(match);
      }
    }
  }, [isEdit, editingCattle, farmers]);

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
    let mounted = true;
    (async () => {
      try {
        const res = await getUsers();
        const list = Array.isArray(res?.data) ? res.data : [];
        const onlyFarmers = list.filter((u) => String(u?.role ?? '').toLowerCase() === 'farmer');
        if (mounted) setFarmers(onlyFarmers);
      } catch (err) {
        if (mounted) {
          setFarmers([]);
          setError(err?.message || 'Could not load farmers. Please check connection.');
        }
      } finally {
        if (mounted) setLoadingFarmers(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await getDeviceKeys();
        if (mounted) setDevices(res?.data || []);
      } catch (err) {
        if (mounted) setDevices([]);
      } finally {
        if (mounted) setLoadingDevices(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  // No filtered farmers needed anymore since Picker will just show the list


  async function handleSave() {
    if (saving) return;
    setError('');

    const ownerId = Number(assignedFarmer?.user_id ?? 0);
    if (!ownerId) {
      setError('Assigned farmer is required.');
      return;
    }
    if (!cattleId.trim()) {
      setError('Cattle ID is required.');
      return;
    }
    if (!breed.trim()) {
      setError('Breed is required.');
      return;
    }
    if (!gender || !['male', 'female', 'unknown'].includes(String(gender).toLowerCase())) {
      setError('Gender must be male, female, or unknown.');
      return;
    }
    if (weight.trim() && Number(weight) <= 0) {
      setError('Weight must be greater than 0.');
      return;
    }
    if (dob.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(dob.trim())) {
      setError('Date of birth must be YYYY-MM-DD.');
      return;
    }

    setSaving(true);
    try {
      const trackerTrim = trackerId.trim();
      const deviceIdForApi = trackerTrim ? trackerTrim : null;
      const payload = {
        name: cattleId.trim(),
        device_id: deviceIdForApi,
        owner_id: ownerId,
        breed: breed.trim(),
        date_of_birth: dob.trim() ? dob.trim() : null,
        weight_kg: weight.trim() ? Number(weight) : null,
        gender: String(gender).toLowerCase(),
        notes: notes.trim() ? notes.trim() : null,
      };

      if (isEdit) {
        await updateCattle({ cattle_id: editingCattle.id, ...payload });
      } else {
        await createCattle(payload);
      }
      navigation.goBack();
    } catch (e) {
      setError(String(e?.message || 'Failed to save cattle.'));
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
                {screenTitle}
              </Text>
              <Text style={[typography.bodyMd, styles.subtitle]}>
                {screenSubtitle}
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

            <SectionHeading icon="cube-outline" title="Identification" />
            <InputField
              label="Cattle Name"
              required
              value={cattleId}
              onChangeText={setCattleId}
              placeholder="e.g. Bessie"
            />
            <View style={styles.gap} />
            <View style={[styles.pickerContainer, { borderColor: colors.border }]}>
              <Text style={[typography.inputLabel, { color: colors.textPrimary, marginBottom: 4 }]}>Hardware Tracker ID</Text>
              <View style={[styles.pickerWrapper, loadingDevices && { opacity: 0.5 }]}>
                <Picker
                  mode="dropdown"
                  enabled={!loadingDevices}
                  selectedValue={trackerId}
                  onValueChange={(val) => setTrackerId(val)}
                  style={styles.nativePicker}
                >
                  <Picker.Item label={loadingDevices ? "Loading trackers..." : "Select a tracker (Optional)"} value="" />
                  {devices.map((d) => (
                    <Picker.Item key={String(d.id)} label={d.device_id} value={d.device_id} />
                  ))}
                </Picker>
              </View>
            </View>

            <View style={styles.sectionGap} />
            <SectionHeading icon="paw-outline" title="Details" />
            <InputField
              label="Breed"
              required
              value={breed}
              onChangeText={setBreed}
              placeholder="e.g. Ankole"
            />
            <View style={styles.gap} />
            <Pressable onPress={() => setShowDatePicker(true)}>
              <View pointerEvents="none">
                <InputField
                  label="Date of Birth"
                  value={dob}
                  placeholder="YYYY-MM-DD"
                  rightSlot={
                    <Ionicons
                      name="calendar-outline"
                      size={18}
                      color={colors.textSecondary}
                    />
                  }
                />
              </View>
            </Pressable>
            {showDatePicker && (
              <DateTimePicker
                value={dob ? new Date(dob) : new Date()}
                mode="date"
                display="default"
                onChange={(event, selectedDate) => {
                  setShowDatePicker(Platform.OS === 'ios');
                  if (selectedDate) {
                    const yyyy = selectedDate.getFullYear();
                    const mm = String(selectedDate.getMonth() + 1).padStart(2, '0');
                    const dd = String(selectedDate.getDate()).padStart(2, '0');
                    setDob(`${yyyy}-${mm}-${dd}`);
                  }
                }}
              />
            )}
            <View style={styles.gap} />
            <InputField
              label="Weight (kg)"
              value={weight}
              onChangeText={setWeight}
              placeholder="e.g. 450"
              keyboardType="numeric"
            />
            <View style={styles.gap} />
            <View style={[styles.pickerContainer, { borderColor: colors.border }]}>
              <Text style={[typography.inputLabel, { color: colors.textPrimary, marginBottom: 4 }]}>Gender *</Text>
              <View style={styles.pickerWrapper}>
                <Picker
                  selectedValue={gender}
                  onValueChange={(val) => setGender(val)}
                  style={styles.nativePicker}
                >
                  <Picker.Item label="Unknown" value="unknown" />
                  <Picker.Item label="Male" value="male" />
                  <Picker.Item label="Female" value="female" />
                </Picker>
              </View>
            </View>

            <View style={styles.sectionGap} />
            <SectionHeading
              icon="location-outline"
              title="Assignment"
            />
            <View style={[styles.pickerContainer, { borderColor: colors.border }]}>
              <Text style={[typography.inputLabel, { color: colors.textPrimary, marginBottom: 4 }]}>Assigned Farmer *</Text>
              <View style={[styles.pickerWrapper, loadingFarmers && { opacity: 0.5 }]}>
                <Picker
                  mode="dropdown"
                  enabled={!loadingFarmers}
                  selectedValue={assignedFarmer?.user_id || ''}
                  onValueChange={(val) => {
                    const f = farmers.find(u => u.user_id === val);
                    setAssignedFarmer(f || null);
                  }}
                  style={styles.nativePicker}
                >
                  <Picker.Item label={loadingFarmers ? "Loading farmers..." : "Select farmer..."} value="" />
                  {farmers.map((f) => (
                    <Picker.Item key={String(f.user_id)} label={`${f.name} (${f.phone_number || f.email})`} value={f.user_id} />
                  ))}
                </Picker>
              </View>
            </View>
            <View style={styles.gap} />
            <InputField
              label="Additional Notes"
              value={notes}
              onChangeText={setNotes}
              placeholder="Enter any specific notes about behavior, marks, or medical history..."
              multiline
              numberOfLines={4}
            />
            <View style={styles.actions}>
              <CustomButton
                label="Cancel"
                variant="secondary"
                style={styles.actionBtn}
                onPress={() => navigation.goBack()}
              />
              <View style={styles.actionGap} />
              <CustomButton
                label="Save Cattle Profile"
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

function SectionHeading({ icon, title }) {
  return (
    <View style={styles.sectionHeading}>
      <Ionicons
        name={icon}
        size={18}
        color={colors.primary}
        style={styles.sectionIcon}
      />
      <Text style={[typography.headlineSm, styles.sectionTitle]}>{title}</Text>
    </View>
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
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionIcon: {
    marginRight: spacing.sm,
  },
  sectionTitle: {
    color: colors.textPrimary,
  },
  gap: {
    height: spacing.md,
  },
  sectionGap: {
    height: spacing.lg,
  },
  actions: {
    marginTop: spacing.lg,
  },
  actionBtn: {},
  actionGap: {
    height: spacing.sm,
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
  pickerContainer: {
    marginBottom: spacing.sm,
  },
  pickerWrapper: {
    backgroundColor: colors.inputBackground,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  nativePicker: {
    height: 50,
    width: '100%',
    color: colors.textPrimary,
  },
});
