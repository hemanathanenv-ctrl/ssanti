/**
 * Haversine formula for great-circle distance on a spherical Earth.
 * Mean Earth radius R = 6371 km.
 *
 * Formula:
 *   Δφ = (lat2 - lat1) * π / 180
 *   Δλ = (lon2 - lon1) * π / 180
 *   a = sin²(Δφ/2) + cos(φ1) * cos(φ2) * sin²(Δλ/2)
 *   c = 2 * atan2(√a, √(1-a))
 *   d = R * c
 *
 * Coordinates are in decimal degrees. Return value is in kilometers (km).
 */
const EARTH_RADIUS_KM = 6371;

function isValidCoordinate(lat, lon) {
  return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90 &&
         typeof lon === 'number' && Number.isFinite(lon) && lon >= -180 && lon <= 180;
}

function haversineKm(aLat, aLon, bLat, bLon) {
  const lat1 = Number(aLat);
  const lon1 = Number(aLon);
  const lat2 = Number(bLat);
  const lon2 = Number(bLon);

  if (!isValidCoordinate(lat1, lon1) || !isValidCoordinate(lat2, lon2)) {
    throw new RangeError(`Invalid coordinates for Haversine distance: (${aLat}, ${aLon}) -> (${bLat}, ${bLon})`);
  }

  if (lat1 === lat2 && lon1 === lon2) {
    return 0;
  }

  const rad = value => (value * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);

  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * (Math.sin(dLon / 2) ** 2);

  // Clamp 'a' to [0, 1] to avoid floating-point imprecision errors with Math.sqrt
  const clampedA = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));

  return EARTH_RADIUS_KM * c;
}

module.exports = {
  EARTH_RADIUS_KM,
  isValidCoordinate,
  haversineKm
};
