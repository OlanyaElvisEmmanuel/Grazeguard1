import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import {
  CattleCard,
  Chip,
  Header,
  InputField,
  ScreenHeader,
} from '../../components';
import { getCattle, deleteCattle } from '../../services/api';
import { getSession } from '../../services/session';
import { colors, shadows, spacing, typography } from '../../theme';

/**
 * AdminCattleScreen - Cattle Directory.
 *
 * Matches the inspire mock:
 *  - Title + subtitle at the top
 *  - Rounded search bar (InputField)
 *  - Horizontal filter chips with counts (All / Safe / Stray / Critical)
 *  - Scrollable list of CattleCard rows
 *  - Floating "+" FAB that opens AdminAddCattle
 */
export default function AdminCattleScreen({ navigation }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [avatarUri, setAvatarUri] = useState(null);
  const [rows, setRows] = useState([]);

  const fetchData = async () => {
    try {
      const res = await getCattle();
      setRows(Array.isArray(res?.data) ? res.data : []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await getSession();
        if (mounted) setAvatarUri(s?.avatarUri ?? null);
      } catch {
        // ignore
      }
      if (mounted) fetchData();
    })();
    return () => {
      mounted = false;
    };
  }, []);

  async function executeDelete(item) {
    try {
      const res = await deleteCattle({ cattle_id: item.cattleId || item.tagId });
      if (res?.data?._queued) {
        setRows((prev) => prev.filter((c) => String(c.cattle_id) !== String(item.cattleId || item.tagId)));
      } else {
        fetchData();
      }
    } catch (err) {
      // ignore or show toast
    }
  }

  async function handleDelete(item) {
    if (Platform.OS === 'web') {
      if (window.confirm(`Are you sure you want to delete ${item.name}?`)) {
        executeDelete(item);
      }
      return;
    }

    Alert.alert(
      'Delete Cattle',
      `Are you sure you want to delete ${item.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => executeDelete(item),
        },
      ]
    );
  }

  const cattle = useMemo(() => mapCattleRowsToUi(rows), [rows]);

  const counts = useMemo(() => countByStatus(cattle), [cattle]);

  const chips = useMemo(
    () =>
      ADMIN_CATTLE_FILTERS.map((f) => ({
        ...f,
        label: `${f.label} (${filterCount(f.id, counts)})`,
      })),
    [counts],
  );

  const filtered = useMemo(() => {
    let list = cattle;
    if (filter !== 'all') list = list.filter((c) => c.status === filter);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.tagId.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          (c.subtitle ?? '').toLowerCase().includes(q),
      );
    }
    return list;
  }, [filter, query, cattle]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard"
        avatarUri={avatarUri}
        
        
        onMenuPress={() => navigation.toggleDrawer()}
        rightIconName="search"
        onRightPress={() => {}}
      />

      <ScreenHeader
        title="Cattle Directory"
        subtitle="Manage and track your herd's status and location."
      />

      <View style={styles.headingBlock}>
        <View style={styles.searchWrap}>
          <InputField
            value={query}
            onChangeText={setQuery}
            placeholder="Search by ID or Tag..."
            leftIconName="search"
          />
        </View>

        <View style={styles.chipsRow}>
          {chips.map((chip) => (
            <Chip
              key={chip.id}
              label={chip.label}
              selected={filter === chip.id}
              onPress={() => setFilter(chip.id)}
              style={styles.chip}
            />
          ))}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <CattleCard
            cattle={item}
            onEdit={() => navigation.navigate('AdminAddCattle', { mode: 'edit', cattle: item })}
            onDelete={() => handleDelete(item)}
          />
        )}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <Text style={[typography.bodyMd, styles.empty]}>
            No cattle match your filters.
          </Text>
        }
      />

      <Pressable
        style={[styles.fab, shadows.level2]}
        onPress={() => navigation.navigate('AdminAddCattle')}
      >
        <Ionicons name="add" size={28} color={colors.white} />
      </Pressable>
    </SafeAreaView>
  );
}

const ADMIN_CATTLE_FILTERS = [
  { id: 'all', label: 'All Cattle' },
  { id: 'safe', label: 'Safe' },
  { id: 'stray', label: 'Stray' },
  { id: 'critical', label: 'Critical' },
];

function countByStatus(cattle) {
  return cattle.reduce(
    (acc, c) => {
      acc.all += 1;
      acc[c.status] = (acc[c.status] ?? 0) + 1;
      return acc;
    },
    { all: 0, safe: 0, stray: 0, critical: 0 },
  );
}

function filterCount(id, counts) {
  return counts[id] ?? 0;
}

function mapCattleRowsToUi(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const rawStatus = String(r?.computed_status ?? r?.status ?? 'safe').toLowerCase();
    const status =
        rawStatus === 'critical' ? 'critical'
        : rawStatus === 'stray' ? 'stray'
        : rawStatus === 'warning' ? 'warning'
        : 'safe';
    const tagId = String(r?.cattle_id ?? '');
    const owner = r?.owner_name ? String(r.owner_name) : 'Unknown owner';
    const device = r?.device_unique_id 
      ? `Tracker ${r.device_unique_id}` 
      : (r?.device_id != null ? `Device ${r.device_id}` : 'No device');
    return {
      id: String(r?.cattle_id ?? r?.id ?? Math.random()),
      name: r?.name ?? `Cattle #${tagId}`,
      tagId,
      subtitle: owner,
      location: device,
      status,
      updatedLabel: r?.recorded_at ?? 'recently',
      avatarUri: null,
      breed: r?.breed ?? '',
      date_of_birth: r?.date_of_birth ?? null,
      weight_kg: r?.weight_kg ?? null,
      gender: r?.gender ?? 'unknown',
      notes: r?.notes ?? '',
      device_id: r?.device_id ?? null,
      owner_id: r?.owner_id ?? null,
    };
  });
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  headingBlock: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: {
    color: colors.textPrimary,
  },
  subtitle: {
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  searchWrap: {
    marginBottom: spacing.md,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 140,
  },
  separator: {
    height: spacing.md,
  },
  empty: {
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
