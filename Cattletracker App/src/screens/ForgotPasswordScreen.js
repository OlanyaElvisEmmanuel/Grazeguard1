import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Card, CustomButton, Header, InputField } from '../components';
import { forgotPassword } from '../services/api';
import { colors, spacing, typography } from '../theme';

export default function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleReset = async () => {
    if (!email.trim() || !newPassword || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError('');
    setSuccess('');
    setLoading(true);
    try {
      await forgotPassword({
        email: email.trim(),
        new_password: newPassword,
      });
      setSuccess('Password updated. You can now login.');
      setTimeout(() => {
        navigation.goBack();
      }, 700);
    } catch (err) {
      setError(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <Header title="GrazeGuard" onBackPress={() => navigation.goBack()} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <Card style={styles.card} padded>
            <View style={styles.heroIcon}>
              <Ionicons name="key-outline" size={28} color={colors.primary} />
            </View>
            <Text style={[typography.headlineLg, styles.title]}>
              Forgot Password
            </Text>
            <Text style={[typography.bodyMd, styles.subtitle]}>
              Set a new password using your registered email.
            </Text>

            <InputField
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              placeholder="farmer@csts.local"
              leftIconName="mail-outline"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <View style={styles.gap} />
            <InputField
              label="New Password"
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="••••••••"
              leftIconName="lock-closed-outline"
              secureTextEntry
            />
            <View style={styles.gap} />
            <InputField
              label="Confirm New Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="••••••••"
              leftIconName="checkmark-circle-outline"
              secureTextEntry
            />

            {error ? (
              <Text style={[typography.bodyMd, styles.errorText]}>{error}</Text>
            ) : null}
            {success ? (
              <Text style={[typography.bodyMd, styles.successText]}>{success}</Text>
            ) : null}

            <View style={styles.cta}>
              <CustomButton
                label="Update Password"
                loading={loading}
                onPress={handleReset}
                rightIcon={
                  <Ionicons name="checkmark" size={18} color={colors.white} />
                }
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
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  card: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  heroIcon: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  gap: {
    height: spacing.md,
  },
  cta: {
    marginTop: spacing.lg,
  },
  errorText: {
    marginTop: spacing.sm,
    textAlign: 'center',
    color: colors.danger,
  },
  successText: {
    marginTop: spacing.sm,
    textAlign: 'center',
    color: colors.primary,
  },
});

