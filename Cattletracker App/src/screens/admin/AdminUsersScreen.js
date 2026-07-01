import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import {
  Card,
  Chip,
  CustomButton,
  Header,
  InputField,
  ScreenHeader,
} from '../../components';
import { getUsers, setUserStatus } from '../../services/api';
import { getSession } from '../../services/session';
import { colors, radii, spacing, typography } from '../../theme';

/**
 * AdminUsersScreen - "User Management" list.
 *
 * Structure:
 *  - Title + subtitle
 *  - Primary CTA: "+ Add New User"
 *  - Card containing search input and horizontal role chips
 *  - List of user Cards (avatar + name + email + role + status + meta + last login)
 *  - Each card shows a kebab menu; we also surface inline Edit/Delete icons
 *    near it (per task spec) so admins can act without opening a menu.
 */
export default function AdminUsersScreen({ navigation }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [avatarUri, setAvatarUri] = useState(null);
  const [rows, setRows] = useState([]);

  const refreshUsers = useCallback(async () => {
    try {
      const res = await getUsers();
      setRows(Array.isArray(res?.data) ? res.data : []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await getSession();
        if (mounted) setAvatarUri(s?.avatarUri ?? null);
      } catch {
        // ignore
      }
      refreshUsers();
    })();
    
    const unsubscribe = navigation.addListener('focus', async () => {
      try {
        const s = await getSession();
        if (mounted) setAvatarUri(s?.avatarUri ?? null);
      } catch {}
      refreshUsers();
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [navigation, refreshUsers]);

  const users = useMemo(() => mapUsersRowsToUi(rows), [rows]);

  const counts = useMemo(() => {
    return users.reduce(
      (acc, u) => {
        acc.all += 1;
        if (u.roleTone === 'farmer') acc.farmers += 1;
        if (u.roleTone === 'officer') acc.officers += 1;
        if (u.status === 'active') acc.active += 1;
        if (u.status === 'offline') acc.offline += 1;
        if (u.isBlocked) acc.blocked += 1;
        return acc;
      },
      { all: 0, farmers: 0, officers: 0, active: 0, offline: 0, blocked: 0 },
    );
  }, [users]);

  const filters = useMemo(
    () => [
      { id: 'all', label: `All Users (${counts.all})` },
      { id: 'farmers', label: `Farmers (${counts.farmers})` },
      { id: 'officers', label: `Admins (${counts.officers})` },
      { id: 'active', label: `Active (${counts.active})` },
      { id: 'offline', label: `Offline (${counts.offline})` },
      { id: 'blocked', label: `Blocked (${counts.blocked})` },
    ],
    [counts],
  );

  const filtered = useMemo(() => {
    let list = users;
    if (filter === 'farmers')
      list = list.filter((u) => u.roleTone === 'farmer');
    else if (filter === 'officers')
      list = list.filter((u) => u.roleTone === 'officer');
    else if (filter === 'active')
      list = list.filter((u) => u.status === 'active');
    else if (filter === 'offline')
      list = list.filter((u) => u.status === 'offline');
    else if (filter === 'blocked')
      list = list.filter((u) => u.isBlocked);

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q),
      );
    }
    return list;
  }, [filter, query, users]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard"
        avatarUri={avatarUri}
        
        
        onMenuPress={() => navigation.toggleDrawer()}
      />

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id ?? Math.random())}
        ListHeaderComponent={
          <View>
            <ScreenHeader
              title="User Management"
              subtitle="Manage system access for farmers, officers, and administrators."
            />

            <View style={styles.listHeader}>
              <Card padded style={styles.filterCard}>
                <InputField
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search users by name or email..."
                  leftIconName="search"
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}
                >
                  {filters.map((f) => (
                    <Chip
                      key={f.id}
                      label={f.label}
                      selected={filter === f.id}
                      onPress={() => setFilter(f.id)}
                      style={styles.chip}
                    />
                  ))}
                </ScrollView>
              </Card>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <UserRow
            user={item}
            onEdit={() =>
              navigation.navigate('AdminEditUser', {
                user: item,
              })
            }
            onBlock={() => {
              const isBlocking = item.isBlocked;
              const next = isBlocking ? 'active' : 'blocking';
              Alert.alert(
                isBlocking ? 'Unblock user?' : 'Block user?',
                `${item.name}\n${item.email || ''}`.trim(),
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: isBlocking ? 'Unblock' : 'Block',
                    style: 'destructive',
                    onPress: async () => {
                      try {
                        await setUserStatus({ user_id: Number(item.id), status: next });
                        refreshUsers();
                      } catch (e) {
                        Alert.alert(
                          'Update failed',
                          String(e?.message || 'Could not update user status.'),
                        );
                      }
                    },
                  },
                ],
              );
            }}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      <Pressable
        style={[styles.fab, { backgroundColor: colors.primary }]}
        onPress={() => navigation.navigate('AdminAddUser')}
      >
        <Ionicons name="add" size={28} color={colors.white} />
      </Pressable>
    </SafeAreaView>
  );
}

function initialsFromName(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const a = parts[0]?.[0] ?? '';
  const b = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? '' : '';
  return (a + b).toUpperCase() || 'U';
}

function mapUsersRowsToUi(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((u) => {
    const roleRaw = String(u?.role ?? 'farmer').toLowerCase();
    const roleTone = roleRaw === 'admin' ? 'officer' : 'farmer';
    const name = u?.name ?? `User #${u?.user_id ?? ''}`;
    const accountStatus = String(u?.account_status ?? 'active').toLowerCase();
    const isBlocked = accountStatus === 'blocking';
    const lastActive = u?.last_active_at ? new Date(u.last_active_at) : null;
    const offline =
      lastActive && Date.now() - lastActive.getTime() > 20 * 60 * 1000;
    const status = offline ? 'offline' : 'active';
    return {
      id: String(u?.user_id ?? u?.id ?? Math.random()),
      name,
      email: u?.email ?? '',
      role: roleRaw === 'admin' ? 'Admin' : 'Farmer',
      roleTone,
      status,
      isBlocked,
      metaLabel: 'PHONE',
      metaValue: u?.phone_number ?? u?.phone ?? '—',
      herdsmanPhone: u?.herdsman_phone_number ?? '—',
      farmName: u?.farm_name ?? '',
      lastLogin: u?.created_at ? String(u.created_at).slice(0, 10) : '—',
      avatarUri: null,
      initials: initialsFromName(name),
    };
  });
}

function UserRow({ user, onEdit, onBlock }) {
  const stripColor =
    user.status === 'active'
      ? colors.primary
      : user.status === 'offline'
      ? colors.warning
      : colors.primary;

  return (
    <Card
      padded={false}
      statusStripColor={stripColor}
      contentStyle={styles.userInner}
    >
      <View style={styles.userTop}>
        <Avatar user={user} />

        <View style={styles.userBody}>
          <Text style={[typography.headlineSm, styles.userName]} numberOfLines={1}>
            {user.name}
          </Text>
          <Text style={[typography.bodyMd, styles.userEmail]} numberOfLines={1}>
            {user.email}
          </Text>

          <View style={styles.badgeRow}>
            <RoleBadge role={user.role} tone={user.roleTone} />
            <StatusDot status={user.status} blocked={user.isBlocked} />
          </View>
        </View>

        <View style={styles.userActions}>
          <Pressable hitSlop={6} style={styles.iconAction} onPress={onEdit}>
            <Ionicons
              name="create-outline"
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>
          <Pressable hitSlop={6} style={styles.iconAction} onPress={onBlock}>
            <Ionicons
              name="ban-outline"
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.userDivider} />

      <View style={styles.metaRow}>
        <View style={styles.metaCol}>
          <Text style={[typography.labelMd, styles.metaLabel]}>
            {user.metaLabel}
          </Text>
          <Text style={[typography.bodyLg, styles.metaValue]} numberOfLines={1}>
            {user.metaValue}
          </Text>
        </View>
        {user.role === 'Farmer' && (
          <View style={styles.metaCol}>
            <Text style={[typography.labelMd, styles.metaLabel]}>HERDSMAN</Text>
            <Text style={[typography.bodyLg, styles.metaValue]} numberOfLines={1}>
              {user.herdsmanPhone}
            </Text>
          </View>
        )}
        <View style={styles.metaCol}>
          <Text style={[typography.labelMd, styles.metaLabel]}>LAST LOGIN</Text>
          <Text style={[typography.bodyLg, styles.metaValue]} numberOfLines={1}>
            {user.lastLogin}
          </Text>
        </View>
      </View>
    </Card>
  );
}

function Avatar({ user }) {
  if (user.avatarUri) {
    return <Image source={{ uri: user.avatarUri }} style={styles.avatar} />;
  }
  return (
    <View style={[styles.avatar, styles.avatarFallback]}>
      <Text style={[typography.buttonLabel, styles.initials]}>
        {user.initials}
      </Text>
    </View>
  );
}

function RoleBadge({ role, tone }) {
  const config = ROLE_TONE[tone] ?? ROLE_TONE.farmer;
  return (
    <View style={[styles.roleBadge, { backgroundColor: config.bg }]}>
      <Text
        style={[
          typography.labelMd,
          styles.roleText,
          { color: config.fg },
        ]}
      >
        {role}
      </Text>
    </View>
  );
}

function StatusDot({ status, blocked }) {
  const active = status === 'active';
  const offline = status === 'offline';
  return (
    <View style={styles.statusWrap}>
      <View
        style={[
          styles.statusDot,
          {
            backgroundColor: active
              ? colors.primary
              : offline
              ? colors.warning
              : colors.primary,
          },
        ]}
      />
      <Text
        style={[
          typography.bodyMd,
          styles.statusText,
          {
            color: active
              ? colors.primary
              : offline
              ? colors.warning
              : colors.primary,
          },
        ]}
      >
        {active ? 'Active' : 'Offline'}
      </Text>
      {blocked ? (
        <View style={styles.blockedPill}>
          <Text style={[typography.labelSm, styles.blockedText]}>Blocked</Text>
        </View>
      ) : null}
    </View>
  );
}

const ROLE_TONE = {
  farmer: { bg: colors.secondaryLight, fg: colors.primaryDark },
  officer: { bg: '#D6E4F5', fg: '#2E4D78' },
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl + spacing.md,
  },
  listHeader: {
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  title: {
    color: colors.textPrimary,
  },
  subtitle: {
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  addBtn: {
    marginBottom: spacing.md,
  },
  filterCard: {
    marginBottom: spacing.md,
  },
  chipsRow: {
    marginTop: spacing.md,
  },
  chip: {
    marginRight: spacing.sm,
  },
  separator: {
    height: spacing.md,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // User card
  userInner: {
    paddingVertical: spacing.md,
    paddingLeft: spacing.md + 6,
    paddingRight: spacing.md,
  },
  userTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  userBody: {
    flex: 1,
  },
  userActions: {
    flexDirection: 'row',
  },
  iconAction: {
    padding: 4,
    marginLeft: 2,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceContainerHigh,
    marginRight: spacing.md,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: colors.textSecondary,
  },
  userName: {
    color: colors.textPrimary,
  },
  userEmail: {
    color: colors.textSecondary,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    flexWrap: 'wrap',
  },
  roleBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: spacing.sm,
  },
  roleText: {
    textTransform: 'uppercase',
    fontSize: 10,
    letterSpacing: 0.8,
  },
  statusWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceContainerHigh,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  userDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
  },
  metaCol: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  metaLabel: {
    color: colors.textMuted,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  metaValue: {
    color: colors.textPrimary,
    fontWeight: '600',
    marginTop: 2,
  },
});
