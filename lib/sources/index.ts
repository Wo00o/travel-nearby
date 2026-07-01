import type { NearbyResult, Place } from "@/lib/types";
import { haversineMeters } from "@/lib/distance";
import { localizeName } from "@/lib/localize";
import { fetchOverpass } from "./overpass";
import { fetchGoogle } from "./google";
import { fetchKakao } from "./kakao";

interface Options {
  radiusM?: number;
  limit?: number;
}

/**
 * Queries every available data source in parallel, merges into a unified list,
 * computes distance from the origin, removes duplicates, filters to the radius,
 * and returns the closest `limit` places.
 *
 * One failing source never breaks the others (Promise.allSettled).
 */
export async function getNearbyPlaces(
  lat: number,
  lon: number,
  opts: Options = {},
): Promise<NearbyResult> {
  const radiusM = opts.radiusM ?? 10_000;
  const limit = opts.limit ?? 10;

  const tasks = [
    { name: "osm", run: () => fetchOverpass(lat, lon, radiusM) },
    { name: "google", run: () => fetchGoogle(lat, lon, radiusM) },
    { name: "kakao", run: () => fetchKakao(lat, lon, radiusM) },
  ];

  const settled = await Promise.allSettled(tasks.map((t) => t.run()));

  const merged: Place[] = [];
  const sourcesUsed: string[] = [];
  const errors: { source: string; message: string }[] = [];

  settled.forEach((r, i) => {
    const name = tasks[i].name;
    if (r.status === "fulfilled") {
      if (r.value.length > 0) sourcesUsed.push(name);
      merged.push(...r.value);
    } else {
      errors.push({
        source: name,
        message: String(r.reason?.message ?? r.reason),
      });
    }
  });

  const withDistance = merged
    .map((p) => ({
      ...p,
      name: localizeName(p.name), // Korean preferred, else romanized — never local script
      distanceM: Math.round(haversineMeters(lat, lon, p.lat, p.lon)),
    }))
    .filter((p) => p.distanceM <= radiusM);

  const deduped = dedupe(withDistance);
  deduped.sort((a, b) => a.distanceM! - b.distanceM!);

  return { places: deduped.slice(0, limit), sourcesUsed, errors };
}

function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

/** Same name within ~100m = same place. Prefer richer sources (google > kakao > osm). */
function dedupe(places: Place[]): Place[] {
  const priority: Record<string, number> = { google: 0, kakao: 1, osm: 2 };
  const sorted = [...places].sort(
    (a, b) => priority[a.source] - priority[b.source],
  );
  const kept: Place[] = [];
  for (const p of sorted) {
    const dup = kept.find(
      (k) =>
        normalizeName(k.name) === normalizeName(p.name) &&
        haversineMeters(k.lat, k.lon, p.lat, p.lon) < 100,
    );
    if (!dup) kept.push(p);
  }
  return kept;
}
