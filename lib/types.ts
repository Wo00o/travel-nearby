import type { PlaceGroup } from "@/lib/categories";

export type PlaceSource = "osm" | "google" | "kakao";

export interface Place {
  /** Stable id, prefixed by source (e.g. "kakao:12345"). */
  id: string;
  name: string;
  /** Raw, human-readable category from the source, e.g. "관광명소", "공원". */
  category: string;
  /** Normalized group used by the category filter. */
  group: PlaceGroup;
  lat: number;
  lon: number;
  source: PlaceSource;
  address?: string;
  rating?: number;
  /** External detail link (Google Maps / Kakao place page). */
  url?: string;
  /** Straight-line distance from the search origin, in meters. Filled by the aggregator. */
  distanceM?: number;
}

export interface NearbyResult {
  places: Place[];
  /** Sources that returned at least one result. */
  sourcesUsed: string[];
  /** Sources that failed, with a short message (so the UI can degrade gracefully). */
  errors: { source: string; message: string }[];
}
