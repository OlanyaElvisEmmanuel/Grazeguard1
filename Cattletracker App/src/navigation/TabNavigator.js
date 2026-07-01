import React, { useEffect, useState } from 'react';
import { DeviceEventEmitter, Platform, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import HomeScreen from '../screens/HomeScreen';
import MapScreen from '../screens/MapScreen';
import AlertsScreen from '../screens/AlertsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { getAlertsUnreadCount } from '../services/api';
import { ALERTS_CHANGED_EVENT } from '../services/alertsEvents';
import { colors, spacing, typography } from '../theme';

const Tab = createBottomTabNavigator();

/**
 * Bottom tab bar matching the GrazeGuard design:
 *  - 4 tabs: Cattle / Map / Alerts / Profile
 *  - Selected tab gets a pill-shaped secondary-light-green background
 *  - Red dot on Alerts when there are active alerts (surfaced via tabBarBadge)
 *
 * All icon + label colors route through the theme so this navigator stays
 * consistent with the rest of the design system.
 */
export default function TabNavigator() {
  const [unread, setUnread] = useState(0);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const res = await getAlertsUnreadCount();
        const n = Number(res?.data?.unread ?? 0);
        if (mounted) setUnread(Number.isFinite(n) && n > 0 ? n : 0);
      } catch {
        if (mounted) setUnread(0);
      }
    };
    load();
    const id = setInterval(load, 5000);
    const sub = DeviceEventEmitter.addListener(ALERTS_CHANGED_EVENT, () => {
      load();
    });
    return () => {
      mounted = false;
      clearInterval(id);
      sub.remove();
    };
  }, []);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: [
          styles.tabBar,
          {
            height: 60 + Math.max(insets.bottom, 8),
            paddingBottom: Math.max(insets.bottom, 8),
          },
        ],
        tabBarItemStyle: styles.tabItem,
        tabBarLabelStyle: [typography.labelSm, styles.tabLabel],
        tabBarIcon: ({ focused, color }) => (
          <TabIcon route={route.name} focused={focused} color={color} />
        ),
      })}
    >
      <Tab.Screen
        name="Cattle"
        component={HomeScreen}
        options={{ tabBarLabel: 'CATTLE' }}
      />
      <Tab.Screen
        name="Map"
        component={MapScreen}
        options={{ tabBarLabel: 'MAP' }}
      />
      <Tab.Screen
        name="Alerts"
        component={AlertsScreen}
        options={{
          tabBarLabel: 'ALERTS',
          tabBarBadge: unread > 0 ? unread : undefined,
          tabBarBadgeStyle: styles.badge,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ tabBarLabel: 'PROFILE' }}
      />
    </Tab.Navigator>
  );
}

const ROUTE_ICONS = {
  Cattle: 'paw',
  Map: 'map',
  Alerts: 'notifications',
  Profile: 'person',
};

function TabIcon({ route, focused, color }) {
  const iconName = focused
    ? ROUTE_ICONS[route]
    : `${ROUTE_ICONS[route]}-outline`;

  return (
    <View style={[styles.iconPill, focused && styles.iconPillActive]}>
      <Ionicons name={iconName} size={22} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    paddingTop: spacing.sm,
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  tabItem: {
    paddingTop: 4,
  },
  tabLabel: {
    fontSize: 10,
    letterSpacing: 1,
    marginTop: 2,
  },
  iconPill: {
    minWidth: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: colors.secondaryLight,
  },
  badge: {
    backgroundColor: colors.danger,
    color: colors.white,
    fontSize: 10,
    minWidth: 16,
    height: 16,
    lineHeight: 16,
  },
});
