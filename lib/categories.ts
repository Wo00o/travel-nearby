// Normalizes the differing taxonomies of OSM / Google / Kakao into one small,
// user-facing set of groups used by the category filter.

export type PlaceGroup =
  | "attraction"
  | "history"
  | "museum"
  | "nature"
  | "market"
  | "other";

export const GROUPS: { key: PlaceGroup; label: string; emoji: string }[] = [
  { key: "attraction", label: "관광명소", emoji: "🎡" },
  { key: "history", label: "역사·유적", emoji: "🏯" },
  { key: "museum", label: "박물관·전시", emoji: "🖼️" },
  { key: "nature", label: "자연·공원", emoji: "🌳" },
  { key: "market", label: "전통시장", emoji: "🛒" },
  { key: "other", label: "기타", emoji: "📍" },
];

export function groupMeta(key: PlaceGroup) {
  return GROUPS.find((g) => g.key === key) ?? GROUPS[GROUPS.length - 1];
}

/** OSM POI → group, from its `tourism` / `historic` tags. */
export function osmGroup(tags: Record<string, string>): PlaceGroup {
  if (tags.amenity === "marketplace") return "market";
  if (tags.historic) return "history";
  switch (tags.tourism) {
    case "museum":
    case "gallery":
    case "artwork":
      return "museum";
    case "viewpoint":
    case "zoo":
    case "aquarium":
      return "nature";
    case "attraction":
    case "theme_park":
      return "attraction";
    default:
      return "attraction";
  }
}

/** Google Place → group, from its machine `primaryType`. */
export function googleGroup(primaryType?: string): PlaceGroup {
  switch (primaryType) {
    case "museum":
    case "art_gallery":
      return "museum";
    case "park":
    case "national_park":
    case "garden":
      return "nature";
    case "historical_landmark":
    case "historical_place":
    case "church":
    case "hindu_temple":
    case "mosque":
    case "synagogue":
    case "place_of_worship":
      return "history";
    case "market":
      return "market";
    case "tourist_attraction":
      return "attraction";
    default:
      return "other";
  }
}

/** Kakao category group code → group (AT4 관광명소, CT1 문화시설). */
export function kakaoGroup(code: string): PlaceGroup {
  return code === "CT1" ? "museum" : "attraction";
}
