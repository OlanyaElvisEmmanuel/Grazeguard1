import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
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
import MapView, {
  Marker,
  Polygon,
  PROVIDER_DEFAULT,
} from 'react-native-maps';
import { useFocusEffect } from '@react-navigation/native';

import {
  Card,
  Chip,
  CustomButton,
  Header,
  InputField,
  ScreenHeader,
} from '../../components';
import { ADMIN_OVERVIEW_REGION } from '../../data/constants';
import { getCattle, getFarms, getGeofence, setGeofencePolygon } from '../../services/api';
import { getSession } from '../../services/session';
import { colors, radii, shadows, spacing, typography } from '../../theme';

function centroid(coords) {
  const list = (coords ?? []).filter(
    (c) =>
      c &&
      typeof c.latitude === 'number' &&
      typeof c.longitude === 'number' &&
      !Number.isNaN(c.latitude) &&
      !Number.isNaN(c.longitude),
  );
  if (!list.length) return null;
  const sum = list.reduce(
    (acc, p) => {
      acc.lat += p.latitude;
      acc.lng += p.longitude;
      return acc;
    },
    { lat: 0, lng: 0 },
  );
  return { latitude: sum.lat / list.length, longitude: sum.lng / list.length };
}

/**
 * AdminMapScreen - live tracking view.
 *
 * Uses `react-native-maps` to render real terrain. Overlays (filter chips,
 * zoom/locate controls, and the selected-cattle detail card) stay pinned on
 * top of the map via absolute positioning. Markers are drawn as custom
 * circular rings tinted by each cattle's status.
 */
export default function AdminMapScreen({ navigation }) {
  const mapRef = useRef(null);
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [mapType, setMapType] = useState('standard');
  const [avatarUri, setAvatarUri] = useState(null);
  const [rows, setRows] = useState([]);
  const [farms, setFarms] = useState([]);
  const [farmPickerOpen, setFarmPickerOpen] = useState(false);
  const [farmQuery, setFarmQuery] = useState('');
  const [selectedFarmOwnerId, setSelectedFarmOwnerId] = useState(null);
  const [farmQuickSearch, setFarmQuickSearch] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);

  // Polygon draw/edit state (same UX as farmer MapScreen)
  const [drawMode, setDrawMode] = useState(false);
  const [ring, setRing] = useState([]);
  const [existingFence, setExistingFence] = useState([]);
  const [editingExisting, setEditingExisting] = useState(false);
  const [editFence, setEditFence] = useState([]);
  const [savingFence, setSavingFence] = useState(false);
  const [fenceError, setFenceError] = useState('');
  const fetchInFlightRef = useRef(false);

  const refresh = useCallback(async () => {
    if (fetchInFlightRef.current) return;
    fetchInFlightRef.current = true;
    try {
      const cRes = await getCattle();
      setRows(Array.isArray(cRes?.data) ? cRes.data : []);
      try {
        const fRes = await getFarms();
        setFarms(Array.isArray(fRes?.data) ? fRes.data : []);
      } catch {
        // ignore farms fetch errors
      }
    } catch {
      // ignore
    } finally {
      fetchInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await getSession();
        if (mounted) setAvatarUri(s?.avatar_uri ?? s?.avatarUri ?? null);
      } catch {
        // ignore
      }
      try {
        await refresh();
      } catch {
        // ignore
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refresh]);

  // Auto refresh positions while focused (near real-time)
  useFocusEffect(
    useCallback(() => {
      const id = setInterval(() => {
        refresh();
      }, 10000);
      return () => clearInterval(id);
    }, [refresh])
  );

  const all = useMemo(() => mapCattleRowsToUi(rows), [rows]);

  const filteredByFarm = useMemo(() => {
    if (!selectedFarmOwnerId) return all;
    return all.filter((c) => Number(c.ownerId ?? 0) === Number(selectedFarmOwnerId));
  }, [all, selectedFarmOwnerId]);

  const visibleFarms = useMemo(() => {
    const list = Array.isArray(farms) ? farms : [];
    return selectedFarmOwnerId
      ? list.filter((f) => Number(f.owner_id) === Number(selectedFarmOwnerId))
      : list;
  }, [farms, selectedFarmOwnerId]);

  const searchSuggestions = useMemo(() => {
    const q = farmQuickSearch.trim().toLowerCase();
    if (!q) return [];
    
    const matchedFarms = (Array.isArray(farms) ? farms : []).filter((f) => {
      const a = String(f?.farm_name ?? '').toLowerCase();
      const b = String(f?.farmer_name ?? '').toLowerCase();
      return a.includes(q) || b.includes(q);
    }).map(f => ({ type: 'farm', label: `${f.farm_name || 'Farm'} (${f.farmer_name || 'Farmer'})`, data: f }));

    const matchedCattle = all.filter((c) => {
      const a = String(c?.name ?? '').toLowerCase();
      const b = String(c?.tagId ?? '').toLowerCase();
      return a.includes(q) || b.includes(q);
    }).map(c => ({ type: 'cattle', label: `${c.name ?? c.tagId} (Cattle)`, data: c }));

    return [...matchedFarms, ...matchedCattle].slice(0, 5);
  }, [farmQuickSearch, farms, all]);

  const handleSelectSuggestion = (suggestion) => {
    setFarmQuickSearch('');
    if (suggestion.type === 'farm') {
      setSelectedFarmOwnerId(Number(suggestion.data.owner_id));
      const raw = suggestion.data.polygon_json;
      if (raw) {
        let j = null;
        try { j = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch {}
        if (Array.isArray(j) && j.length >= 3) {
          const coords = j.map((p) => ({
            latitude: Number(p.latitude != null ? p.latitude : p[0] != null ? p[0] : p.lat),
            longitude: Number(p.longitude != null ? p.longitude : p[1] != null ? p[1] : p.lng),
          })).filter((c) => !Number.isNaN(c.latitude) && !Number.isNaN(c.longitude));
          if (coords.length > 0 && mapRef.current) {
            mapRef.current.fitToCoordinates(coords, { edgePadding: { top: 50, right: 50, bottom: 50, left: 50 }, animated: true });
          }
        }
      }
    } else if (suggestion.type === 'cattle') {
      setSelectedFarmOwnerId(null);
      focusCattle(suggestion.data);
    }
  };

  const filtered = useMemo(() => {
    if (filter === 'alerts') {
      return filteredByFarm.filter((c) => c.status === 'stray' || c.status === 'critical' || c.status === 'warning');
    }
    return filteredByFarm;
  }, [filter, filteredByFarm]);

  const selected = useMemo(
    () => filtered.find((c) => c.id === selectedId) ?? filtered[0] ?? null,
    [selectedId, filtered],
  );

  // Load existing polygon for selected cattle
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cid = Number(selected?.cattleId ?? selected?.id ?? 0);
      if (!cid) {
        setExistingFence([]);
        setEditFence([]);
        return;
      }
      try {
        const r = await getGeofence({ cattle_id: cid });
        const g = r?.data;
        const raw = g?.polygon_json;
        if (!raw) {
          if (!cancelled) setExistingFence([]);
          if (!cancelled) setEditFence([]);
          return;
        }
        const j = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!Array.isArray(j) || j.length < 3) {
          if (!cancelled) setExistingFence([]);
          if (!cancelled) setEditFence([]);
          return;
        }
        const coords = j
          .map((p) => ({
            latitude: Number(p.latitude != null ? p.latitude : p[0] != null ? p[0] : p.lat),
            longitude: Number(p.longitude != null ? p.longitude : p[1] != null ? p[1] : p.lng),
          }))
          .filter((c) => !Number.isNaN(c.latitude) && !Number.isNaN(c.longitude));
        if (!cancelled) setExistingFence(coords);
        if (!cancelled) setEditFence(coords);
      } catch {
        if (!cancelled) setExistingFence([]);
        if (!cancelled) setEditFence([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selected?.id]);

  useEffect(() => {
    if (selectedId == null && filtered[0]?.id) {
      setSelectedId(filtered[0].id);
    }
  }, [selectedId, filtered]);

  // Removed the auto-zoom effect that was resetting the camera every time data polled.

  const handleRecenter = () => {
    mapRef.current?.animateToRegion(ADMIN_OVERVIEW_REGION, 600);
  };

  const handleZoom = (factor) => {
    mapRef.current?.getCamera().then((cam) => {
      mapRef.current?.animateCamera(
        { ...cam, zoom: (cam.zoom ?? 14) + factor },
        { duration: 250 },
      );
    });
  };

  const toggleLayers = () => {
    setMapType((prev) => (prev === 'standard' ? 'hybrid' : 'standard'));
  };

  const focusCattle = (cattle) => {
    setSelectedId(cattle.id);
    setDetailOpen(true);
    mapRef.current?.animateToRegion(
      {
        ...cattle.coordinate,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      },
      400,
    );
  };

  const handleMapPress = (e) => {
    if (!drawMode) {
      setDetailOpen(false);
      return;
    }
    const c = e.nativeEvent.coordinate;
    setRing((prev) => [...prev, c]);
  };

  const clearDrawing = () => {
    setRing([]);
    setFenceError('');
  };

  const undoLastPoint = () => {
    setRing((prev) => prev.slice(0, -1));
    setFenceError('');
  };

  const movePoint = (index, next, which) => {
    const setter = which === 'existing' ? setEditFence : setRing;
    setter((prev) => {
      if (!prev[index]) return prev;
      const copy = prev.slice();
      copy[index] = { latitude: next.latitude, longitude: next.longitude };
      return copy;
    });
  };

  const maybeDeletePoint = (index, which) => {
    const arr = which === 'existing' ? editFence : ring;
    if (arr.length <= 3) {
      setFenceError('A polygon needs at least 3 points.');
      return;
    }
    Alert.alert('Remove point?', 'Delete this corner point from the polygon?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          const setter = which === 'existing' ? setEditFence : setRing;
          setter((prev) => prev.filter((_, i) => i !== index));
        },
      },
    ]);
  };

  const savePolygon = async () => {
    const cid = Number(selected?.cattleId ?? selected?.id ?? 0);
    if (!cid) return;
    if (ring.length < 3) {
      setFenceError('Add at least three points by tapping the map.');
      return;
    }
    setFenceError('');
    setSavingFence(true);
    try {
      const coords = ring.map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
      await setGeofencePolygon({ cattle_id: cid, coordinates: coords });
      setDrawMode(false);
      setRing([]);
      const r = await getGeofence({ cattle_id: cid });
      const raw = r?.data?.polygon_json;
      if (raw) {
        const j = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (Array.isArray(j) && j.length >= 3) {
          const coords2 = j
            .map((p) => ({
              latitude: Number(p.latitude != null ? p.latitude : p[0] != null ? p[0] : p.lat),
              longitude: Number(p.longitude != null ? p.longitude : p[1] != null ? p[1] : p.lng),
            }))
            .filter((c) => !Number.isNaN(c.latitude) && !Number.isNaN(c.longitude));
          setExistingFence(coords2);
          setEditFence(coords2);
        }
      }
    } catch (err) {
      setFenceError(String(err?.message || err || 'Could not save geofence.'));
    } finally {
      setSavingFence(false);
    }
  };

  const saveEditedFence = async () => {
    const cid = Number(selected?.cattleId ?? selected?.id ?? 0);
    if (!cid) return;
    if (editFence.length < 3) {
      setFenceError('A polygon needs at least three points.');
      return;
    }
    setFenceError('');
    setSavingFence(true);
    try {
      const coords = editFence.map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
      await setGeofencePolygon({ cattle_id: cid, coordinates: coords });
      setEditingExisting(false);
      const r = await getGeofence({ cattle_id: cid });
      const raw = r?.data?.polygon_json;
      if (raw) {
        const j = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (Array.isArray(j) && j.length >= 3) {
          const coords2 = j
            .map((p) => ({
              latitude: Number(p.latitude != null ? p.latitude : p[0] != null ? p[0] : p.lat),
              longitude: Number(p.longitude != null ? p.longitude : p[1] != null ? p[1] : p.lng),
            }))
            .filter((c) => !Number.isNaN(c.latitude) && !Number.isNaN(c.longitude));
          setExistingFence(coords2);
          setEditFence(coords2);
        }
      }
    } catch (err) {
      setFenceError(String(err?.message || err || 'Could not save geofence.'));
    } finally {
      setSavingFence(false);
    }
  };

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
        title="Live Map"
        subtitle="Track cattle positions and status in real time."
      />

      <View style={[styles.farmBar, { zIndex: 10 }]}>
        <Pressable
          style={[styles.farmPicker, shadows.level1]}
          onPress={() => setFarmPickerOpen(true)}
        >
          <Ionicons name="home-outline" size={18} color={colors.primary} />
          <Text style={[typography.bodyMd, styles.farmPickerText]} numberOfLines={1}>
            {selectedFarmOwnerId
              ? farmLabelForOwner(farms, selectedFarmOwnerId)
              : 'All farms'}
          </Text>
          <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
        </Pressable>
        <View style={{ height: spacing.sm, zIndex: -1 }} />
        <View style={{ position: 'relative', zIndex: 10 }}>
          <InputField
            value={farmQuickSearch}
            onChangeText={setFarmQuickSearch}
            placeholder="Search farms, farmers, cattle…"
            leftIconName="search"
          />
          {searchSuggestions.length > 0 ? (
            <View style={styles.autocompleteDropdown}>
              {searchSuggestions.map((sug, i) => (
                <Pressable
                  key={`sug-${i}`}
                  style={styles.autocompleteItem}
                  onPress={() => handleSelectSuggestion(sug)}
                >
                  <Ionicons name={sug.type === 'farm' ? 'home' : 'paw'} size={16} color={colors.textSecondary} style={{ marginRight: 8 }} />
                  <Text style={[typography.bodyMd, { color: colors.textPrimary }]} numberOfLines={1}>{sug.label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.mapArea}>
        <MapView
          ref={mapRef}
          provider={PROVIDER_DEFAULT}
          style={StyleSheet.absoluteFill}
          initialRegion={ADMIN_OVERVIEW_REGION}
          mapType={mapType}
          showsUserLocation
          showsMyLocationButton={false}
          showsCompass={false}
          toolbarEnabled={false}
          onPress={handleMapPress}
        >
          {visibleFarms.map((f) => {
              const parsePoly = (rawStr) => {
                let coords = [];
                if (rawStr) {
                  let j = null;
                  try { j = typeof rawStr === 'string' ? JSON.parse(rawStr) : rawStr; } catch {}
                  if (Array.isArray(j) && j.length >= 3) {
                    coords = j
                      .map((p) => ({
                        latitude: Number(p.latitude != null ? p.latitude : p[0] != null ? p[0] : p.lat),
                        longitude: Number(p.longitude != null ? p.longitude : p[1] != null ? p[1] : p.lng),
                      }))
                      .filter((c) => !Number.isNaN(c.latitude) && !Number.isNaN(c.longitude));
                  }
                }
                return coords;
              };

              const coords = parsePoly(f?.polygon_json);
              const warningCoords = parsePoly(f?.warning_polygon_json);

              // Compute label center with multiple fallbacks:
              // 1. Polygon centroid
              // 2. center_lat/center_lng from geofence record
              // 3. Centroid of farmer's cattle positions
              let center = coords.length >= 3 ? centroid(coords) : null;

              if (!center && f.center_lat && f.center_lng) {
                const lat = Number(f.center_lat);
                const lng = Number(f.center_lng);
                if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat !== 0 && lng !== 0) {
                  center = { latitude: lat, longitude: lng };
                }
              }

              if (!center) {
                const farmerCattle = all.filter(
                  (c) => Number(c.ownerId) === Number(f.owner_id) && c.coordinate
                );
                if (farmerCattle.length > 0) {
                  center = centroid(farmerCattle.map((c) => c.coordinate));
                }
              }

              const farmName = String(f?.farm_name || f?.farmer_name || 'Farm');

              return (
                <React.Fragment key={`farm-${f.owner_id}`}>
                  {coords.length >= 3 ? (
                    <Polygon
                      coordinates={coords}
                      strokeColor="rgba(46, 125, 50, 0.85)"
                      fillColor="rgba(46, 125, 50, 0.08)"
                      strokeWidth={2}
                    />
                  ) : null}
                  {warningCoords.length >= 3 ? (
                    <Polygon
                      coordinates={warningCoords}
                      strokeColor={colors.warning}
                      fillColor="rgba(251, 140, 0, 0.1)"
                      strokeWidth={2}
                      lineDashPattern={[5, 5]}
                    />
                  ) : null}
                  {center ? (
                    <Marker coordinate={center} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
                      <View style={styles.farmLabelPill}>
                        <Text style={styles.farmLabelText} numberOfLines={1}>
                          {farmName}
                        </Text>
                        <Text style={styles.farmLabelSub} numberOfLines={1}>
                          {String(f?.farmer_name ?? '')}
                        </Text>
                      </View>
                    </Marker>
                  ) : null}
                </React.Fragment>
              );
            })}

          {filtered
            .filter((c) => !!c.coordinate && !!c.deviceId)
            .map((cattle) => (
            <Marker
              key={cattle.id}
              coordinate={cattle.coordinate}
              onPress={() => focusCattle(cattle)}
              tracksViewChanges={true}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <CattleMarker status={cattle.status} selected={selectedId === cattle.id} />
            </Marker>
          ))}

          {existingFence.length >= 3 && !editingExisting ? (
            <Polygon
              coordinates={existingFence}
              strokeColor={colors.primary}
              fillColor="rgba(46, 125, 50, 0.12)"
              strokeWidth={2}
            />
          ) : null}

          {editingExisting && editFence.length >= 3 ? (
            <>
              <Polygon
                coordinates={editFence}
                strokeColor={colors.primary}
                fillColor="rgba(46, 125, 50, 0.10)"
                strokeWidth={2}
              />
              {editFence.map((p, idx) => (
                <Marker
                  key={`edit-v-${idx}`}
                  coordinate={p}
                  draggable
                  onDragEnd={(e) => movePoint(idx, e.nativeEvent.coordinate, 'existing')}
                  onPress={() => maybeDeletePoint(idx, 'existing')}
                >
                  <View style={styles.vertex}>
                    <Ionicons name="ellipse" size={12} color={colors.white} />
                  </View>
                </Marker>
              ))}
            </>
          ) : null}

          {ring.length >= 3 ? (
            <Polygon
              coordinates={ring}
              strokeColor={colors.warning}
              fillColor="rgba(251, 140, 0, 0.18)"
              strokeWidth={2}
            />
          ) : null}

          {drawMode
            ? ring.map((p, idx) => (
                <Marker
                  key={`ring-v-${idx}`}
                  coordinate={p}
                  draggable
                  onDragEnd={(e) => movePoint(idx, e.nativeEvent.coordinate, 'ring')}
                  onPress={() => maybeDeletePoint(idx, 'ring')}
                >
                  <View style={[styles.vertex, styles.vertexWarn]}>
                    <Ionicons name="ellipse" size={12} color={colors.white} />
                  </View>
                </Marker>
              ))
            : null}
        </MapView>

        {(drawMode || editingExisting) ? (
          <View style={[styles.fenceBar, shadows.level1]}>
             <Text style={[typography.labelSm, { color: colors.textSecondary, marginBottom: 6 }]}>
              {drawMode ? 'Drawing boundary' : 'Editing boundary'}
            </Text>
            {fenceError ? (
              <Text style={[typography.bodyMd, { color: colors.danger, marginBottom: 6 }]}>
                {fenceError}
              </Text>
            ) : null}
            <View style={styles.fenceRow}>
              {drawMode ? (
                <>
                  <CustomButton label="Save" fullWidth={false} loading={savingFence} onPress={savePolygon} style={styles.fenceBtn} />
                  <CustomButton label="Undo" variant="secondary" fullWidth={false} onPress={undoLastPoint} style={styles.fenceBtn} />
                  <CustomButton label="Clear" variant="secondary" fullWidth={false} onPress={clearDrawing} style={styles.fenceBtn} />
                  <CustomButton label="Cancel" variant="secondary" fullWidth={false} onPress={() => { setDrawMode(false); setRing([]); setFenceError(''); }} style={styles.fenceBtn} />
                </>
              ) : null}
              {editingExisting ? (
                <>
                  <CustomButton label="Save" fullWidth={false} loading={savingFence} onPress={saveEditedFence} style={styles.fenceBtn} />
                  <CustomButton label="Cancel" variant="secondary" fullWidth={false} onPress={() => { setEditingExisting(false); setEditFence(existingFence); setFenceError(''); }} style={styles.fenceBtn} />
                </>
              ) : null}
            </View>
          </View>
        ) : null}

        {!drawMode && !editingExisting ? (
          <Pressable 
            style={[styles.fab, shadows.level1]} 
            onPress={refresh}
          >
            <Ionicons name="refresh" size={24} color={colors.white} />
          </Pressable>
        ) : null}

        {/* --- Filter chips (top) -------------------------------------- */}
        <View style={styles.chipRow}>
          {ADMIN_MAP_FILTERS.map((f) => (
            <MapFilterChip
              key={f.id}
              filter={f}
              selected={filter === f.id}
              onPress={() => setFilter(f.id)}
            />
          ))}
          <Pressable
            onPress={toggleLayers}
            style={[styles.layerBtn, shadows.level1]}
          >
            <Ionicons name="layers" size={18} color={colors.textPrimary} />
          </Pressable>
        </View>

        {/* --- Right-side controls ------------------------------------- */}
        <View style={styles.controls}>
          <ControlBtn icon="add" onPress={() => handleZoom(1)} />
          <ControlBtn icon="remove" onPress={() => handleZoom(-1)} />
          <ControlBtn icon="locate" onPress={handleRecenter} />
        </View>
      </View>

      {selected && detailOpen && !drawMode && !editingExisting ? (
        <View style={styles.detailCard}>
          <View style={[styles.detailInner, { backgroundColor: colors.white, borderRadius: radii.lg, ...shadows.level2 }]}>
            <View style={styles.detailHead}>
              <View style={styles.detailHeadLeft}>
                <Text style={[typography.headlineSm, styles.detailTitle]}>
                  {selected.name || selected.tagId}
                </Text>
                {selected.alertLabel ? (
                  <View style={[styles.alertPill, { backgroundColor: alertBg(selected.status) }]}>
                    <Text style={[styles.alertPillText, { color: strip(selected.status) }]}>
                      {selected.alertLabel}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Pressable hitSlop={10} onPress={() => setDetailOpen(false)}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <Text style={[typography.bodySm, styles.syncText]}>
              Last sync: {selected.updatedLabel}
            </Text>
            <View style={styles.metricsRow}>
              <MetricTile icon="speedometer-outline" label="Speed" value={selected.speed} />
              <View style={styles.metricGap} />
              <MetricTile icon="battery-half-outline" label="Battery" value={`${selected?.battery_level ?? 0}%`} />
            </View>
            <View style={{ marginTop: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                <Ionicons name="person-circle-outline" size={16} color={colors.textSecondary} />
                <Text style={[typography.bodyMd, { color: colors.textSecondary, marginLeft: spacing.sm }]}>
                  {selected.ownerName} • {selected.farmName}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                <Ionicons name="call-outline" size={16} color={colors.textSecondary} />
                <Text style={[typography.bodyMd, { color: colors.textSecondary, marginLeft: spacing.sm }]}>
                  {selected.ownerPhone}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="mail-outline" size={16} color={colors.textSecondary} />
                <Text style={[typography.bodyMd, { color: colors.textSecondary, marginLeft: spacing.sm }]}>
                  {selected.ownerEmail}
                </Text>
              </View>
            </View>
          </View>
        </View>
      ) : null}

      <FarmPickerModal
        open={farmPickerOpen}
        onClose={() => setFarmPickerOpen(false)}
        farms={farms}
        query={farmQuery}
        onChangeQuery={setFarmQuery}
        onSelectOwnerId={(id) => {
          setSelectedFarmOwnerId(id);
          setFarmPickerOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

const ADMIN_MAP_FILTERS = [
  { id: 'all', label: 'All Cattle' },
  { id: 'alerts', label: 'Alerts', dotColor: 'danger' },
];

function mapCattleRowsToUi(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const lat = r?.latitude != null ? Number(r.latitude) : NaN;
    const lng = r?.longitude != null ? Number(r.longitude) : NaN;
    const hasCoord = !Number.isNaN(lat) && !Number.isNaN(lng);
    const rawStatus = String(r?.computed_status ?? r?.status ?? 'safe').toLowerCase();
    const status =
      rawStatus === 'critical'
        ? 'critical'
        : rawStatus === 'stray'
        ? 'stray'
        : rawStatus === 'warning'
        ? 'warning'
        : 'safe';
    const speedMps = Number(r?.speed_mps ?? 0);
    return {
      id: String(r?.cattle_id ?? r?.id ?? Math.random()),
      cattleId: Number(r?.cattle_id ?? 0),
      ownerId: Number(r?.owner_id ?? r?.ownerId ?? 0),
      tagId: String(r?.cattle_id ?? ''),
      name: r?.name ?? null,
      status,
      deviceId: r?.device_id,
      updatedLabel: r?.recorded_at ?? 'recently',
      speed: `${Math.round(speedMps * 3.6)} km/h`,
      coordinate: hasCoord ? { latitude: lat, longitude: lng } : null,
      ownerName: r?.owner_name || 'Unknown',
      farmName: r?.farm_name || 'Unknown',
      ownerPhone: r?.phone_number || 'N/A',
      ownerEmail: r?.email || 'N/A',
      alertLabel:
        status === 'stray' ? 'Stray Alert' : status === 'critical' ? 'Critical' : status === 'warning' ? 'Warning' : null,
    };
  });
}

function CattleMarker({ status, selected }) {
  const tone = MARKER_TONE[status] ?? MARKER_TONE.safe;
  return (
    <View style={styles.markerWrap}>
      <View
        style={[
          styles.dotMarker,
          { backgroundColor: tone.ring },
          selected && styles.dotMarkerSelected,
        ]}
      />
    </View>
  );
}

function farmLabelForOwner(farms, ownerId) {
  const f = (Array.isArray(farms) ? farms : []).find((x) => Number(x.owner_id) === Number(ownerId));
  if (!f) return 'Selected farm';
  const name = f.farm_name ? String(f.farm_name) : 'Farm';
  const farmer = f.farmer_name ? String(f.farmer_name) : `Farmer #${f.owner_id}`;
  return `${name} · ${farmer}`;
}

function FarmPickerModal({ open, onClose, farms, query, onChangeQuery, onSelectOwnerId }) {
  const list = useMemo(() => {
    const q = String(query ?? '').trim().toLowerCase();
    const base = Array.isArray(farms) ? farms : [];
    if (!q) return base;
    return base.filter((f) => {
      const a = String(f?.farm_name ?? '').toLowerCase();
      const b = String(f?.farmer_name ?? '').toLowerCase();
      const c = String(f?.email ?? '').toLowerCase();
      return a.includes(q) || b.includes(q) || c.includes(q);
    });
  }, [farms, query]);

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose} />
      <View style={styles.modalSheet}>
        <View style={styles.modalHeader}>
          <Text style={[typography.headlineSm, { color: colors.textPrimary }]}>
            Select farm
          </Text>
          <Pressable hitSlop={10} onPress={onClose}>
            <Ionicons name="close" size={22} color={colors.textSecondary} />
          </Pressable>
        </View>

        <InputField
          label="Search"
          value={query}
          onChangeText={onChangeQuery}
          placeholder="Farm, farmer, or email…"
          leftIconName="search"
          style={{ marginTop: spacing.sm }}
        />

        <Pressable
          style={[styles.pickerRow, { marginTop: spacing.sm }]}
          onPress={() => onSelectOwnerId(null)}
        >
          <View style={styles.pickerAvatar}>
            <Ionicons name="globe-outline" size={16} color={colors.textSecondary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[typography.bodyLg, { color: colors.textPrimary }]}>All farms</Text>
            <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
              Show all geofences and cattle
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        <FlatList
          data={list}
          keyExtractor={(f) => String(f?.owner_id ?? Math.random())}
          contentContainerStyle={{ paddingTop: spacing.sm, paddingBottom: spacing.lg }}
          renderItem={({ item }) => (
            <Pressable
              style={styles.pickerRow}
              onPress={() => onSelectOwnerId(Number(item?.owner_id ?? 0))}
            >
              <View style={styles.pickerAvatar}>
                <Ionicons name="home" size={16} color={colors.textSecondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[typography.bodyLg, { color: colors.textPrimary }]}>
                  {item?.farm_name ? String(item.farm_name) : 'Farm'}
                </Text>
                <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
                  {item?.farmer_name ? String(item.farmer_name) : `Farmer #${item?.owner_id ?? ''}`}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={[typography.bodyMd, { color: colors.textSecondary, paddingVertical: spacing.lg, textAlign: 'center' }]}>
              No farms found.
            </Text>
          }
          showsVerticalScrollIndicator={false}
        />
      </View>
    </Modal>
  );
}

function MapFilterChip({ filter, selected, onPress }) {
  const hasDot = !!filter.dotColor;
  const dotColor =
    filter.dotColor === 'danger' ? colors.danger : colors.primary;

  if (hasDot) {
    return (
      <Pressable onPress={onPress} style={[styles.chipWrap, shadows.level1]}>
        <View style={[styles.mapChip, selected && styles.mapChipSelected]}>
          <View style={[styles.chipDot, { backgroundColor: dotColor }]} />
          <Text
            style={[
              typography.bodyMd,
              styles.chipText,
              selected && styles.chipTextSelected,
            ]}
            numberOfLines={1}
          >
            {filter.label}
          </Text>
        </View>
      </Pressable>
    );
  }

  return (
    <View style={[styles.chipWrap, shadows.level1]}>
      <Chip
        label={filter.label}
        selected={selected}
        onPress={onPress}
        style={[
          styles.mapChipPlain,
          selected && styles.mapChipPlainSelected,
        ]}
        textStyle={selected ? styles.chipTextSelectedDark : null}
      />
    </View>
  );
}

function ControlBtn({ icon, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.control,
        shadows.level1,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} size={20} color={colors.textPrimary} />
    </Pressable>
  );
}

function MetricTile({ icon, label, value, valueColor }) {
  return (
    <View style={styles.metric}>
      <View style={styles.metricLabelRow}>
        <Ionicons
          name={icon}
          size={14}
          color={colors.textSecondary}
          style={styles.metricIcon}
        />
        <Text style={[typography.bodyMd, styles.metricLabel]}>{label}</Text>
      </View>
      <Text
        style={[
          typography.headlineSm,
          styles.metricValue,
          valueColor && { color: valueColor },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function strip(status) {
  if (status === 'critical') return colors.danger;
  if (status === 'stray') return colors.danger;
  return colors.primary;
}

function alertBg(status) {
  if (status === 'critical') return colors.errorContainer;
  if (status === 'stray') return colors.errorContainer;
  return colors.secondaryLight;
}

const MARKER_TONE = {
  safe: { ring: colors.primary, icon: 'paw' },
  warning: { ring: colors.warning, icon: 'warning' },
  stray: { ring: colors.danger, icon: 'alert' },
  critical: { ring: colors.danger, icon: 'alert' },
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  farmBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  farmPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 2,
  },
  farmPickerText: {
    flex: 1,
    marginLeft: spacing.sm,
    marginRight: spacing.sm,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  farmLabelPill: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    ...shadows.level1,
  },
  farmLabelText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  farmLabelSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  modalSheet: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    top: 120,
    bottom: 120,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: 12,
  },
  pickerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  mapArea: {
    flex: 1,
    overflow: 'hidden',
  },

  // Chip row
  chipRow: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
  },
  chipWrap: {
    marginRight: spacing.sm,
    borderRadius: 999,
  },
  mapChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 2,
    minHeight: 34,
  },
  mapChipSelected: {
    backgroundColor: colors.primary,
  },
  chipDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.sm,
  },
  chipText: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: colors.white,
  },
  chipTextSelectedDark: {
    color: colors.white,
  },
  mapChipPlain: {
    backgroundColor: colors.white,
    borderColor: colors.white,
  },
  mapChipPlainSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  layerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 'auto',
  },

  // Right-side controls
  controls: {
    position: 'absolute',
    top: 72,
    right: spacing.md,
    alignItems: 'center',
  },
  control: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  pressed: {
    opacity: 0.8,
  },

  markerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotMarker: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: '#fff',
    ...shadows.level2,
  },
  dotMarkerSelected: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 4,
    ...shadows.level3,
  },
  fab: {
    position: 'absolute',
    bottom: 32,
    right: spacing.md,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  autocompleteDropdown: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    backgroundColor: colors.white,
    borderRadius: radii.md,
    maxHeight: 200,
    zIndex: 20,
    ...shadows.level1,
  },
  autocompleteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },

  // Detail card
  detailCard: {
    margin: spacing.lg,
    marginTop: -spacing.lg,
  },
  detailInner: {
    paddingVertical: spacing.md,
    paddingLeft: spacing.md + 6,
    paddingRight: spacing.md,
  },
  detailHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailHeadLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  detailTitle: {
    color: colors.textPrimary,
    marginRight: spacing.sm,
  },
  alertPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  alertPillText: {
    textTransform: 'none',
    fontSize: 11,
  },
  syncText: {
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  metricsRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  metric: {
    flex: 1,
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radii.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  metricGap: {
    width: spacing.md,
  },
  metricLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  metricIcon: {
    marginRight: 4,
  },
  metricLabel: {
    color: colors.textSecondary,
  },
  metricValue: {
    color: colors.textPrimary,
  },
  actions: {
    flexDirection: 'row',
  },
  actionBtn: {
    flex: 1,
  },
  actionGap: {
    width: spacing.md,
  },

  // Geofence (polygon) editor bar
  fenceBar: {
    position: 'absolute',
    top: 86,
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 3,
    backgroundColor: colors.white,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  fenceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  fenceBtn: {
    marginRight: spacing.sm,
    marginTop: spacing.xs,
  },
  vertex: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.level1,
  },
  vertexWarn: {
    backgroundColor: colors.warning,
  },
});
