/**
 * Get current position for geo verification (accept, arrived, complete).
 * Returns { lat, lng } or null if permission denied / unavailable.
 */
let LocationModule = null;
try {
  LocationModule = require('expo-location');
} catch (e) {
  // expo-location not installed or not available (e.g. web without polyfill)
}

export async function getCurrentPosition() {
  if (!LocationModule?.getCurrentPositionAsync) return null;
  try {
    const { status } = await LocationModule.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const loc = await LocationModule.getCurrentPositionAsync({
      accuracy: LocationModule.Accuracy.Balanced,
      maximumAge: 60000,
      timeInterval: 10000,
    });
    if (loc?.coords?.latitude != null && loc?.coords?.longitude != null) {
      return { lat: loc.coords.latitude, lng: loc.coords.longitude };
    }
  } catch (e) {
    // permission denied or location unavailable
  }
  return null;
}

/**
 * Send current location to backend for live map / geo validation.
 * Call when provider opens Bookings or periodically.
 */
export async function sendLocationToBackend(api) {
  const pos = await getCurrentPosition();
  if (!pos || !api) return;
  try {
    await api.patch('/providers/location', { lat: pos.lat, lng: pos.lng });
  } catch (e) {
    // ignore
  }
}
