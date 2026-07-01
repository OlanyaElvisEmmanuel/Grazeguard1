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
import { createUser } from '../services/api';
import { registerForPushNotificationsAsync } from '../services/pushRegistration';
import { saveSession } from '../services/session';
import { colors, spacing, typography } from '../theme';

export default function RegisterScreen({ navigation }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [herdsmanPhone, setHerdsmanPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password) {
      setError('Name, email, and password are required.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const response = await createUser({
        name: name.trim(),
        phone: phone.trim(),
        herdsman_phone: herdsmanPhone.trim() || undefined,
        email: email.trim(),
        password,
        role: 'farmer',
      });
      const user = response?.data;
      if (user?.user_id) {
        await saveSession(user);
        registerForPushNotificationsAsync().catch(() => {});
        navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
      } else {
        navigation.goBack();
      }
    } catch (err) {
      setError(err.message || 'Registration failed.');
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
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Card style={styles.card} padded>
            <View style={styles.topAccent} />
            <View style={styles.logoWrap}>
              <Ionicons name="person-add" size={28} color={colors.primary} />
            </View>
            <Text style={[typography.headlineLg, styles.title]}>Create Account</Text>
            <Text style={[typography.bodyLg, styles.subtitle]}>
              Register as a farmer to start tracking your herd.
            </Text>

            <InputField label="Full Name" value={name} onChangeText={setName} placeholder="John Farmer" />
            <View style={styles.gap} />
            <InputField label="Phone Number" value={phone} onChangeText={setPhone} placeholder="09xxxxxxxxx" keyboardType="phone-pad" />
            <View style={styles.gap} />
            <InputField
              label="Herdsman Phone (Optional)"
              value={herdsmanPhone}
              onChangeText={setHerdsmanPhone}
              placeholder="Herdsman phone number"
              keyboardType="phone-pad"
            />
            <View style={styles.gap} />
            <InputField label="Email Address" value={email} onChangeText={setEmail} placeholder="farmer@csts.local" keyboardType="email-address" autoCapitalize="none" />
            <View style={styles.gap} />
            <InputField label="Password" value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry />

            <View style={styles.cta}>
              <CustomButton
                label="Create Account"
                loading={loading}
                onPress={handleRegister}
                rightIcon={<Ionicons name="checkmark-circle-outline" size={18} color={colors.white} />}
              />
            </View>
            {error ? <Text style={[typography.bodyMd, styles.error]}>{error}</Text> : null}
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
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    color: colors.primary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  subtitle: {
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  gap: {
    height: spacing.md,
  },
  cta: {
    marginTop: spacing.lg,
  },
  error: {
    marginTop: spacing.sm,
    textAlign: 'center',
    color: colors.danger,
  },
});

