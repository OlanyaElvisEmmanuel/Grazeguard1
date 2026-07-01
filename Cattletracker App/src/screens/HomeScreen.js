import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { AppState } from 'react-native';
import {
  Alert,
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { CattleCard, Chip, Header, EmptyState, SkeletonList } from '../components';
import { deleteCattle, getCattle } from '../services/api';
import { colors, radii, shadows, spacing, typography } from '../theme';
import { useToast } from '../components/Toast';

export default function HomeScreen({ navigation }) {
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [cattle, setCattle] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const { showToast } = useToast();

  const FILTERS = useMemo(
    () => [
      { id: 'all', label: 'All Cattle' },
      { id: 'safe', label: 'Safe' },
      { id: 'warning', label: 'Warning' },
      { id: 'stray', label: 'Stray' },
      { id: 'critical', label: 'Critical' },
    ],
    []
  );

  useFocusEffect(
    useCallback(() => {
      fetchData();
      
      let id;
      const startPolling = () => {
        clearInterval(id);
        id = setInterval(() => {
          fetchData();
        }, 10000);
      };

      startPolling();

      const subscription = AppState.addEventListener('change', (nextAppState) => {
        if (nextAppState === 'active') {
          fetchData();
          startPolling();
        } else if (nextAppState === 'background' || nextAppState === 'inactive') {
          clearInterval(id);
        }
      });

      return () => {
        clearInterval(id);
        subscription.remove();
      };
    }, [])
  );

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const cattleResponse = await getCattle();
      setCattle(cattleResponse?.data ?? []);
    } catch (err) {
      showToast(err.message || 'Failed to load cattle.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const mappedCattle = useMemo(() => {
    return cattle.map((item) => {
      const raw = String(item.computed_status ?? item.status ?? 'safe').toLowerCase();
      const status = raw === 'critical' ? 'critical' : raw === 'stray' ? 'stray' : raw === 'warning' ? 'warning' : 'safe';

      return {
        id: `c-${item.cattle_id}`,
        cattleId: Number(item.cattle_id),
        name: item.name || `Cattle ${item.cattle_id}`,
        tagId: String(item.device_id || item.cattle_id),
        deviceId: item.device_id ? String(item.device_id) : '',
        location: item.owner_name || 'Unknown Owner',
        status,
        breed: item.breed ?? '',
        date_of_birth: item.date_of_birth ?? null,
        weight_kg: item.weight_kg ?? null,
        gender: item.gender ?? 'unknown',
        notes: item.notes ?? '',
        updatedLabel: item.recorded_at
          ? new Date(item.recorded_at).toLocaleTimeString()
          : 'recently',
        avatarUri: null,
      };
    });
  }, [cattle]);

  const filtered = useMemo(() => {
    let result = mappedCattle;
    if (selectedFilter !== 'all') {
      result = result.filter((c) => c.status === selectedFilter);
    }
    
    return [...result].sort((a, b) => {
      switch (sortOrder) {
        case 'name_asc': return a.name.localeCompare(b.name);
        case 'name_desc': return b.name.localeCompare(a.name);
        case 'oldest': return a.cattleId - b.cattleId;
        case 'newest':
        default: return b.cattleId - a.cattleId;
      }
    });
  }, [mappedCattle, selectedFilter, sortOrder]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard"
        onAvatarPress={() => navigation.navigate('Profile')}
        avatarUri={null}
      />

      <View style={styles.headerBlock}>
        <View style={styles.heroSummary}>
          <Text style={[typography.headlineLg, styles.title]}>My Cattle</Text>
          <Text style={[typography.bodyMd, styles.heroSubtitle]}>
            {cattle.length} total • {cattle.filter(c => c.status === 'stray' || c.status === 'critical' || c.status === 'warning').length} alerts
          </Text>
        </View>

        <View style={styles.titleRow}>
          <Text style={[typography.headlineMd, styles.title]}>Overview</Text>
          <Pressable style={styles.filterBtn} hitSlop={6} onPress={() => setFilterModalOpen(true)}>
            <Ionicons name="options-outline" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.chipsRow}>
          {FILTERS.map((herd) => (
            <Chip
              key={herd.id}
              label={herd.label}
              selected={selectedFilter === herd.id}
              onPress={() => setSelectedFilter(herd.id)}
              style={styles.chip}
            />
          ))}
        </View>
      </View>

      {loading && cattle.length === 0 ? (
        <View style={styles.skeletonContainer}>
          <SkeletonList count={4} />
        </View>
      ) : (
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <CattleCard
            cattle={item}
            onAnalytics={() => navigation.navigate('CattleAnalytics', { cattle: item })}
            onEdit={() =>
              navigation.navigate('RegisterCattle', {
                mode: 'edit',
                cattle: item,
              })
            }
            onDelete={() => handleDelete(item)}
          />
        )}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState 
            icon="paw-outline"
            title="No Cattle Found"
            description="You haven't registered any cattle yet. Tap the + button to add your first animal."
            style={styles.emptyWrap}
          />
        }
      />
      )}


      <Modal visible={filterModalOpen} transparent animationType="slide" onRequestClose={() => setFilterModalOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setFilterModalOpen(false)} />
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <Text style={[typography.headlineSm, { color: colors.textPrimary }]}>Sort Cattle</Text>
            <Pressable hitSlop={10} onPress={() => setFilterModalOpen(false)}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>
          <View style={{ marginTop: spacing.md }}>
            {[
              { id: 'newest', label: 'Newest First' },
              { id: 'oldest', label: 'Oldest First' },
              { id: 'name_asc', label: 'Name (A-Z)' },
              { id: 'name_desc', label: 'Name (Z-A)' },
            ].map((opt) => (
              <Pressable
                key={opt.id}
                style={styles.pickerRow}
                onPress={() => {
                  setSortOrder(opt.id);
                  setFilterModalOpen(false);
                }}
              >
                <Text style={[typography.bodyLg, { color: sortOrder === opt.id ? colors.primary : colors.textPrimary }]}>
                  {opt.label}
                </Text>
                {sortOrder === opt.id && <Ionicons name="checkmark" size={20} color={colors.primary} />}
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );

  async function executeDelete(item) {
    try {
      const res = await deleteCattle({ cattle_id: item.cattleId });
      if (res?.data?._queued) {
        setCattle((prev) =>
          prev.filter((c) => Number(c.cattle_id) !== item.cattleId)
        );
      } else {
        fetchData();
      }
    } catch (err) {
      showToast(err.message || 'Failed to delete cattle.', 'error');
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
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  headerBlock: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  heroSummary: {
    marginBottom: spacing.md,
  },
  heroSubtitle: {
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  title: {
    color: colors.textPrimary,
  },
  filterBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingBottom: 120,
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
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  centerText: {
    marginTop: spacing.sm,
    color: colors.textSecondary,
  },
  errorText: {
    color: colors.danger,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  emptyWrap: {
    marginTop: spacing.xl,
  },
  skeletonContainer: {
    paddingHorizontal: spacing.lg,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  modalSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});

function CustomRetryButton({ onPress }) {
  return (
    <Pressable onPress={onPress} style={stylesRetry.button}>
      <Text style={stylesRetry.label}>Retry</Text>
    </Pressable>
  );
}

const stylesRetry = StyleSheet.create({
  button: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.md,
  },
  label: {
    ...typography.buttonLabel,
    color: colors.white,
  },
});
