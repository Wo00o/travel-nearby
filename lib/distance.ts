/** Great-circle distance between two lat/lon points, in meters (Haversine). */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000; // Earth radius in meters
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** "850m" / "3.2km" — compact, user-facing. */
export function formatDistance(m?: number): string {
  if (m == null) return "";
  if (m < 1000) return `${m}m`;
  return `${(m / 1000).toFixed(1)}km`;
}

const WALK_DETOUR = 1.3; // straight-line → walking-path distance factor
const WALK_SPEED_M_PER_MIN = 83; // ~5 km/h

/** Estimated walking minutes for a straight-line distance in meters. */
export function estimateWalkMinutes(straightLineM: number): number {
  return Math.round((straightLineM * WALK_DETOUR) / WALK_SPEED_M_PER_MIN);
}

/** "11분" / "1시간 20분" / "1분 미만" */
export function formatWalkTime(minutes: number): string {
  if (minutes < 1) return "1분 미만";
  if (minutes < 60) return `${minutes}분`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}
