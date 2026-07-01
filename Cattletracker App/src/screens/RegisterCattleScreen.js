import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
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

import {
  Card,
  CustomButton,
  Header,
  InputField,
} from '../components';
import { createCattle, updateCattle } from '../services/api';
import { getSession } from '../services/session';
import { colors, radii, spacing, typography } from '../theme';
import { useToast } from '../components/Toast';

export default function RegisterCattleScreen({ navigation, route }) {
  const [cattleId, setCattleId] = useState('');
  const [tag, setTag] = useState('');
  const [breed, setBreed] = useState('');
  const [dob, setDob] = useState(''); // YYYY-MM-DD
  const [weightKg, setWeightKg] = useState('');
  const [gender, setGender] = useState('unknown'); // male|female|unknown
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showGenderPicker, setShowGenderPicker] = useState(false);
  const [touched, setTouched] = useState({});
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  
  const handleBlur = (field) => setTouched((prev) => ({ ...prev, [field]: true }));
  const editingCattle = route?.params?.cattle ?? null;
  const mode = route?.params?.mode === 'edit' ? 'edit' : 'create';
  const isEdit = mode === 'edit' && !!editingCattle?.cattleId;

  useEffect(() => {
    if (!isEdit) return;
    setCattleId(editingCattle.name ?? '');
    setTag(editingCattle.deviceId ?? '');
    setBreed(editingCattle.breed ?? '');
    setDob(editingCattle.date_of_birth ?? '');
    setWeightKg(
      editingCattle.weight_kg != null ? String(editingCattle.weight_kg) : ''
    );
    setGender(editingCattle.gender ?? 'unknown');
    setNotes(editingCattle.notes ?? '');
  }, [editingCattle, isEdit]);

  const screenTitle = useMemo(
    () => (isEdit ? 'Edit Cattle' : 'Register Cattle'),
    [isEdit]
  );

  const handleSave = async () => {
    if (!cattleId.trim()) {
      setError('Cattle Name is required.');
      return;
    }
    if (!breed.trim()) {
      setError('Breed is required.');
      return;
    }
    if (!gender || !['male', 'female', 'unknown'].includes(String(gender).toLowerCase())) {
      setError('Gender is required.');
      return;
    }
    if (weightKg.trim() && Number(weightKg) <= 0) {
      setError('Weight must be greater than 0.');
      return;
    }
    if (dob.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(dob.trim())) {
      setError('Date of birth must be YYYY-MM-DD.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const user = await getSession();
      const ownerId = Number(user?.user_id);
      if (!ownerId) {
        throw new Error('Session expired. Please login again.');
      }

      const tagTrim = tag.trim();
      const deviceIdForApi = tagTrim ? tagTrim : null;
      const payload = {
        name: cattleId.trim(),
        device_id: deviceIdForApi,
        breed: breed.trim(),
        date_of_birth: dob.trim() ? dob.trim() : null,
        weight_kg: weightKg.trim() ? Number(weightKg) : null,
        gender: String(gender).toLowerCase(),
        notes: notes.trim() ? notes.trim() : null,
      };
      let res;
      if (isEdit) {
        res = await updateCattle({
          cattle_id: editingCattle.cattleId,
          ...payload,
        });
      } else {
        res = await createCattle({
          owner_id: ownerId,
          ...payload,
        });
      }

      if (res?.data?._queued) {
        showToast(res.message || 'Will sync when you are back online.', 'success');
      } else {
        showToast(isEdit ? 'Cattle updated successfully.' : 'Cattle registered successfully.', 'success');
      }
      navigation.goBack();
    } catch (err) {
      showToast(err.message || 'Failed to register cattle.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard Tracker"
        avatarUri={null}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <Ionicons name="paw" size={28} color={colors.primary} />
            </View>
            <Text style={[typography.headlineLg, styles.heroTitle]}>
              {screenTitle}
            </Text>
            <Text style={[typography.bodyLg, styles.heroSubtitle]}>
              Enter the tracking details to add a new animal to the monitored
              herd.
            </Text>
          </View>

          <Card padded style={styles.formCard}>
            <SectionHeading title="Identification" />
            <InputField
              label="Cattle Name"
              required
              value={cattleId}
              onChangeText={setCattleId}
              onBlur={() => handleBlur('cattleId')}
              error={touched.cattleId && !cattleId.trim() ? 'Cattle Name is required' : ''}
              placeholder="e.g. Bessie"
            />

            <View style={styles.sectionGap} />
            <SectionHeading title="Details" />
            <InputField
              label="Breed"
              required
              value={breed}
              onChangeText={setBreed}
              onBlur={() => handleBlur('breed')}
              error={touched.breed && !breed.trim() ? 'Breed is required' : ''}
              placeholder="e.g. Ankole"
            />
            <View style={styles.gap} />
            <Pressable onPress={() => setShowDatePicker(true)}>
              <View pointerEvents="none">
                <InputField
                  label="Date of birth (optional)"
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
              value={weightKg}
              onChangeText={setWeightKg}
              placeholder="e.g. 450"
              keyboardType="numeric"
            />
            <View style={styles.gap} />
            <Pressable onPress={() => setShowGenderPicker(true)}>
              <View pointerEvents="none">
                <InputField
                  label="Gender"
                  required
                  value={gender}
                  placeholder="Select gender..."
                  rightSlot={
                    <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
                  }
                />
              </View>
            </Pressable>
            <View style={styles.gap} />
            <InputField
              label="Additional notes"
              value={notes}
              onChangeText={setNotes}
              placeholder="Add any notes about markings, temperament, or health..."
              multiline
              numberOfLines={4}
            />
          </Card>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          <CustomButton
            label="Cancel"
            variant="secondary"
            fullWidth={false}
            style={styles.cancelBtn}
            onPress={() => navigation.goBack()}
          />
          <View style={styles.footerGap} />
          <CustomButton
            label="Save Cattle"
            fullWidth={false}
            style={styles.saveBtn}
            loading={loading}
            leftIcon={
              <Ionicons name="save" size={16} color={colors.white} />
            }
            onPress={handleSave}
          />
        </View>
        {error ? (
          <Text style={[typography.bodyMd, styles.errorText]}>{error}</Text>
        ) : null}
      </KeyboardAvoidingView>

      <GenderPickerModal
        open={showGenderPicker}
        onClose={() => setShowGenderPicker(false)}
        onSelect={(g) => {
          setGender(g);
          setShowGenderPicker(false);
        }}
      />
    </SafeAreaView>
  );
}

function SectionHeading({ title }) {
  return (
    <View style={styles.sectionHeading}>
      <Text style={[typography.headlineSm, styles.sectionTitle]}>{title}</Text>
      <View style={styles.sectionUnderline} />
    </View>
  );
}

function GenderPickerModal({ open, onClose, onSelect }) {
  const options = ['male', 'female', 'unknown'];
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose} />
      <View style={styles.modalSheet}>
        <View style={styles.modalHeader}>
          <Text style={[typography.headlineSm, { color: colors.textPrimary }]}>
            Select Gender
          </Text>
          <Pressable hitSlop={10} onPress={onClose}>
            <Ionicons name="close" size={22} color={colors.textSecondary} />
          </Pressable>
        </View>
        <View style={{ marginTop: spacing.md }}>
          {options.map((opt) => (
            <Pressable
              key={opt}
              style={styles.pickerRow}
              onPress={() => onSelect(opt)}
            >
              <Text style={[typography.bodyLg, { color: colors.textPrimary, textTransform: 'capitalize' }]}>
                {opt}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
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
  hero: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  heroTitle: {
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  heroSubtitle: {
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: spacing.md,
  },
  formCard: {
    marginTop: spacing.md,
  },
  sectionHeading: {
    marginBottom: spacing.md,
  },
  sectionTitle: {
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  sectionUnderline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  gap: {
    height: spacing.md,
  },
  sectionGap: {
    height: spacing.lg,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    backgroundColor: colors.appBackground,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  footerGap: {
    width: spacing.md,
  },
  cancelBtn: {
    flex: 1,
  },
  saveBtn: {
    flex: 2,
  },
  errorText: {
    color: colors.danger,
    textAlign: 'center',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  modalSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  pickerRow: {
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
