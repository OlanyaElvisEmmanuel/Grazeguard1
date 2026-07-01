import React, { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, Polygon, PROVIDER_DEFAULT } from 'react-native-maps';

import { Card, CustomButton, Header, Chip } from '../../components';
import { RANCH_CENTER } from '../../data/constants';
import { colors, radii, shadows, spacing, typography } from '../../theme';

// ==========================================
// GEOMETRY UTILS
// ==========================================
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

function destVincenty(lat, lon, brng, dist) {
  const a = 6378137;
  const b = 6356752.3142;
  const f = 1 / 298.257223563;
  const s = dist;
  const alpha1 = brng * (Math.PI / 180);
  const sinAlpha1 = Math.sin(alpha1);
  const cosAlpha1 = Math.cos(alpha1);
  const tanU1 = (1 - f) * Math.tan(lat * (Math.PI / 180));
  const cosU1 = 1 / Math.sqrt(1 + tanU1 * tanU1);
  const sinU1 = tanU1 * cosU1;
  const sigma1 = Math.atan2(tanU1, cosAlpha1);
  const sinAlpha = cosU1 * sinAlpha1;
  const cosSqAlpha = 1 - sinAlpha * sinAlpha;
  const uSq = cosSqAlpha * ((a * a - b * b) / (b * b));
  const A = 1 + (uSq / 16384) * (4096 + uSq * (-768 + uSq * 320));
  const B = (uSq / 1024) * (256 + uSq * (-128 + uSq * 74));
  let sigma = s / (b * A);
  let sigmaP = 2 * Math.PI;
  let cos2SigmaM;
  let sinSigma;
  let cosSigma;
  while (Math.abs(sigma - sigmaP) > 1e-12) {
    cos2SigmaM = Math.cos(2 * sigma1 + sigma);
    sinSigma = Math.sin(sigma);
    cosSigma = Math.cos(sigma);
    const deltaSigma =
      B *
      sinSigma *
      (cos2SigmaM +
        (B / 4) *
          (cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM) -
            (B / 6) *
              cos2SigmaM *
              (-3 + 4 * sinSigma * sinSigma) *
              (-3 + 4 * cos2SigmaM * cos2SigmaM)));
    sigmaP = sigma;
    sigma = s / (b * A) + deltaSigma;
  }
  const tmp = sinU1 * sinSigma - cosU1 * cosSigma * cosAlpha1;
  const lat2 = Math.atan2(
    sinU1 * cosSigma + cosU1 * sinSigma * cosAlpha1,
    (1 - f) * Math.sqrt(sinAlpha * sinAlpha + tmp * tmp)
  );
  const lambda = Math.atan2(
    sinSigma * sinAlpha1,
    cosU1 * cosSigma - sinU1 * sinSigma * cosAlpha1
  );
  const C = (f / 16) * cosSqAlpha * (4 + f * (4 - 3 * cosSqAlpha));
  const L =
    lambda -
    (1 - C) *
      f *
      sinAlpha *
      (sigma +
        C *
          sinSigma *
          (cos2SigmaM + C * cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM)));
  return {
    latitude: lat2 * (180 / Math.PI),
    longitude: lon + L * (180 / Math.PI),
  };
}

function circleToPolygon(center, radiusMeters, points = 32) {
  const coords = [];
  for (let i = 0; i < points; i++) {
    const brng = (i * 360) / points;
    coords.push(destVincenty(center.latitude, center.longitude, brng, radiusMeters));
  }
  return coords;
}

function midpoint(p1, p2) {
  if (!p1 || !p2) return null;
  return {
    latitude: (p1.latitude + p2.latitude) / 2,
    longitude: (p1.longitude + p2.longitude) / 2,
  };
}

function nearestPointIndex(pts, c, thresholdM) {
  let minD = Infinity;
  let minIdx = -1;
  pts.forEach((p, i) => {
    const d = haversineKm(p.latitude, p.longitude, c.latitude, c.longitude) * 1000;
    if (d < minD) {
      minD = d;
      minIdx = i;
    }
  });
  return minD <= thresholdM ? minIdx : -1;
}

// ==========================================
// SCREEN COMPONENT
// ==========================================

export default function AdminFarmBoundaryScreen({ navigation, route }) {
  const mapRef = useRef(null);
  const initialPayload = route?.params?.initialPayload;

  const [draft, setDraft] = useState(() => {
    if (initialPayload && initialPayload.shapeType) {
      const { coordinates, shapeType, shapeMeta } = initialPayload;
      if (shapeType === 'circle' && shapeMeta) {
        const meta = typeof shapeMeta === 'string' ? JSON.parse(shapeMeta) : shapeMeta;
        return { type: 'circle', center: coordinates[0], radiusMeters: meta.radiusMeters };
      } else if (shapeType === 'rectangle' && shapeMeta) {
        const meta = typeof shapeMeta === 'string' ? JSON.parse(shapeMeta) : shapeMeta;
        return { type: 'rectangle', corners: meta.corners };
      } else if (coordinates && coordinates.length >= 3) {
        return { type: 'polygon', points: coordinates };
      }
    } else if (Array.isArray(route?.params?.initial) && route.params.initial.length >= 3) {
      return { type: 'polygon', points: route.params.initial };
    }
    return null;
  });

  const [shapeType, setShapeType] = useState(() => {
    return initialPayload?.shapeType || 'polygon';
  });
  const [drawStep, setDrawStep] = useState(0); // For multi-tap drawing (rect, circle)
  const [error, setError] = useState('');
  const [draggedGhost, setDraggedGhost] = useState(null); // Polygon mid-point drag

  // Derive region
  const region = useMemo(() => {
    if (draft && draft.type === 'polygon' && draft.points?.length) {
      const p = draft.points[0];
      return { latitude: p.latitude, longitude: p.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 };
    } else if (draft && draft.type === 'circle' && draft.center) {
      return { latitude: draft.center.latitude, longitude: draft.center.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 };
    } else if (draft && draft.type === 'rectangle' && draft.corners) {
      const c = draft.corners.nw;
      return { latitude: c.latitude, longitude: c.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 };
    }
    return RANCH_CENTER;
  }, [draft]);

  const activePolygon = useMemo(() => {
    if (!draft) return [];
    if (draft.type === 'polygon') {
      const pts = draft.points ?? [];
      if (draggedGhost) {
        const copy = [...pts];
        copy.splice(draggedGhost.index + 1, 0, draggedGhost.coordinate);
        return copy;
      }
      return pts;
    }
    if (draft.type === 'rectangle') {
      const c = draft.corners;
      if (!c?.nw || !c?.ne || !c?.se || !c?.sw) return [];
      return [c.nw, c.ne, c.se, c.sw];
    }
    if (draft.type === 'circle') {
      const c = draft.center;
      const r = Number(draft.radiusMeters);
      if (!c || !Number.isFinite(r) || r <= 0) return [];
      return circleToPolygon(c, r, 32);
    }
    return [];
  }, [draft, draggedGhost]);

  const handleMapPress = (e) => {
    const c = e.nativeEvent.coordinate;
    setError('');

    if (shapeType === 'polygon') {
      setDraft((prev) => {
        const base = prev && prev.type === 'polygon' ? prev : { type: 'polygon', points: [] };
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
      setDraft((prev) => {
        const a = prev?.type === 'rectangle' && prev._startCorner ? prev._startCorner : c;
        const ne = { latitude: Math.max(a.latitude, c.latitude), longitude: Math.max(a.longitude, c.longitude) };
        const sw = { latitude: Math.min(a.latitude, c.latitude), longitude: Math.min(a.longitude, c.longitude) };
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
    const c = e.nativeEvent.coordinate;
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
        setError('Rectangle corners cannot be removed. Use Reset to redraw.');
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
      return { ...prev, points: copy };
    });
  };

  const commitGhostPoint = () => {
    if (!draggedGhost) return;
    setDraft((prev) => {
      if (!prev || prev.type !== 'polygon') return prev;
      const pts = prev.points ?? [];
      const copy = [...pts];
      copy.splice(draggedGhost.index + 1, 0, draggedGhost.coordinate);
      return { ...prev, points: copy };
    });
    setDraggedGhost(null);
  };

  const moveRectangleCorner = (cornerKey, next) => {
    setDraft((prev) => {
      if (!prev || prev.type !== 'rectangle') return prev;
      const c = prev.corners;
      if (!c) return prev;

      let { nw, ne, se, sw } = c;
      if (cornerKey === 'nw') {
        nw = next;
        ne = { ...ne, latitude: next.latitude };
        sw = { ...sw, longitude: next.longitude };
      } else if (cornerKey === 'ne') {
        ne = next;
        nw = { ...nw, latitude: next.latitude };
        se = { ...se, longitude: next.longitude };
      } else if (cornerKey === 'se') {
        se = next;
        sw = { ...sw, latitude: next.latitude };
        ne = { ...ne, longitude: next.longitude };
      } else if (cornerKey === 'sw') {
        sw = next;
        se = { ...se, latitude: next.latitude };
        nw = { ...nw, longitude: next.longitude };
      }

      const realNe = { latitude: Math.max(nw.latitude, se.latitude), longitude: Math.max(nw.longitude, se.longitude) };
      const realSw = { latitude: Math.min(nw.latitude, se.latitude), longitude: Math.min(nw.longitude, se.longitude) };
      const realNw = { latitude: realNe.latitude, longitude: realSw.longitude };
      const realSe = { latitude: realSw.latitude, longitude: realNe.longitude };

      return { ...prev, corners: { nw: realNw, ne: realNe, se: realSe, sw: realSw } };
    });
  };

  const moveRectangleEdge = (edgeKey, next) => {
    setDraft((prev) => {
      if (!prev || prev.type !== 'rectangle') return prev;
      const c = prev.corners;
      if (!c) return prev;

      let { nw, ne, se, sw } = c;
      if (edgeKey === 'n') {
        nw = { ...nw, latitude: next.latitude };
        ne = { ...ne, latitude: next.latitude };
      } else if (edgeKey === 's') {
        sw = { ...sw, latitude: next.latitude };
        se = { ...se, latitude: next.latitude };
      } else if (edgeKey === 'e') {
        ne = { ...ne, longitude: next.longitude };
        se = { ...se, longitude: next.longitude };
      } else if (edgeKey === 'w') {
        nw = { ...nw, longitude: next.longitude };
        sw = { ...sw, longitude: next.longitude };
      }

      const realNe = { latitude: Math.max(nw.latitude, se.latitude), longitude: Math.max(nw.longitude, se.longitude) };
      const realSw = { latitude: Math.min(nw.latitude, se.latitude), longitude: Math.min(nw.longitude, se.longitude) };
      const realNw = { latitude: realNe.latitude, longitude: realSw.longitude };
      const realSe = { latitude: realSw.latitude, longitude: realNe.longitude };

      return { ...prev, corners: { nw: realNw, ne: realNe, se: realSe, sw: realSw } };
    });
  };

  const moveCircleCenter = (next) => {
    setDraft((prev) => {
      if (!prev || prev.type !== 'circle') return prev;
      return { ...prev, center: { latitude: next.latitude, longitude: next.longitude } };
    });
  };

  const moveCircleRadiusHandle = (next) => {
    setDraft((prev) => {
      if (!prev || prev.type !== 'circle' || !prev.center) return prev;
      const r = haversineKm(prev.center.latitude, prev.center.longitude, next.latitude, next.longitude) * 1000;
      return { ...prev, radiusMeters: Math.max(10, Math.round(r)) };
    });
  };

  const save = () => {
    if (!draft) {
      setError('No boundary drawn.');
      return;
    }
    
    let shapeMeta = null;
    if (draft.type === 'circle') {
      if (!draft.center || !draft.radiusMeters || draft.radiusMeters < 1) {
        setError('Circle requires a center and radius.');
        return;
      }
      shapeMeta = JSON.stringify({ radiusMeters: draft.radiusMeters });
    } else if (draft.type === 'rectangle') {
      if (!draft.corners?.nw || !draft.corners?.se) {
        setError('Rectangle requires corners.');
        return;
      }
      shapeMeta = JSON.stringify({ corners: draft.corners });
    } else {
      if (!draft.points || draft.points.length < 3) {
        setError('Polygon must have at least 3 points.');
        return;
      }
    }

    const payload = {
      coordinates: activePolygon,
      shapeType: draft.type,
      shapeMeta: shapeMeta,
    };

    const prevScreen = route?.params?.previousScreen || 'AdminAddUser';
    navigation.navigate({
      name: prevScreen,
      params: { 
        savedFarmGeofence: payload,
        draftState: route.params?.draftState,
        user: route.params?.user
      },
      merge: true,
    });
  };

  const changeShapeType = (t) => {
    setShapeType(t);
    setDraft(null);
    setDrawStep(0);
    setError('');
  };

  // Render helpers
  const renderHandles = () => {
    if (!draft) return null;

    if (draft.type === 'polygon') {
      const pts = draft.points ?? [];
      const out = [];
      pts.forEach((p, idx) => {
        out.push(
          <Marker
            key={`p-${idx}`}
            coordinate={p}
            draggable
            onDragEnd={(e) => movePolygonPoint(idx, e.nativeEvent.coordinate)}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={styles.vertex}>
              <Ionicons name="ellipse" size={14} color={colors.white} />
            </View>
          </Marker>
        );
        const nextIdx = (idx + 1) % pts.length;
        const mid = midpoint(p, pts[nextIdx]);
        if (mid && pts.length >= 3) {
          out.push(
            <Marker
              key={`m-${idx}`}
              coordinate={draggedGhost && draggedGhost.index === idx ? draggedGhost.coordinate : mid}
              draggable
              onDrag={(e) => setDraggedGhost({ index: idx, coordinate: e.nativeEvent.coordinate })}
              onDragEnd={commitGhostPoint}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View style={[styles.vertex, styles.midpointHandle]}>
                <Ionicons name="add" size={12} color={colors.white} />
              </View>
            </Marker>
          );
        }
      });
      return out;
    }

    if (draft.type === 'rectangle' && draft.corners) {
      const { nw, ne, se, sw } = draft.corners;
      const edges = [
        { key: 'n', coord: midpoint(nw, ne) },
        { key: 's', coord: midpoint(sw, se) },
        { key: 'e', coord: midpoint(ne, se) },
        { key: 'w', coord: midpoint(nw, sw) },
      ];
      return [
        ...Object.entries(draft.corners).map(([k, c]) => (
          <Marker
            key={`rect-${k}`}
            coordinate={c}
            draggable
            onDragEnd={(e) => moveRectangleCorner(k, e.nativeEvent.coordinate)}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={[styles.vertex, styles.rectHandle]}>
              <Ionicons name="resize" size={12} color={colors.white} />
            </View>
          </Marker>
        )),
        ...edges.map((edge) => (
          <Marker
            key={`edge-${edge.key}`}
            coordinate={edge.coord}
            draggable
            onDragEnd={(e) => moveRectangleEdge(edge.key, e.nativeEvent.coordinate)}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={[styles.vertex, styles.edgeHandle]}>
              <Ionicons
                name={edge.key === 'n' || edge.key === 's' ? 'swap-vertical' : 'swap-horizontal'}
                size={12}
                color={colors.white}
              />
            </View>
          </Marker>
        ))
      ];
    }

    if (draft.type === 'circle' && draft.center) {
      const center = draft.center;
      const radiusM = draft.radiusMeters || 80;
      const handleCoord = destVincenty(center.latitude, center.longitude, 90, radiusM);
      return [
        <Marker
          key="circle-center"
          coordinate={center}
          draggable
          onDragEnd={(e) => moveCircleCenter(e.nativeEvent.coordinate)}
          anchor={{ x: 0.5, y: 0.5 }}
        >
          <View style={[styles.vertex, styles.circleCenterHandle]}>
            <Ionicons name="move" size={12} color={colors.white} />
          </View>
        </Marker>,
        <Marker
          key="circle-radius"
          coordinate={handleCoord}
          draggable
          onDragEnd={(e) => moveCircleRadiusHandle(e.nativeEvent.coordinate)}
          anchor={{ x: 0.5, y: 0.5 }}
        >
          <View style={[styles.vertex, styles.circleRadiusHandle]}>
            <Ionicons name="resize" size={12} color={colors.white} />
          </View>
        </Marker>
      ];
    }
    return null;
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="GrazeGuard" avatarUri={null} />

      <View style={styles.mapWrap}>
        <MapView
          ref={mapRef}
          provider={PROVIDER_DEFAULT}
          style={StyleSheet.absoluteFill}
          initialRegion={region}
          onPress={handleMapPress}
          onLongPress={handleMapLongPress}
          showsCompass={false}
          toolbarEnabled={false}
          showsMyLocationButton={false}
          mapType="hybrid"
        >
          {activePolygon.length >= 3 ? (
            <Polygon
              key="main-polygon"
              coordinates={activePolygon}
              strokeColor={colors.primary}
              fillColor="rgba(46, 125, 50, 0.2)"
              strokeWidth={2}
              zIndex={1}
            />
          ) : null}

          {renderHandles()}
        </MapView>

        {/* Toolbar */}
        <View style={[styles.toolbar, shadows.level1]}>
          <Text style={[typography.headlineSm, { color: colors.textPrimary }]}>Farm Boundary Editor</Text>
          <Text style={[typography.bodyMd, { color: colors.textSecondary, marginTop: 4 }]}>
            {shapeType === 'polygon' && "Tap map to add points. Drag nodes to move. Long press nodes to delete. Drag '+' to add."}
            {shapeType === 'rectangle' && drawStep === 0 && !draft && "Tap map once for the first corner, tap again for opposite corner."}
            {shapeType === 'rectangle' && drawStep === 1 && "Tap map again for the opposite corner."}
            {shapeType === 'rectangle' && drawStep === 0 && draft && "Drag corner or edge handles to resize."}
            {shapeType === 'circle' && drawStep === 0 && !draft && "Tap map for circle center, tap again to set radius."}
            {shapeType === 'circle' && drawStep === 1 && "Tap map again to set radius."}
            {shapeType === 'circle' && drawStep === 0 && draft && "Drag center or edge handle to resize."}
          </Text>

          {error ? <Text style={[typography.bodyMd, styles.error]}>{error}</Text> : null}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            <Chip label="Polygon" selected={shapeType === 'polygon'} onPress={() => changeShapeType('polygon')} />
            <Chip label="Circle" selected={shapeType === 'circle'} onPress={() => changeShapeType('circle')} />
            <Chip label="Rectangle" selected={shapeType === 'rectangle'} onPress={() => changeShapeType('rectangle')} />
          </ScrollView>

          <View style={styles.actions}>
            <CustomButton label="Reset" variant="secondary" fullWidth={false} onPress={() => { setDraft(null); setDrawStep(0); }} style={{ flex: 1 }} />
            <View style={{ width: spacing.sm }} />
            <CustomButton label="Save Boundary" fullWidth={false} onPress={save} style={{ flex: 2 }} />
          </View>
        </View>
      </View>

      <Card padded style={styles.backCard}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backRow}>
          <Ionicons name="arrow-back" size={18} color={colors.primary} />
          <Text style={[typography.bodyMd, { color: colors.primary, marginLeft: spacing.sm }]}>Back</Text>
        </Pressable>
      </Card>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.appBackground },
  mapWrap: { flex: 1, overflow: 'hidden' },
  toolbar: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: colors.white,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  chipsRow: { marginTop: spacing.md, gap: spacing.sm },
  actions: { flexDirection: 'row', marginTop: spacing.md },
  error: { color: colors.danger, marginTop: 6 },
  vertex: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.level1,
  },
  midpointHandle: { backgroundColor: '#81C784', width: 20, height: 20, borderRadius: 10 },
  rectHandle: { backgroundColor: colors.warning },
  edgeHandle: { backgroundColor: '#FFB74D', width: 20, height: 20, borderRadius: 10 },
  circleCenterHandle: { backgroundColor: colors.primary },
  circleRadiusHandle: { backgroundColor: colors.warning },
  backCard: { margin: spacing.lg },
  backRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
