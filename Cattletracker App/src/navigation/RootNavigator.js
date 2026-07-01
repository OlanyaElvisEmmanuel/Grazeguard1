import React, { useEffect, useState } from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import OnboardingScreen from '../screens/OnboardingScreen';
import LoginScreen from '../screens/LoginScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import RegisterScreen from '../screens/RegisterScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import NotificationSettingsScreen from '../screens/NotificationSettingsScreen';
import HelpScreen from '../screens/HelpScreen';
import RegisterCattleScreen from '../screens/RegisterCattleScreen';
import CattleAnalyticsScreen from '../screens/CattleAnalyticsScreen';
import TabNavigator from './TabNavigator';
import AdminDrawerNavigator from './AdminDrawerNavigator';
import AdminAddCattleScreen from '../screens/admin/AdminAddCattleScreen';
import AdminAddUserScreen from '../screens/admin/AdminAddUserScreen';
import AdminEditUserScreen from '../screens/admin/AdminEditUserScreen';
import AdminFarmBoundaryScreen from '../screens/admin/AdminFarmBoundaryScreen';
import AppServicesBootstrap from '../bootstrap/AppServicesBootstrap';
import OfflineStatusBar from '../components/OfflineStatusBar';
import { colors, spacing, typography } from '../theme';
import { getSession, isOnboardingComplete } from '../services/session';
import { navigationRef } from './navigationRef';

const Stack = createNativeStackNavigator();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.appBackground,
    card: colors.white,
    text: colors.textPrimary,
    border: colors.border,
    primary: colors.primary,
  },
};

/**
 * Root navigator.
 *
 * Flow:
 *   Onboarding -> Login -> Main (user bottom tabs)
 *                       \-> Admin (admin bottom tabs)
 *   Main  -> RegisterCattle    (modal push from the FAB)
 *   Admin -> AdminAddCattle    (pushed from the Cattle FAB)
 *
 * The Admin stack lives alongside the user Main stack so sign-in can route
 * either way without nested duplication.
 */
export default function RootNavigator() {
  const [bootstrapped, setBootstrapped] = useState(false);
  const [initialRoute, setInitialRoute] = useState('Onboarding');

  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      try {
        const [onboardingDone, session] = await Promise.all([
          isOnboardingComplete(),
          getSession(),
        ]);
        if (!mounted) return;

        if (!onboardingDone) {
          setInitialRoute('Onboarding');
        } else if (session?.role === 'admin') {
          setInitialRoute('Admin');
        } else if (session?.user_id) {
          setInitialRoute('Main');
        } else {
          setInitialRoute('Login');
        }
      } finally {
        if (mounted) setBootstrapped(true);
      }
    };

    bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  if (!bootstrapped) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[typography.bodyMd, styles.bootText]}>Loading GrazeGuard...</Text>
      </View>
    );
  }

  return (
    <View style={styles.navRoot}>
      <NavigationContainer ref={navigationRef} theme={navigationTheme}>
        <AppServicesBootstrap />
        <OfflineStatusBar />
        <Stack.Navigator
          initialRouteName={initialRoute}
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.appBackground },
          }}
        >
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} />
          <Stack.Screen
            name="NotificationSettings"
            component={NotificationSettingsScreen}
          />
          <Stack.Screen name="Help" component={HelpScreen} />
          <Stack.Screen name="Main" component={TabNavigator} />
          <Stack.Screen
            name="RegisterCattle"
            component={RegisterCattleScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            name="CattleAnalytics"
            component={CattleAnalyticsScreen}
            options={{ presentation: 'modal' }}
          />

          {/* --- Admin portal ---------------------------------------------- */}
          <Stack.Screen name="Admin" component={AdminDrawerNavigator} />
          <Stack.Screen
            name="AdminAddCattle"
            component={AdminAddCattleScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            name="AdminAddUser"
            component={AdminAddUserScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            name="AdminEditUser"
            component={AdminEditUserScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            name="AdminFarmBoundary"
            component={AdminFarmBoundaryScreen}
            options={{ presentation: 'modal' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  navRoot: {
    flex: 1,
  },
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.appBackground,
  },
  bootText: {
    marginTop: spacing.sm,
    color: colors.textSecondary,
  },
});
