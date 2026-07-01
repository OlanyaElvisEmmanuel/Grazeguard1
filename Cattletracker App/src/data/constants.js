/**
 * Production constants and static UI content (non-demo).
 *
 * This file intentionally contains only:
 * - UI copy/content that is not backend-driven (e.g., onboarding slides)
 * - Safe defaults for map initial region (until geofence centroid is derived from API)
 *
 * DO NOT add mock lists (demo cattle, demo alerts, demo users) here.
 */

/**
 * Default map center (Gulu, Uganda). If/when the backend provides a farm geofence,
 * the map should center on that polygon's centroid instead.
 */
export const RANCH_CENTER = {
  latitude: 2.7747,
  longitude: 32.299,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

/**
 * Wider region used by the admin map so all farms in/around Gulu are visible
 * before the user picks a specific farm.
 */
export const ADMIN_OVERVIEW_REGION = {
  latitude: 2.7747,
  longitude: 32.299,
  latitudeDelta: 0.4,
  longitudeDelta: 0.4,
};

export const ONBOARDING_SLIDES = [
  {
    id: 1,
    title: 'Track Your Cattle Easily',
    description:
      "Monitor your herd's real-time location and receive instant alerts directly on your map interface.",
    lottie: require('../../assets/lottie/location.json'),
    accent: '#A5D6A7',
  },
  {
    id: 2,
    title: 'Real-Time Location Monitoring',
    description:
      "Track your herd's movement across the pasture instantly. Pinpoint precise locations on the map.",
    lottie: require('../../assets/lottie/globe.json'),
    accent: '#EBEFE5',
  },
  {
    id: 3,
    title: 'Get Alerts When Cattle Stray',
    description:
      'Receive instant notifications the moment an animal breaches your custom geofence boundaries.',
    lottie: require('../../assets/lottie/bell.json'),
    accent: '#FFDAD6',
  },
];

