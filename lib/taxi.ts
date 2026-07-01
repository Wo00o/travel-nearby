// Rough taxi-fare estimate based on the Seoul standard fare.
// Distance-only (ignores time/traffic surcharge), so it's an approximation.

const DETOUR = 1.3; // straight-line → road distance factor
const BASE_FARE = 4800; // 기본요금
const BASE_DIST = 1600; // 기본거리(m)
const UNIT_DIST = 131; // 거리요금 단위(m)
const UNIT_FARE = 100; // 단위당 요금(원)

/** Korea bounding box — the Seoul fare model only makes sense domestically. */
export function isInKorea(lat: number, lon: number): boolean {
  return lat >= 33 && lat <= 39.5 && lon >= 124 && lon <= 132;
}

/** Estimated Seoul taxi fare (KRW) for a given straight-line distance in meters. */
export function estimateTaxiFareKRW(straightLineM: number): number {
  const road = straightLineM * DETOUR;
  if (road <= BASE_DIST) return BASE_FARE;
  const extra = Math.ceil((road - BASE_DIST) / UNIT_DIST) * UNIT_FARE;
  return BASE_FARE + extra;
}

export function formatKRW(n: number): string {
  return `${n.toLocaleString("ko-KR")}원`;
}
