import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Card, CustomButton, InputField } from '../components';
import { login } from '../services/api';
import { registerForPushNotificationsAsync } from '../services/pushRegistration';
import { saveSession } from '../services/session';
import { colors, spacing, typography } from '../theme';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Please enter email and password.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const response = await login(email.trim(), password);
      const user = response?.data;
      if (!user?.user_id) {
        throw new Error('Invalid login response from server.');
      }
      await saveSession(user);
      registerForPushNotificationsAsync().catch(() => {});
      if (user.role === 'admin') {
        navigation.replace('Admin');
      } else {
        navigation.replace('Main');
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <Card style={styles.card} padded>
            <View style={styles.topAccent} />

            <View style={styles.logoWrap}>
              <Image source={require('../../assets/icon.png')} style={{ width: 80, height: 80, resizeMode: 'contain' }} />
            </View>

            <Text style={[typography.headlineLg, styles.brand]}>GrazeGuard</Text>
            <Text style={[typography.bodyLg, styles.tagline]}>
              Secure login to your Smart Cattle Stray Detection system.
            </Text>

            <View style={styles.fields}>
              <InputField
                label="Email Address"
                value={email}
                onChangeText={setEmail}
                placeholder="operator@ranch.com"
                leftIconName="mail-outline"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <View style={styles.gap} />

              <InputField
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                leftIconName="lock-closed-outline"
                secureTextEntry
                labelAction={{
                  text: 'Forgot password?',
                  onPress: () => navigation.navigate('ForgotPassword'),
                }}
              />
            </View>

            <View style={styles.loginCta}>
              <CustomButton
                label="Login"
                onPress={handleLogin}
                loading={loading}
                rightIcon={
                  <Ionicons name="log-in-outline" size={18} color={colors.white} />
                }
              />
            </View>

            {error ? (
              <Text style={[typography.bodyMd, styles.errorText]}>{error}</Text>
            ) : null}

            <View style={styles.adminCta}>
              <CustomButton
                label="Create Account"
                variant="ghost"
                onPress={() => navigation.navigate('Register')}
                leftIcon={
                  <Ionicons
                    name="person-add-outline"
                    size={18}
                    color={colors.primary}
                  />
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
    overflow: 'hidden',
  },
  topAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: colors.primary,
  },
  logoWrap: {
    alignSelf: 'center',
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  brand: {
    color: colors.primary,
    textAlign: 'center',
    marginBottom: spacing.sm,
    letterSpacing: 1.5,
  },
  tagline: {
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.sm,
  },
  fields: {
    marginTop: spacing.sm,
  },
  gap: {
    height: spacing.md,
  },
  loginCta: {
    marginTop: spacing.lg,
  },
  adminCta: {
    marginTop: spacing.sm,
  },
  errorText: {
    marginTop: spacing.sm,
    color: colors.danger,
    textAlign: 'center',
  },
  footnote: {
    marginTop: spacing.lg,
    textAlign: 'center',
    color: colors.textMuted,
  },
});
