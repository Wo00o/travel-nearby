import type { Place } from "@/lib/types";
import { osmGroup } from "@/lib/categories";

// Free OpenStreetMap data via the Overpass API. No API key required.
const ENDPOINT = "https://overpass-api.de/api/interpreter";

const TOURISM =
  "attraction|museum|viewpoint|artwork|gallery|theme_park|zoo|aquarium";

function labelTourism(value: string): string {
  const map: Record<string, string> = {
    attraction: "관광명소",
    museum: "박물관",
    viewpoint: "전망대",
    artwork: "예술작품",
    gallery: "갤러리",
    theme_park: "테마파크",
    zoo: "동물원",
    aquarium: "아쿠아리움",
  };
  return map[value] ?? "관광명소";
}

const HANGUL = /[가-힣]/;

/**
 * Name preference: Korean first, then English/romanized, then the local-script
 * `name` only as a last resort.
 * - `name:ko` → always use it.
 * - `name` containing Hangul → it's already Korean, use it.
 * - otherwise → `name:en` / `int_name` (romanized) before the local `name`.
 */
function pickName(tags: Record<string, string>): string | undefined {
  if (tags["name:ko"]) return tags["name:ko"];
  if (tags.name && HANGUL.test(tags.name)) return tags.name;
  return tags["name:en"] || tags["int_name"] || tags.name;
}

interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export async function fetchOverpass(
  lat: number,
  lon: number,
  radiusM: number,
): Promise<Place[]> {
  const query = `[out:json][timeout:25];
(
  node["tourism"~"${TOURISM}"](around:${radiusM},${lat},${lon});
  way["tourism"~"${TOURISM}"](around:${radiusM},${lat},${lon});
  node["historic"](around:${radiusM},${lat},${lon});
  way["historic"](around:${radiusM},${lat},${lon});
  node["amenity"="marketplace"](around:${radiusM},${lat},${lon});
  way["amenity"="marketplace"](around:${radiusM},${lat},${lon});
);
out center tags 80;`;

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      // Overpass returns 406 to requests without a descriptive User-Agent.
      "User-Agent": "travel-nearby/0.1 (personal project)",
    },
    body: "data=" + encodeURIComponent(query),
  });
  if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);

  const data = (await res.json()) as { elements?: OverpassElement[] };
  const places: Place[] = [];

  for (const el of data.elements ?? []) {
    const tags = el.tags ?? {};
    const name = pickName(tags);
    if (!name) continue; // skip unnamed POIs

    const plat = el.lat ?? el.center?.lat;
    const plon = el.lon ?? el.center?.lon;
    if (plat == null || plon == null) continue;

    const category =
      tags.amenity === "marketplace"
        ? "전통시장"
        : tags.tourism
          ? labelTourism(tags.tourism)
          : tags.historic
            ? "유적/역사"
            : "관광";

    places.push({
      id: `osm:${el.type}/${el.id}`,
      name,
      category,
      group: osmGroup(tags),
      lat: plat,
      lon: plon,
      source: "osm",
      address: tags["addr:full"] || undefined,
    });
  }

  return places;
}
