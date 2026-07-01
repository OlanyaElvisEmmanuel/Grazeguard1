import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';
import AdminCattleScreen from '../screens/admin/AdminCattleScreen';
import AdminMapScreen from '../screens/admin/AdminMapScreen';
import AdminAlertsScreen from '../screens/admin/AdminAlertsScreen';
import AdminUsersScreen from '../screens/admin/AdminUsersScreen';
import AdminAnalyticsScreen from '../screens/admin/AdminAnalyticsScreen';
import { colors, spacing, typography } from '../theme';

const Tab = createBottomTabNavigator();

/**
 * Deprecated: the Admin portal now uses a Drawer navigator.
 * This file is intentionally kept for reference only.
 */
export default function AdminTabNavigator() {
  const insets = useSafeAreaInsets();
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
        name="AdminDashboard"
        component={AdminDashboardScreen}
        options={{ tabBarLabel: 'Dashboard' }}
      />
      <Tab.Screen
        name="AdminAnalytics"
        component={AdminAnalyticsScreen}
        options={{ tabBarLabel: 'Analytics' }}
      />
      <Tab.Screen
        name="AdminCattle"
        component={AdminCattleScreen}
        options={{ tabBarLabel: 'Cattle' }}
      />
      <Tab.Screen
        name="AdminMap"
        component={AdminMapScreen}
        options={{ tabBarLabel: 'Map' }}
      />
      <Tab.Screen
        name="AdminAlerts"
        component={AdminAlertsScreen}
        options={{
          tabBarLabel: 'Alerts',
          tabBarBadge: 3,
          tabBarBadgeStyle: styles.badge,
        }}
      />
      <Tab.Screen
        name="AdminUsers"
        component={AdminUsersScreen}
        options={{ tabBarLabel: 'Users' }}
      />
    </Tab.Navigator>
  );
}

const ROUTE_ICONS = {
  AdminDashboard: 'grid',
  AdminAnalytics: 'bar-chart',
  AdminCattle: 'paw',
  AdminMap: 'map',
  AdminAlerts: 'notifications',
  AdminUsers: 'people',
};

function TabIcon({ route, focused, color }) {
  const base = ROUTE_ICONS[route];
  const iconName = focused ? base : `${base}-outline`;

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
    letterSpacing: 0.6,
    marginTop: 2,
  },
  iconPill: {
    minWidth: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 14,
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
