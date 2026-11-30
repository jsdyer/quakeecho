const radians = degrees => degrees * Math.PI / 180;
const degrees = angle => angle * 180 / Math.PI;

// Longitude extrema for a circle on a sphere. A circle reaching a pole spans every longitude.
export function withinCoverage(lat, lon, radiusKm, bounds) {
  const angle = radiusKm / 6371;
  const deltaLat = degrees(angle);
  if (lat - deltaLat < bounds.minlatitude || lat + deltaLat > bounds.maxlatitude || Math.abs(lat) + deltaLat >= 90) return false;
  const deltaLon = degrees(Math.asin(Math.min(1, Math.sin(angle) / Math.cos(radians(lat)))));
  return lon - deltaLon >= bounds.minlongitude && lon + deltaLon <= bounds.maxlongitude;
}
