import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MapView, {
  AnimatedRegion,
  Marker,
  Circle,
  Polygon,
  PROVIDER_DEFAULT,
} from 'react-native-maps';
import { useFocusEffect } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';

import { CustomButton, Header } from '../components';
import { getAlerts, getCattle, getFarmGeofence, setFarmGeofencePolygon } from '../services/api';
import { RANCH_CENTER } from '../data/constants';
import { colors, radii, shadows, spacing, typography } from '../theme';

/**
 * MapScreen
 *
 * Full-bleed `react-native-maps` view with the GrazeGuard overlay hierarchy from the
 * design: herd selector on top, zoom / layer / locate controls on the right,
 * and a floating "Refresh Positions" CTA at the bottom.
 *
 * Marker styling matches the mockup:
 *   - Safe cattle  : white circle, 3px primary-green border, paw icon.
 *   - Stray cattle : white circle, 3px danger-red border, warning icon,
 *                    with a red "Stray Alert" label pill underneath.
 *
 * On Android we force Google Maps (PROVIDER_GOOGLE) for a green-tinted terrain
 * look similar to the mock; on iOS we use Apple Maps (default provider) which
 * needs no API key.
 */

const CowMarker = memo(({ animal, coordinateRegion, styles }) => {
  const isStray = animal.status === 'stray' || animal.status === 'critical';
  return (
    <Marker.Animated
      coordinate={coordinateRegion}
      anchor={{ x: 0.5, y: 0.5 }}
      title={animal.name}
      description={`ID: ${animal.tagId} • ${animal.location}`}
      tracksViewChanges={false}
    >
      <View style={styles.cowMarker}>
        <View style={[styles.dotMarker, isStray && styles.dotMarkerStray]} />
      </View>
    </Marker.Animated>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.animal.id === nextProps.animal.id &&
    prevProps.animal.status === nextProps.animal.status &&
    prevProps.animal.name === nextProps.animal.name &&
    prevProps.coordinateRegion === nextProps.coordinateRegion
  );
});

export default function MapScreen() {
  const mapRef = useRef(null);
  const [cattle, setCattle] = useState([]);
  const animRegionsRef = useRef(new Map()); // id -> AnimatedRegion
  const [mapType, setMapType] = useState('standard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [shapeType, setShapeType] = useState('polygon'); // 'polygon' | 'rectangle' | 'circle'
  const [selected, setSelected] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Saved geofence points
  const [savedPolygon, setSavedPolygon] = useState([]);
  const [savedWarningPolygon, setSavedWarningPolygon] = useState([]);
  const [savedGeofence, setSavedGeofence] = useState(null);

  // Draft geofence in structured format.
  const [draft, setDraft] = useState(null);
  const [drawStep, setDrawStep] = useState(0); // used for 2-tap circle/rectangle creation
  const [savingFence, setSavingFence] = useState(false);
  const [fenceError, setFenceError] = useState('');
  const [activeHandleId, setActiveHandleId] = useState(null);
  const [draggedGhost, setDraggedGhost] = useState(null);
  const fetchInFlightRef = useRef(false);
  const lastSentAlertIdsRef = useRef(new Set());

  const activeHerd = useMemo(
    () => ({
      label: 'All cattle',
      count: cattle.length,
    }),
    [cattle],
  );

  useEffect(() => {
    fetchMapData();
  }, []);

  // Auto refresh positions while screen is focused (simulated "real-time").
  useFocusEffect(
    useCallback(() => {
      fetchMapData();
      
      let id;
      const startPolling = () => {
        clearInterval(id);
        id = setInterval(() => {
          fetchMapData();
        }, 10000);
      };

      startPolling();

      const subscription = AppState.addEventListener('change', (nextAppState) => {
        if (nextAppState === 'active') {
          fetchMapData();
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

  // Note: geofence is farm-level, so no per-cattle selection is needed.

  // Farm-level polygon: one boundary for all cows owned by the farmer.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await getFarmGeofence();
        const g = r?.data;
        if (!cancelled) setSavedGeofence(g);
        
        const parsePoly = (raw) => {
          if (!raw) return [];
          try {
            const j = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (!Array.isArray(j) || j.length < 3) return [];
            return j.map((p) => ({
              latitude: Number(p.latitude != null ? p.latitude : p[0] != null ? p[0] : p.lat),
              longitude: Number(p.longitude != null ? p.longitude : p[1] != null ? p[1] : p.lng),
            })).filter((c) => !Number.isNaN(c.latitude) && !Number.isNaN(c.longitude));
          } catch {
            return [];
          }
        };

        if (!cancelled) {
          setSavedPolygon(parsePoly(g?.polygon_json));
          setSavedWarningPolygon(parsePoly(g?.warning_polygon_json));
          setDraft(null);
        }
      } catch {
        if (!cancelled) {
          setSavedPolygon([]);
          setSavedWarningPolygon([]);
          setSavedGeofence(null);
          setDraft(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchMapData = async () => {
    if (fetchInFlightRef.current) return;
    fetchInFlightRef.current = true;
    setLoading(true);
    setError('');
    try {
      const [cattleResponse, alertsResponse] = await Promise.all([
        getCattle(),
        getAlerts(),
      ]);
      const alertRows = alertsResponse?.data ?? [];
      const rows = cattleResponse?.data ?? [];

      // "Instant" alerts: when a new 'sent' alert appears, show a local notification
      // immediately (useful even when push delivery is delayed).
      try {
        const sent = alertRows
          .filter((a) => String(a.status).toLowerCase() === 'sent')
          .map((a) => Number(a.alert_id ?? a.id))
          .filter(Boolean);
        const prev = lastSentAlertIdsRef.current;
        const newlyCreated = sent.filter((id) => !prev.has(id));
        if (newlyCreated.length > 0) {
          // keep set small
          lastSentAlertIdsRef.current = new Set(sent.slice(-50));
          const byId = new Map(
            (Array.isArray(alertRows) ? alertRows : []).map((r) => [
              Number(r.alert_id ?? r.id),
              r,
            ])
          );
          const first = byId.get(newlyCreated[0]);
          const farmerName = first?.farmer_name ? String(first.farmer_name) : 'Farmer';
          const cattleName = first?.cattle_name ? String(first.cattle_name) : 'Cattle';
          const distanceM =
            first?.distance_from_geofence_m != null
              ? Number(first.distance_from_geofence_m)
              : null;
          const distanceText =
            distanceM != null && Number.isFinite(distanceM)
              ? `${Math.round(distanceM)}m`
              : '—';
          const direction = first?.direction ? String(first.direction) : '—';
          const coords =
            first?.latitude != null && first?.longitude != null
              ? `${Number(first.latitude).toFixed(5)}, ${Number(first.longitude).toFixed(5)}`
              : '—';
          const straySince = first?.stray_since
            ? new Date(first.stray_since).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : first?.created_at
            ? new Date(first.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : '';

          await Notifications.scheduleNotificationAsync({
            content: {
              title: `⚠️ Stray Cattle Detected`,
              body:
                `Farmer: ${farmerName}\n` +
                `Cattle: ${cattleName}\n` +
                `Distance: ${distanceText} outside boundary\n` +
                `Direction: ${direction}\n` +
                `Time: ${straySince}`,
              sound: true,
              data: { screen: 'Alerts', alertId: newlyCreated[0] },
            },
            trigger: null,
          });
        } else {
          lastSentAlertIdsRef.current = new Set(sent.slice(-50));
        }
      } catch {
        // ignore notification failures
      }

      const mapped = mapCattleForMap(rows, alertRows);
      // Smooth marker motion: animate from previous -> next coords.
      for (const a of mapped) {
        const key = String(a.id);
        const coord = a.coordinate;
        if (!coord) continue;
        const existing = animRegionsRef.current.get(key);
        if (!existing) {
          animRegionsRef.current.set(
            key,
            new AnimatedRegion({
              latitude: coord.latitude,
              longitude: coord.longitude,
              latitudeDelta: 0,
              longitudeDelta: 0,
            }),
          );
        } else {
          existing.timing({
            latitude: coord.latitude,
            longitude: coord.longitude,
            duration: 2000,
            useNativeDriver: false,
          }).start();
        }
      }
      setCattle(mapped);
    } catch (err) {
      setError(err.message || 'Failed to load map cattle.');
      setCattle([]);
    } finally {
      setLoading(false);
      fetchInFlightRef.current = false;
    }
  };

  const openPastureBoundary = () => {
    if (editMode) {
      cancelEdit();
    } else {
      startEdit();
    }
  };

  // Removed the auto-zoom effect that was resetting the camera every time data polled.

  const handleRecenter = () => {
    mapRef.current?.animateToRegion(RANCH_CENTER, 600);
  };

  const handleZoom = (factor) => {
    mapRef.current?.getCamera().then((cam) => {
      mapRef.current?.animateCamera(
        { ...cam, zoom: (cam.zoom ?? 14) + factor },
        { duration: 250 },
      );
    });
  };

  const toggleMapType = () => {
    setMapType((prev) => (prev === 'standard' ? 'hybrid' : 'standard'));
  };

  function isDraftReady(d) {
    if (!d) return false;
    if (d.type === 'polygon') return Array.isArray(d.points) && d.points.length >= 3;
    if (d.type === 'rectangle') return !!d.corners?.nw && !!d.corners?.ne && !!d.corners?.se && !!d.corners?.sw;
    if (d.type === 'circle') return !!d.center && Number(d.radiusMeters) > 1;
    return false;
  }

  function midpoint(p1, p2) {
    if (!p1 || !p2) return null;
    return {
      latitude: (p1.latitude + p2.latitude) / 2,
      longitude: (p1.longitude + p2.longitude) / 2,
    };
  }

  function draftToPolygonPoints(d) {
    if (!d) return [];
    if (d.type === 'polygon') return d.points ?? [];
    if (d.type === 'rectangle') {
      const c = d.corners;
      if (!c?.nw || !c?.ne || !c?.se || !c?.sw) return [];
      return [c.nw, c.ne, c.se, c.sw];
    }
    if (d.type === 'circle') {
      const c = d.center;
      const r = Number(d.radiusMeters);
      if (!c || !Number.isFinite(r) || r <= 0) return [];
      return circleToPolygon(c, r, 32);
    }
    return [];
  }

  const activePolygon = useMemo(() => {
    if (editMode && draft) {
      const pts = draftToPolygonPoints(draft);
      if (draft.type === 'polygon' && draggedGhost) {
        const withGhost = [...pts];
        withGhost.splice(draggedGhost.index + 1, 0, draggedGhost.coordinate);
        return withGhost;
      }
      return pts;
    }
    return savedPolygon;
  }, [draft, editMode, savedPolygon, draggedGhost]);

  const focusCattle = (cattleItem) => {
    setSelected(cattleItem);
    setDetailOpen(true);
    mapRef.current?.animateToRegion(
      {
        ...cattleItem.coordinate,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      },
      400,
    );
  };

  const handleMapPress = (e) => {
    if (!editMode) {
      setDetailOpen(false);
      return;
    }
    const c = e.nativeEvent.coordinate;
    setFenceError('');

    if (shapeType === 'polygon') {
      setDraft((prev) => {
        const base =
          prev && prev.type === 'polygon'
            ? prev
            : { type: 'polygon', points: [] };
        return { ...base, points: [...(base.points ?? []), c] };
      });
      return;
    }

    if (shapeType === 'rectangle') {
      if (drawStep === 0) {
        setDraft({ type: 'rectangle', _startCorner: c, corners: null });
        setDrawStep(1);
        return;
      }
      // second tap sets opposite corner
      setDraft((prev) => {
        const a = prev?.type === 'rectangle' && prev._startCorner ? prev._startCorner : c;
        const ne = {
          latitude: Math.max(a.latitude, c.latitude),
          longitude: Math.max(a.longitude, c.longitude),
        };
        const sw = {
          latitude: Math.min(a.latitude, c.latitude),
          longitude: Math.min(a.longitude, c.longitude),
        };
        const nw = { latitude: ne.latitude, longitude: sw.longitude };
        const se = { latitude: sw.latitude, longitude: ne.longitude };
        return { type: 'rectangle', corners: { nw, ne, se, sw } };
      });
      setDrawStep(0);
      return;
    }

    if (shapeType === 'circle') {
      if (drawStep === 0) {
        setDraft({ type: 'circle', center: c, radiusMeters: 80 });
        setDrawStep(1);
        return;
      }
      setDraft((prev) => {
        const center = prev?.type === 'circle' ? prev.center : c;
        const r = center ? haversineKm(center.latitude, center.longitude, c.latitude, c.longitude) * 1000 : 80;
        return { type: 'circle', center, radiusMeters: Math.max(10, Math.round(r)) };
      });
      setDrawStep(0);
    }
  };

  const handleMapLongPress = (e) => {
    if (!editMode) return;
    const c = e.nativeEvent.coordinate;
    // "Long press to remove" a nearby vertex/corner handle (real-world UX).
    // For circle: do nothing (use dragging handles).
    setDraft((prev) => {
      if (!prev) return prev;
      const thresholdM = 25;
      if (prev.type === 'polygon') {
        const pts = prev.points ?? [];
        if (pts.length <= 3) return prev;
        const idx = nearestPointIndex(pts, c, thresholdM);
        if (idx < 0) return prev;
        return { ...prev, points: pts.filter((_, i) => i !== idx) };
      }
      if (prev.type === 'rectangle') {
        const rectPts = draftToPolygonPoints(prev);
        if (rectPts.length !== 4) return prev;
        const idx = nearestPointIndex(rectPts, c, thresholdM);
        if (idx < 0) return prev;
        // Removing a rectangle corner doesn't make sense; instead reset to allow redraw.
        setFenceError('Rectangle corners cannot be removed. Use Reset to redraw.');
        return prev;
      }
      return prev;
    });
  };

  const movePolygonPoint = (index, next) => {
    setDraft((prev) => {
      if (!prev || prev.type !== 'polygon') return prev;
      const pts = prev.points ?? [];
      if (!pts[index]) return prev;
      const copy = pts.slice();
      copy[index] = { latitude: next.latitude, longitude: next.longitude };
      if (__DEV__) {
        // eslint-disable-next-line no-console
        console.log('[geofence] polygon move', index, copy[index]);
      }
      return { ...prev, points: copy };
    });
  };

  const moveRectangleCorner = (cornerKey, next) => {
    setDraft((prev) => {
      if (!prev || prev.type !== 'rectangle') return prev;
      const corners = prev.corners;
      if (!corners?.nw || !corners?.ne || !corners?.se || !corners?.sw) return prev;

      // Keep the opposite corner fixed; update the two adjacent corners to keep an axis-aligned rectangle.
      const fixed =
        cornerKey === 'nw' ? corners.se :
        cornerKey === 'ne' ? corners.sw :
        cornerKey === 'se' ? corners.nw :
        corners.ne;

      const ne2 = {
        latitude: Math.max(fixed.latitude, next.latitude),
        longitude: Math.max(fixed.longitude, next.longitude),
      };
      const sw2 = {
        latitude: Math.min(fixed.latitude, next.latitude),
        longitude: Math.min(fixed.longitude, next.longitude),
      };
      const nw2 = { latitude: ne2.latitude, longitude: sw2.longitude };
      const se2 = { latitude: sw2.latitude, longitude: ne2.longitude };
      const corners2 = { nw: nw2, ne: ne2, se: se2, sw: sw2 };
      if (__DEV__) {
        // eslint-disable-next-line no-console
        console.log('[geofence] rectangle corner', cornerKey, next, corners2);
      }
      return { ...prev, corners: corners2 };
    });
  };

  const moveRectangleEdge = (edgeKey, next) => {
    setDraft((prev) => {
      if (!prev || prev.type !== 'rectangle') return prev;
      const corners = prev.corners;
      if (!corners?.nw || !corners?.ne || !corners?.se || !corners?.sw) return prev;

      let nw2 = { ...corners.nw };
      let ne2 = { ...corners.ne };
      let se2 = { ...corners.se };
      let sw2 = { ...corners.sw };

      if (edgeKey === 'n') {
        nw2.latitude = next.latitude;
        ne2.latitude = next.latitude;
      } else if (edgeKey === 's') {
        sw2.latitude = next.latitude;
        se2.latitude = next.latitude;
      } else if (edgeKey === 'e') {
        ne2.longitude = next.longitude;
        se2.longitude = next.longitude;
      } else if (edgeKey === 'w') {
        nw2.longitude = next.longitude;
        sw2.longitude = next.longitude;
      }

      const realNe = {
        latitude: Math.max(nw2.latitude, se2.latitude),
        longitude: Math.max(nw2.longitude, se2.longitude),
      };
      const realSw = {
        latitude: Math.min(nw2.latitude, se2.latitude),
        longitude: Math.min(nw2.longitude, se2.longitude),
      };
      const realNw = { latitude: realNe.latitude, longitude: realSw.longitude };
      const realSe = { latitude: realSw.latitude, longitude: realNe.longitude };

      return { ...prev, corners: { nw: realNw, ne: realNe, se: realSe, sw: realSw } };
    });
  };

  const moveCircleCenter = (next) => {
    setDraft((prev) => {
      if (!prev || prev.type !== 'circle') return prev;
      if (__DEV__) {
        // eslint-disable-next-line no-console
        console.log('[geofence] circle center', next);
      }
      return { ...prev, center: { latitude: next.latitude, longitude: next.longitude } };
    });
  };

  const moveCircleRadiusHandle = (next) => {
    setDraft((prev) => {
      if (!prev || prev.type !== 'circle' || !prev.center) return prev;
      const r = haversineKm(prev.center.latitude, prev.center.longitude, next.latitude, next.longitude) * 1000;
      if (__DEV__) {
        // eslint-disable-next-line no-console
        console.log('[geofence] circle radius handle', next, 'r=', Math.max(10, Math.round(r)));
      }
      return { ...prev, radiusMeters: Math.max(10, Math.round(r)) };
    });
  };

  const startEdit = () => {
    setFenceError('');
    setEditMode(true);
    setDrawStep(0);
    // Default draft from saved polygon/meta when entering edit mode.
    if (savedGeofence?.shape_meta && savedGeofence?.shape_type) {
      try {
        const meta = typeof savedGeofence.shape_meta === 'string' ? JSON.parse(savedGeofence.shape_meta) : savedGeofence.shape_meta;
        setDraft(meta);
        setShapeType(savedGeofence.shape_type);
        return;
      } catch (e) {
        // Fallback
      }
    }
    
    if (savedPolygon.length >= 3) {
      setDraft({ type: 'polygon', points: savedPolygon });
      setShapeType('polygon');
    } else {
      setDraft(null);
    }
  };

  const cancelEdit = () => {
    setEditMode(false);
    setDraft(null);
    setDrawStep(0);
    setFenceError('');
  };

  const resetDraft = () => {
    setDraft(null);
    setDrawStep(0);
    setFenceError('');
  };

  const saveGeofence = async () => {
    if (!isDraftReady(draft)) {
      setFenceError(
        shapeType === 'polygon'
          ? 'Add at least three points.'
          : shapeType === 'rectangle'
          ? 'Tap two corners to set bounds.'
          : 'Tap center then a radius point.'
      );
      return;
    }
    const coords = draftToPolygonPoints(draft);
    if (!Array.isArray(coords) || coords.length < 3) {
      setFenceError('Geofence shape is invalid.');
      return;
    }
    setFenceError('');
    setSavingFence(true);
    try {
      const metaStr = JSON.stringify(draft);
      await setFarmGeofencePolygon({ 
        coordinates: coords, 
        shape_type: shapeType, 
        shape_meta: metaStr 
      });
      const r = await getFarmGeofence();
      const g = r?.data;
      setSavedGeofence(g);
      
      const parsePoly = (raw) => {
        if (!raw) return [];
        try {
          const j = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (!Array.isArray(j) || j.length < 3) return [];
          return j.map((p) => ({
            latitude: Number(p.latitude != null ? p.latitude : p[0] != null ? p[0] : p.lat),
            longitude: Number(p.longitude != null ? p.longitude : p[1] != null ? p[1] : p.lng),
          })).filter((c) => !Number.isNaN(c.latitude) && !Number.isNaN(c.longitude));
        } catch {
          return [];
        }
      };

      if (g?.polygon_json) {
        setSavedPolygon(parsePoly(g.polygon_json));
      } else {
        setSavedPolygon(coords);
      }
      setSavedWarningPolygon(parsePoly(g?.warning_polygon_json));
      cancelEdit();
    } catch (err) {
      setFenceError(err.message || 'Could not save geofence.');
    } finally {
      setSavingFence(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="GrazeGuard"
        avatarUri={null}
      />

      {editMode && (
        <View style={styles.instructionBanner}>
          <Ionicons name="information-circle" size={20} color={colors.primary} />
          <Text style={[typography.bodyMd, styles.instructionText]}>
            Tap to add points. Drag handles to move. Long press a handle to delete.
          </Text>
        </View>
      )}

      <View style={styles.mapWrap}>
        {loading ? (
          <View style={styles.stateOverlay}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[typography.bodyMd, styles.stateText]}>
              Loading map data...
            </Text>
          </View>
        ) : null}
        {error ? (
          <View style={styles.errorOverlay}>
            <Text style={[typography.bodyMd, styles.errorText]}>{error}</Text>
            <CustomButton label="Retry" fullWidth={false} onPress={fetchMapData} />
          </View>
        ) : null}
        <MapView
          ref={mapRef}
          provider={PROVIDER_DEFAULT}
          style={StyleSheet.absoluteFill}
          initialRegion={RANCH_CENTER}
          mapType={mapType}
          showsUserLocation
          showsMyLocationButton={false}
          showsCompass={false}
          toolbarEnabled={false}
          onPress={handleMapPress}
          onLongPress={handleMapLongPress}
        >
          {cattle.map((animal) => (
            <Marker
              key={animal.id}
              coordinate={animal.coordinate}
              onPress={() => focusCattle(animal)}
              tracksViewChanges={true}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <CattleMapMarker status={animal.status} selected={selected === animal.id} />
            </Marker>
          ))}
          {activePolygon.length > 0 && !editMode ? (
            <Marker coordinate={activePolygon[0]} anchor={{x: 0.5, y: 1}} tracksViewChanges={false}>
              <View style={styles.farmNameLabel}>
                <Text style={styles.farmNameText} numberOfLines={1}>
                  {savedGeofence?.farm_name ?? savedGeofence?.name ?? 'My Farm'}
                </Text>
              </View>
            </Marker>
          ) : null}
          {activePolygon.length >= 3 ? (
            <>
              <Polygon
                coordinates={activePolygon}
                strokeColor={colors.primary}
                fillColor="rgba(46, 125, 50, 0.12)"
                strokeWidth={2}
              />
              {!editMode && savedWarningPolygon.length >= 3 ? (
                <Polygon
                  coordinates={savedWarningPolygon}
                  strokeColor={colors.warning}
                  fillColor="rgba(251, 140, 0, 0.1)"
                  strokeWidth={2}
                  lineDashPattern={[5, 5]}
                />
              ) : null}
            </>
          ) : null}

          {editMode && draft?.type === 'polygon'
            ? (() => {
                const pts = draft.points ?? [];
                // Render real handles
                const realHandles = pts.map((p, idx) => (
                  <Marker
                    key={`poly-v-${idx}`}
                    coordinate={p}
                    draggable
                    onDragStart={() => setActiveHandleId(`poly-v-${idx}`)}
                    onDrag={(e) => movePolygonPoint(idx, e.nativeEvent.coordinate)}
                    onDragEnd={(e) => { setActiveHandleId(null); movePolygonPoint(idx, e.nativeEvent.coordinate); }}
                    onLongPress={() => {
                      setDraft((prev) => {
                        if (!prev || prev.type !== 'polygon') return prev;
                        const pts = prev.points ?? [];
                        if (pts.length <= 3) {
                          setFenceError('A polygon needs at least 3 points.');
                          return prev;
                        }
                        const nextPts = pts.filter((_, i) => i !== idx);
                        return { ...prev, points: nextPts };
                      });
                    }}
                  >
                    <View style={[styles.handle, activeHandleId === `poly-v-${idx}` && styles.handleActive]} />
                  </Marker>
                ));

                // Render ghost handles
                const ghostHandles = pts.map((p, idx) => {
                  const nextIdx = (idx + 1) % pts.length;
                  if (pts.length < 2 && idx === 0) return null;
                  if (pts.length === 2 && idx === 1) return null;
                  
                  const p2 = pts[nextIdx];
                  const mid = midpoint(p, p2);
                  if (!mid) return null;
                  return (
                    <Marker
                      key={`poly-g-${idx}`}
                      coordinate={mid}
                      draggable
                      onDragStart={() => setActiveHandleId(`poly-g-${idx}`)}
                      onDrag={(e) => setDraggedGhost({ index: idx, coordinate: e.nativeEvent.coordinate })}
                      onDragEnd={(e) => {
                        setActiveHandleId(null);
                        const newCoord = e.nativeEvent.coordinate;
                        setDraggedGhost(null);
                        setDraft((prev) => {
                          if (!prev || prev.type !== 'polygon') return prev;
                          const newPts = [...(prev.points ?? [])];
                          newPts.splice(idx + 1, 0, newCoord);
                          return { ...prev, points: newPts };
                        });
                      }}
                    >
                      <View style={[styles.handle, styles.ghostHandle, activeHandleId === `poly-g-${idx}` && styles.handleActive]} />
                    </Marker>
                  );
                });

                return [...realHandles, ...ghostHandles];
              })()
            : null}

          {editMode && draft?.type === 'rectangle'
            ? (() => {
                const pts = draftToPolygonPoints(draft);
                const [nw, ne, se, sw] = pts;
                if (!nw || !ne || !se || !sw) return null;
                
                const corners = [
                  { id: 'nw', coord: nw }, { id: 'ne', coord: ne },
                  { id: 'se', coord: se }, { id: 'sw', coord: sw },
                ];
                const edges = [
                  { id: 'n', coord: midpoint(nw, ne) },
                  { id: 'e', coord: midpoint(ne, se) },
                  { id: 's', coord: midpoint(se, sw) },
                  { id: 'w', coord: midpoint(sw, nw) },
                ];

                return (
                  <>
                    {corners.map((c) => (
                      <Marker
                        key={`rect-${c.id}`}
                        coordinate={c.coord}
                        draggable
                        onDragStart={() => setActiveHandleId(`rect-${c.id}`)}
                        onDrag={(e) => moveRectangleCorner(c.id, e.nativeEvent.coordinate)}
                        onDragEnd={(e) => { setActiveHandleId(null); moveRectangleCorner(c.id, e.nativeEvent.coordinate); }}
                      >
                        <View style={[styles.handle, activeHandleId === `rect-${c.id}` && styles.handleActive]} />
                      </Marker>
                    ))}
                    {edges.map((edge) => edge.coord ? (
                      <Marker
                        key={`rect-edge-${edge.id}`}
                        coordinate={edge.coord}
                        draggable
                        onDragStart={() => setActiveHandleId(`rect-edge-${edge.id}`)}
                        onDrag={(e) => moveRectangleEdge(edge.id, e.nativeEvent.coordinate)}
                        onDragEnd={(e) => { setActiveHandleId(null); moveRectangleEdge(edge.id, e.nativeEvent.coordinate); }}
                      >
                        <View style={[styles.handle, styles.ghostHandle, activeHandleId === `rect-edge-${edge.id}` && styles.handleActive]} />
                      </Marker>
                    ) : null)}
                  </>
                );
              })()
            : null}

          {editMode && draft?.type === 'circle' && draft.center ? (
            <>
              <Circle
                center={draft.center}
                radius={Number(draft.radiusMeters) || 0}
                strokeColor={colors.primary}
                fillColor="rgba(46, 125, 50, 0.12)"
                strokeWidth={2}
              />
              <Marker
                coordinate={draft.center}
                draggable
                onDragStart={() => setActiveHandleId('circle-center')}
                onDrag={(e) => moveCircleCenter(e.nativeEvent.coordinate)}
                onDragEnd={(e) => { setActiveHandleId(null); moveCircleCenter(e.nativeEvent.coordinate); }}
              >
                <View style={[styles.handleCenter, activeHandleId === 'circle-center' && styles.handleActive]}>
                  <View style={styles.handleCenterDot} />
                </View>
              </Marker>
              <Marker
                coordinate={circleRadiusHandle(draft.center, Number(draft.radiusMeters) || 0)}
                draggable
                onDragStart={() => setActiveHandleId('circle-radius')}
                onDrag={(e) => moveCircleRadiusHandle(e.nativeEvent.coordinate)}
                onDragEnd={(e) => { setActiveHandleId(null); moveCircleRadiusHandle(e.nativeEvent.coordinate); }}
              >
                <View style={[styles.handle, activeHandleId === 'circle-radius' && styles.handleActive]} />
              </Marker>
            </>
          ) : null}
        </MapView>

        {/* Farm-level boundary: no per-cattle chips needed */}

        <View
          style={[
            styles.herdSelector,
            shadows.level1,
          ]}
        >
          <View style={styles.herdIconWrap}>
            <Ionicons name="paw" size={18} color={colors.primary} />
          </View>
          <View style={styles.herdText}>
            <Text style={[typography.labelSm, styles.herdLabel]}>
              {editMode ? `Edit mode · ${shapeType}` : 'Viewing Herd'}
            </Text>
            <Text style={[typography.headlineSm, styles.herdName]}>
              {activeHerd.label} ({activeHerd.count})
            </Text>
            {editMode ? (
              <Text style={[typography.bodyMd, { color: colors.textSecondary, marginTop: 4 }]}>
                {shapeType === 'polygon'
                  ? 'Tap to add points. Drag handles to edit. Long press near a point to remove.'
                  : shapeType === 'rectangle'
                  ? 'Tap two corners to create. Drag corners to resize.'
                  : 'Tap center then a radius point. Drag center/handle to adjust.'}
              </Text>
            ) : null}
          </View>
        </View>

        {!editMode ? (
          <View style={styles.fabLeft} pointerEvents="box-none">
            <Pressable style={[styles.fabButton, shadows.level2]} onPress={startEdit}>
              <Ionicons name="crop-outline" size={20} color={colors.white} />
              <Text style={styles.fabLabel}>Edit Boundary</Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.fenceBar, shadows.level1]}>
            <Text style={[typography.labelSm, { color: colors.textSecondary, marginBottom: 6 }]}>
              Editing Pasture boundary
            </Text>
            {fenceError ? (
              <Text style={[typography.bodyMd, { color: colors.danger, marginBottom: 6 }]}>
                {fenceError}
              </Text>
            ) : null}
            <View style={styles.fenceRow}>
              <ShapePill
                active={shapeType}
                onSelect={(t) => {
                  setShapeType(t);
                  setDrawStep(0);
                  setDraft((prev) => {
                    if (t === 'polygon') return { type: 'polygon', points: [] };
                    if (t === 'rectangle') return null;
                    if (t === 'circle') return null;
                    return prev;
                  });
                  setFenceError('');
                }}
              />
              <View style={{ height: 8, width: '100%' }} />
              <View style={styles.fenceRow}>
                <CustomButton
                  label="Save Geofence"
                  fullWidth={false}
                  loading={savingFence}
                  onPress={saveGeofence}
                  style={styles.fenceBtn}
                />
                <CustomButton
                  label="Reset"
                  variant="secondary"
                  fullWidth={false}
                  onPress={resetDraft}
                  style={styles.fenceBtn}
                />
                <CustomButton
                  label="Cancel"
                  variant="secondary"
                  fullWidth={false}
                  onPress={cancelEdit}
                  style={styles.fenceBtn}
                />
              </View>
            </View>
          </View>
        )}

        <View
          style={[
            styles.controls,
            editMode ? { top: 360 } : null,
          ]}
        >
          <ControlButton iconName="refresh-outline" onPress={fetchMapData} />
          <ControlButton iconName="layers-outline" onPress={toggleMapType} />
          <ControlButton iconName="locate" onPress={handleRecenter} />
          <View style={[styles.zoomStack, shadows.level1]}>
            <ControlButton
              iconName="add"
              rounded="top"
              onPress={() => handleZoom(1)}
            />
            <View style={styles.zoomDivider} />
            <ControlButton
              iconName="remove"
              rounded="bottom"
              onPress={() => handleZoom(-1)}
            />
          </View>
        </View>

        {selected && detailOpen && !editMode ? (
          <View style={styles.detailCard}>
            <View style={[styles.detailInner, { backgroundColor: colors.white, borderRadius: radii.lg, ...shadows.level2 }]}>
              <View style={styles.detailHead}>
                <View style={styles.detailHeadLeft}>
                  <Text style={[typography.headlineSm, styles.detailTitle]}>
                    {selected.name || selected.tagId}
                  </Text>
                  {selected.status === 'stray' || selected.status === 'critical' ? (
                    <View style={[styles.alertPill, { backgroundColor: selected.status === 'critical' ? colors.errorContainer : '#FFE4C4' }]}>
                      <Text style={[styles.alertPillText, { color: selected.status === 'critical' ? colors.danger : colors.warning }]}>
                        {selected.status === 'critical' ? 'Critical' : 'Stray Alert'}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Pressable hitSlop={10} onPress={() => setDetailOpen(false)}>
                  <Ionicons name="close" size={20} color={colors.textSecondary} />
                </Pressable>
              </View>
              <Text style={[typography.bodySm, styles.syncText]}>
                Last sync: recently
              </Text>
              <View style={styles.metricsRow}>
                <View style={styles.metric}>
                  <View style={styles.metricLabelRow}>
                    <Ionicons name="speedometer-outline" size={14} color={colors.textSecondary} style={styles.metricIcon} />
                    <Text style={[typography.bodyMd, styles.metricLabel]}>Speed</Text>
                  </View>
                  <Text style={[typography.headlineSm, styles.metricValue]}>0 km/h</Text>
                </View>
                <View style={styles.metricGap} />
                <View style={styles.metric}>
                  <View style={styles.metricLabelRow}>
                    <Ionicons name="battery-half-outline" size={14} color={colors.textSecondary} style={styles.metricIcon} />
                    <Text style={[typography.bodyMd, styles.metricLabel]}>Battery</Text>
                  </View>
                  <Text style={[typography.headlineSm, styles.metricValue]}>{selected?.battery_level ?? 0}%</Text>
                </View>
              </View>
              <View style={{ marginTop: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                  <Ionicons name="person-circle-outline" size={16} color={colors.textSecondary} />
                  <Text style={[typography.bodyMd, { color: colors.textSecondary, marginLeft: spacing.sm }]}>
                    {selected.location} • {selected.farmName}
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

      </View>
    </SafeAreaView>
  );
}

function ShapePill({ active, onSelect }) {
  return (
    <View style={styles.shapeRow}>
      <ChipLike label="Polygon" selected={active === 'polygon'} onPress={() => onSelect('polygon')} />
      <View style={{ width: 8 }} />
      <ChipLike label="Rectangle" selected={active === 'rectangle'} onPress={() => onSelect('rectangle')} />
      <View style={{ width: 8 }} />
      <ChipLike label="Circle" selected={active === 'circle'} onPress={() => onSelect('circle')} />
    </View>
  );
}

function ChipLike({ label, selected, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.shapeChip,
        selected && styles.shapeChipOn,
      ]}
    >
      <Text style={[typography.labelMd, selected ? styles.shapeChipTextOn : styles.shapeChipText]}>
        {label}
      </Text>
    </Pressable>
  );
}

function nearestPointIndex(points, target, thresholdMeters) {
  let best = -1;
  let bestM = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    const m = haversineKm(p.latitude, p.longitude, target.latitude, target.longitude) * 1000;
    if (m < bestM) {
      bestM = m;
      best = i;
    }
  }
  return bestM <= thresholdMeters ? best : -1;
}

function circleRadiusHandle(center, radiusMeters) {
  // Place handle due east of center by radius.
  const R = 6378137;
  const dLon = (radiusMeters / (R * Math.cos((center.latitude * Math.PI) / 180))) * (180 / Math.PI);
  return { latitude: center.latitude, longitude: center.longitude + dLon };
}

function circleToPolygon(center, radiusMeters, steps = 32) {
  const R = 6378137;
  const lat = (center.latitude * Math.PI) / 180;
  const lng = (center.longitude * Math.PI) / 180;
  const d = radiusMeters / R;
  const pts = [];
  for (let i = 0; i < steps; i += 1) {
    const brg = (2 * Math.PI * i) / steps;
    const lat2 = Math.asin(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(brg));
    const lng2 =
      lng +
      Math.atan2(
        Math.sin(brg) * Math.sin(d) * Math.cos(lat),
        Math.cos(d) - Math.sin(lat) * Math.sin(lat2),
      );
    pts.push({ latitude: (lat2 * 180) / Math.PI, longitude: (lng2 * 180) / Math.PI });
  }
  return pts;
}

const MARKER_TONE = {
  safe: { ring: colors.primary, icon: 'paw' },
  warning: { ring: colors.warning, icon: 'warning' },
  stray: { ring: colors.danger, icon: 'alert' },
  critical: { ring: colors.danger, icon: 'alert' },
};

function CattleMapMarker({ status, selected }) {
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

function ControlButton({ iconName, onPress, rounded }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.controlBtn,
        rounded === 'top' && styles.controlBtnTop,
        rounded === 'bottom' && styles.controlBtnBottom,
        !rounded && shadows.level1,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={iconName} size={20} color={colors.textPrimary} />
    </Pressable>
  );
}

function mapCattleForMap(cattleRows, alerts) {
  return cattleRows
    .filter(
      (row) =>
        row.latitude !== null &&
        row.longitude !== null &&
        row.device_id != null &&
        !Number.isNaN(Number(row.latitude)) &&
        !Number.isNaN(Number(row.longitude))
    )
    .map((row) => {
      const coordinate = {
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
      };
      const raw = String(row.computed_status ?? row.status ?? 'safe').toLowerCase();
      const status = raw === 'critical' ? 'critical'
        : raw === 'stray' ? 'stray'
        : raw === 'warning' ? 'warning'
        : 'safe';

      return {
        id: `c-${row.cattle_id}`,
        cattleId: Number(row.cattle_id),
        name: row.name || `Cattle ${row.cattle_id}`,
        tagId: String(row.device_id ?? row.cattle_id),
        location: row.owner_name || 'Unknown',
        farmName: row.farm_name || 'Unknown',
        ownerPhone: row.phone_number || 'N/A',
        ownerEmail: row.email || 'N/A',
        status,
        coordinate,
      };
    });
}

function centroidOfCoords(coords) {
  const list = (coords || []).filter(
    (c) =>
      c &&
      typeof c.latitude === 'number' &&
      typeof c.longitude === 'number' &&
      !Number.isNaN(c.latitude) &&
      !Number.isNaN(c.longitude)
  );
  if (!list.length) return null;
  const sum = list.reduce(
    (acc, p) => {
      acc.lat += p.latitude;
      acc.lng += p.longitude;
      return acc;
    },
    { lat: 0, lng: 0 }
  );
  return { latitude: sum.lat / list.length, longitude: sum.lng / list.length };
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  mapWrap: {
    flex: 1,
    overflow: 'hidden',
  },
  markerWrap: {
    alignItems: 'center',
  },
  cowMarker: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  instructionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceContainerLow,
    padding: spacing.md,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  instructionText: {
    marginLeft: spacing.sm,
    color: colors.textPrimary,
    flex: 1,
  },
  dotMarker: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: colors.white,
    backgroundColor: colors.primary,
    ...shadows.level2,
  },
  dotMarkerSelected: {
    borderWidth: 4,
    borderColor: colors.surfaceTint,
    transform: [{ scale: 1.15 }],
  },
  dotMarkerStray: {
    backgroundColor: colors.danger,
  },
  cowNamePill: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: 140,
    ...shadows.level1,
  },
  cowNameText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  marker: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
  },
  markerSafe: {
    borderColor: colors.primary,
  },
  markerWarning: {
    borderColor: colors.warning,
  },
  markerStray: {
    borderColor: colors.danger,
  },
  strayLabel: {
    marginTop: 4,
    backgroundColor: colors.danger,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  strayLabelText: {
    color: colors.white,
    textTransform: 'none',
    fontWeight: '600',
  },
  herdSelector: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: colors.white,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  herdIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  herdText: {
    flex: 1,
  },
  herdLabel: {
    color: colors.textSecondary,
  },
  herdName: {
    color: colors.textPrimary,
  },
  controls: {
    position: 'absolute',
    bottom: spacing.md,
    right: spacing.md,
    alignItems: 'center',
  },
  farmNameLabel: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    ...shadows.level1,
  },
  farmNameText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  controlBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  controlBtnTop: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    marginBottom: 0,
  },
  controlBtnBottom: {
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    marginBottom: 0,
  },
  zoomStack: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.white,
  },
  zoomDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  fabLeft: {
    position: 'absolute',
    bottom: spacing.md,
    left: spacing.md,
    alignItems: 'center',
  },
  fabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: radii.pill,
  },
  fabLabel: {
    color: colors.white,
    marginLeft: 8,
    fontSize: 15,
    fontWeight: 'bold',
  },
  pressed: {
    opacity: 0.85,
  },
  stateOverlay: {
    position: 'absolute',
    top: spacing.lg,
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 3,
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    ...shadows.level1,
  },
  stateText: {
    marginTop: spacing.xs,
    color: colors.textSecondary,
  },
  errorOverlay: {
    position: 'absolute',
    top: spacing.lg,
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 4,
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radii.md,
    padding: spacing.md,
    ...shadows.level1,
  },
  errorText: {
    color: colors.danger,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  cattleChips: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 2,
  },
  cattleChipsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.md,
  },
  chip: {
    marginRight: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  herdWithChips: {
    top: 56,
  },
  fenceBar: {
    position: 'absolute',
    top: 170,
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 2,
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
  handle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 4,
    borderColor: colors.primary,
    ...shadows.level1,
  },
  handleCenter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 4,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.level1,
  },
  handleCenterDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  handleActive: {
    transform: [{ scale: 1.4 }],
    borderColor: colors.primary,
    backgroundColor: colors.surfaceContainer,
  },
  ghostHandle: {
    opacity: 0.5,
    borderColor: 'rgba(46, 125, 50, 0.4)',
  },
  shapeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 2,
  },
  shapeChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.border,
  },
  shapeChipOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  shapeChipText: {
    color: colors.textPrimary,
  },
  shapeChipTextOn: {
    color: colors.white,
  },
  detailCard: {
    position: 'absolute',
    bottom: 24,
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 10,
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
});
