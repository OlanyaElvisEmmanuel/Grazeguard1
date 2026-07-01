import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, ScrollView, StyleSheet, Text, View, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LineChart } from 'react-native-chart-kit';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';

import { ScreenHeader } from '../components';
import { getLocations } from '../services/api';
import { colors, radii, spacing, typography } from '../theme';

const screenWidth = Dimensions.get('window').width;

export default function CattleAnalyticsScreen({ route, navigation }) {
  const { cattle } = route.params || {};
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [trail, setTrail] = useState([]);

  useEffect(() => {
    if (!cattle) {
      setLoading(false);
      return;
    }
    const fetchData = async () => {
      try {
        const res = await getLocations(cattle.cattleId || cattle.cattle_id);
        const locations = res?.data ?? [];
        if (locations.length < 2) {
          setData(null);
          return;
        }

        // Group by day and calculate total distance moved per day
        const grouped = {};
        for (let i = 1; i < locations.length; i++) {
          const prev = locations[i - 1];
          const curr = locations[i];
          const dateStr = new Date(curr.recorded_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
          
          if (!grouped[dateStr]) grouped[dateStr] = 0;
          grouped[dateStr] += calculateDistance(
            Number(prev.latitude), Number(prev.longitude),
            Number(curr.latitude), Number(curr.longitude)
          );
        }

        const labels = Object.keys(grouped).slice(-7); // Last 7 days
        const dataset = labels.map(date => grouped[date]);

        const validLocations = locations.filter(
          loc => loc.latitude != null && loc.longitude != null
        ).map(loc => ({
          latitude: Number(loc.latitude),
          longitude: Number(loc.longitude)
        }));
        setTrail(validLocations);

        if (labels.length > 0) {
          setData({
            labels,
            datasets: [
              {
                data: dataset,
                color: (opacity = 1) => colors.primary,
                strokeWidth: 2,
              },
            ],
          });
        }
      } catch (err) {
        console.warn(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [cattle]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader 
        title="Activity Analytics" 
        subtitle={cattle ? `Historical movement for ${cattle.name}` : 'No cattle selected'}
        onBack={() => navigation.goBack()} 
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : !data ? (
          <View style={styles.center}>
            <Text style={styles.emptyText}>Not enough location data to generate an analytics report.</Text>
          </View>
        ) : (
          <View>
            <View style={[styles.chartContainer, { marginBottom: spacing.lg }]}>
              <Text style={[typography.headlineSm, styles.chartTitle]}>Movement Trail</Text>
              <View style={styles.mapWrap}>
                <MapView
                  provider={PROVIDER_DEFAULT}
                  style={StyleSheet.absoluteFill}
                  initialRegion={{
                    latitude: trail[0]?.latitude || 0,
                    longitude: trail[0]?.longitude || 0,
                    latitudeDelta: 0.05,
                    longitudeDelta: 0.05,
                  }}
                  mapType="hybrid"
                  scrollEnabled={false}
                  zoomEnabled={false}
                >
                  {trail.length > 0 && (
                    <Polyline
                      coordinates={trail}
                      strokeColor={colors.primary}
                      strokeWidth={4}
                    />
                  )}
                  {trail.length > 0 && (
                    <Marker coordinate={trail[trail.length - 1]}>
                      <View style={styles.markerPoint} />
                    </Marker>
                  )}
                </MapView>
              </View>
            </View>

            <View style={styles.chartContainer}>
              <Text style={[typography.headlineSm, styles.chartTitle]}>Distance Moved (meters)</Text>
              <LineChart
                data={data}
                width={screenWidth - spacing.lg * 2}
                height={220}
                chartConfig={{
                  backgroundColor: colors.white,
                  backgroundGradientFrom: colors.white,
                  backgroundGradientTo: colors.white,
                  decimalPlaces: 0,
                  color: (opacity = 1) => `rgba(34, 197, 94, ${opacity})`,
                  labelColor: (opacity = 1) => colors.textSecondary,
                  style: { borderRadius: radii.md },
                  propsForDots: {
                    r: '4',
                    strokeWidth: '2',
                    stroke: colors.primary,
                  },
                }}
                bezier
                style={styles.chart}
              />
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // metres
  const φ1 = lat1 * Math.PI / 180; // φ, λ in radians
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; 
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  scroll: {
    padding: spacing.lg,
  },
  center: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  chartContainer: {
    backgroundColor: colors.white,
    padding: spacing.md,
    borderRadius: radii.md,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  chartTitle: {
    marginBottom: spacing.md,
    color: colors.textPrimary,
  },
  chart: {
    marginVertical: 8,
    borderRadius: radii.md,
  },
  mapWrap: {
    height: 200,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  markerPoint: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.white,
  },
});
