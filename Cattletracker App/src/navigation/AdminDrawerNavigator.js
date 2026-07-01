import React, { useEffect, useMemo, useState } from 'react';
import { DeviceEventEmitter, Image, StyleSheet, Text, View } from 'react-native';
import { createDrawerNavigator, DrawerContentScrollView, DrawerItem } from '@react-navigation/drawer';
import { Ionicons } from '@expo/vector-icons';

import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';
import AdminCattleScreen from '../screens/admin/AdminCattleScreen';
import AdminMapScreen from '../screens/admin/AdminMapScreen';
import AdminAlertsScreen from '../screens/admin/AdminAlertsScreen';
import AdminUsersScreen from '../screens/admin/AdminUsersScreen';
import AdminAnalyticsScreen from '../screens/admin/AdminAnalyticsScreen';
import AdminSettingsScreen from '../screens/admin/AdminSettingsScreen';
import AdminDevicesScreen from '../screens/admin/AdminDevicesScreen';
import { getAlertsUnreadCount } from '../services/api';
import { ALERTS_CHANGED_EVENT } from '../services/alertsEvents';
import { clearSession } from '../services/session';
import { colors, spacing, typography } from '../theme';

const Drawer = createDrawerNavigator();

const ITEMS = [
  { name: 'AdminDashboard', label: 'Dashboard', icon: 'grid' },
  { name: 'AdminCattle', label: 'Cattle', icon: 'paw' },
  { name: 'AdminMap', label: 'Map', icon: 'map' },
  { name: 'AdminAlerts', label: 'Alerts', icon: 'notifications' },
  { name: 'AdminUsers', label: 'Users', icon: 'people' },
  { name: 'AdminDevices', label: 'Devices', icon: 'hardware-chip' },
  { name: 'AdminAnalytics', label: 'Analytics', icon: 'bar-chart' },
  { name: 'AdminSettings', label: 'Settings', icon: 'settings' },
];

function AppDrawerContent(props) {
  const state = props.state;
  const activeRouteName = state?.routeNames?.[state.index] ?? '';
  const [unread, setUnread] = useState(0);

  const items = useMemo(() => ITEMS, []);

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
    <DrawerContentScrollView {...props} contentContainerStyle={styles.drawerScroll}>
      <View style={styles.brand}>
        <Image source={require('../../assets/icon.png')} style={{ width: 48, height: 48, resizeMode: 'contain', marginBottom: 8 }} />
        <Text style={[typography.headlineSm, styles.brandTitle]}>GrazeGuard</Text>
        <Text style={[typography.bodyMd, styles.brandSub]}>Admin</Text>
      </View>

      <View style={styles.section}>
        {items.map((it) => {
          const focused = activeRouteName === it.name;
          const iconName = focused ? it.icon : `${it.icon}-outline`;
          const showBadge = it.name === 'AdminAlerts' && unread > 0;
          return (
            <DrawerItem
              key={it.name}
              label={() => (
                <View style={styles.drawerLabelRow}>
                  <Text style={[typography.bodyMd, styles.drawerLabelText, focused && styles.drawerLabelFocused]}>
                    {it.label}
                  </Text>
                  {showBadge ? (
                    <View style={styles.badge}>
                      <Text style={[typography.labelSm, styles.badgeText]} numberOfLines={1}>
                        {unread > 99 ? '99+' : String(unread)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
              focused={focused}
              onPress={() => props.navigation.navigate(it.name)}
              icon={({ size, color }) => (
                <Ionicons name={iconName} size={size} color={color} />
              )}
              activeTintColor={colors.primary}
              inactiveTintColor={colors.textSecondary}
              activeBackgroundColor={colors.secondaryLight}
              style={styles.drawerItem}
            />
          );
        })}
      </View>

      <View style={styles.footer}>
        <DrawerItem
          label="Logout"
          onPress={async () => {
            await clearSession();
            props.navigation.getParent()?.reset({
              index: 0,
              routes: [{ name: 'Login' }],
            });
          }}
          icon={({ size, color }) => (
            <Ionicons name="log-out-outline" size={size} color={color} />
          )}
          inactiveTintColor={colors.danger}
          labelStyle={[typography.bodyMd, styles.logoutLabel]}
          style={styles.drawerItem}
        />
      </View>
    </DrawerContentScrollView>
  );
}

export default function AdminDrawerNavigator() {
  return (
    <Drawer.Navigator
      screenOptions={{
        headerShown: false,
        drawerType: 'slide',
        drawerPosition: 'left',
        drawerStyle: styles.drawer,
        sceneContainerStyle: { backgroundColor: colors.appBackground },
      }}
      drawerContent={(props) => <AppDrawerContent {...props} />}
    >
      {/* Keep names identical to the previous tab routes so existing navigation calls still work */}
      <Drawer.Screen name="AdminDashboard" component={AdminDashboardScreen} />
      <Drawer.Screen name="AdminAnalytics" component={AdminAnalyticsScreen} />
      <Drawer.Screen name="AdminCattle" component={AdminCattleScreen} />
      <Drawer.Screen name="AdminMap" component={AdminMapScreen} />
      <Drawer.Screen name="AdminAlerts" component={AdminAlertsScreen} />
      <Drawer.Screen name="AdminUsers" component={AdminUsersScreen} />
      <Drawer.Screen name="AdminDevices" component={AdminDevicesScreen} />
      <Drawer.Screen name="AdminSettings" component={AdminSettingsScreen} />
    </Drawer.Navigator>
  );
}

const styles = StyleSheet.create({
  drawer: {
    backgroundColor: colors.white,
    width: 290,
  },
  drawerScroll: {
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  brand: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  brandTitle: {
    color: colors.primary,
    letterSpacing: 1,
    fontWeight: '800',
  },
  brandSub: {
    color: colors.textSecondary,
    marginTop: 2,
  },
  section: {
    paddingTop: spacing.sm,
  },
  drawerItem: {
    borderRadius: 14,
    marginHorizontal: spacing.sm,
  },
  drawerLabel: {
    marginLeft: -8,
  },
  drawerLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flex: 1,
    paddingRight: spacing.sm,
  },
  drawerLabelText: {
    color: colors.textSecondary,
    flex: 1,
  },
  drawerLabelFocused: {
    color: colors.primary,
    fontWeight: '700',
  },
  badge: {
    minWidth: 26,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },
  badgeText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  footer: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  logoutLabel: {
    marginLeft: -8,
    color: colors.danger,
    fontWeight: '700',
  },
});

