import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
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
import * as ImagePicker from 'expo-image-picker';

import { Card, CustomButton, Header, InputField } from '../components';
import { changePassword, updateUser, uploadAvatar } from '../services/api';
import { getSession, saveSession } from '../services/session';
import { colors, spacing, typography } from '../theme';

export default function EditProfileScreen({ navigation }) {
  const [user, setUser] = useState(null);
  const [avatarUri, setAvatarUri] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [herdsmanPhone, setHerdsmanPhone] = useState('');
  const [email, setEmail] = useState('');
  const [farmName, setFarmName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      try {
        const session = await getSession();
        if (!mounted || !session?.user_id) return;
        setUser(session);
        setAvatarUri(session.avatar_uri ?? session.avatarUri ?? null);
        setName(session.name ?? '');
        setPhone(session.phone_number ?? '');
        setHerdsmanPhone(session.herdsman_phone_number ?? '');
        setEmail(session.email ?? '');
        setFarmName(session.farm_name ?? '');
      } finally {
        if (mounted) setInitializing(false);
      }
    };
    bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSave = async () => {
    if (!user?.user_id) {
      setError('No active session.');
      return;
    }
    if (!name.trim()) {
      setError('Name is required.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const response = await updateUser({
        user_id: user.user_id,
        name: name.trim(),
        phone: phone.trim(),
        farm_name: farmName.trim() || null,
        herdsman_phone: herdsmanPhone.trim() || null,
      });
      const updated = response?.data;
      await saveSession({
        ...user,
        ...updated,
      });
      Alert.alert('Success', 'Profile updated successfully.');
      navigation.goBack();
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  const handlePickPhoto = async () => {
    if (!user?.user_id) return;
    setError('');
    setUploading(true);
    try {
      const perms = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perms?.granted) {
        Alert.alert(
          'Permission needed',
          'Please allow photo access to upload your profile picture.',
        );
        return;
      }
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
      if (!base64) throw new Error('Could not read image data.');

      const mime = asset?.mimeType || 'image/jpeg';
      const res = await uploadAvatar({ image_base64: base64, mime });
      const nextAvatar = res?.data?.avatar_uri ?? null;
      setAvatarUri(nextAvatar);
      await saveSession({ ...user, avatar_uri: nextAvatar });
    } catch (e) {
      Alert.alert(
        'Upload failed',
        String(e?.message || 'Could not upload profile photo.'),
      );
    } finally {
      setUploading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!user?.user_id) return;
    setError('');
    if (!currentPassword) {
      setError('Enter your current password.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      Alert.alert('Success', 'Password updated.');
    } catch (e) {
      setError(String(e?.message || 'Could not update password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="GrazeGuard" onBackPress={() => navigation.goBack()} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Card padded style={styles.card}>
            <View style={styles.heroRow}>
              <View style={styles.avatarRing}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Ionicons name="person" size={34} color={colors.textSecondary} />
                  </View>
                )}
              </View>
              <View style={styles.heroText}>
                <Text style={[typography.headlineLg, styles.title]}>Edit Profile</Text>
                <Text style={[typography.bodyMd, styles.subtitle]}>
                  Update your account information.
                </Text>
              </View>
            </View>

            <Pressable
              onPress={handlePickPhoto}
              disabled={initializing || uploading}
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

            <InputField
              label="Full Name"
              value={name}
              onChangeText={setName}
              placeholder="John Farmer"
              editable={!initializing}
              required
            />
            <View style={styles.gap} />
            <InputField
              label="Phone Number"
              value={phone}
              onChangeText={setPhone}
              placeholder="09xxxxxxxxx"
              keyboardType="phone-pad"
              editable={!initializing}
            />
            <View style={styles.gap} />
            <InputField
              label="Herdsman Phone (Optional)"
              value={herdsmanPhone}
              onChangeText={setHerdsmanPhone}
              placeholder="Herdsman phone number"
              keyboardType="phone-pad"
              editable={!initializing}
            />
            <View style={styles.gap} />
            <InputField
              label="Farm Name"
              value={farmName}
              onChangeText={setFarmName}
              placeholder="Your farm name"
              editable={!initializing}
            />
            <View style={styles.gap} />
            <InputField
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              editable={false}
              placeholder="email@example.com"
            />

            {error ? (
              <Text style={[typography.bodyMd, styles.errorText]}>{error}</Text>
            ) : null}

            <View style={styles.sectionDivider} />
            <Text style={[typography.headlineSm, styles.sectionTitle]}>Security</Text>
            <Text style={[typography.bodyMd, styles.sectionSubtitle]}>
              Change your password.
            </Text>
            <View style={styles.gap} />
            <InputField
              label="Current Password"
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="••••••••"
              secureTextEntry
              editable={!initializing}
            />
            <View style={styles.gap} />
            <InputField
              label="New Password"
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="At least 6 characters"
              secureTextEntry
              editable={!initializing}
            />
            <View style={styles.gap} />
            <CustomButton
              label="Update Password"
              variant="secondary"
              fullWidth
              loading={loading}
              onPress={handleChangePassword}
            />

            <View style={styles.ctaRow}>
              <CustomButton
                label="Cancel"
                variant="secondary"
                fullWidth={false}
                style={styles.cancelBtn}
                onPress={() => navigation.goBack()}
              />
              <View style={styles.ctaGap} />
              <CustomButton
                label="Save Changes"
                fullWidth={false}
                style={styles.saveBtn}
                loading={loading}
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
  card: {
    marginTop: spacing.md,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  avatarRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: colors.primary,
    padding: 3,
  },
  avatar: {
    flex: 1,
    borderRadius: 34,
    backgroundColor: colors.surfaceContainer,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: {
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
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.secondaryLight,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 6,
    gap: spacing.xs + 4,
    marginBottom: spacing.lg,
  },
  photoBtnText: {
    color: colors.primaryDark,
    fontSize: 12,
  },
  gap: {
    height: spacing.md,
  },
  sectionDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.lg,
  },
  sectionTitle: {
    color: colors.textPrimary,
  },
  sectionSubtitle: {
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  errorText: {
    marginTop: spacing.sm,
    color: colors.danger,
    textAlign: 'center',
  },
  ctaRow: {
    flexDirection: 'row',
    marginTop: spacing.lg,
  },
  cancelBtn: {
    flex: 1,
  },
  ctaGap: {
    width: spacing.md,
  },
  saveBtn: {
    flex: 2,
  },
});

