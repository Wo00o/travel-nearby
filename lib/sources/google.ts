import type { Place } from "@/lib/types";
import { googleGroup } from "@/lib/categories";
import { googleAllowed, recordGoogleCalls } from "@/lib/usage";

// Google Places API (New) — Nearby Search.
// Docs: https://developers.google.com/maps/documentation/places/web-service/nearby-search
const ENDPOINT = "https://places.googleapis.com/v1/places:searchNearby";

interface GooglePlace {
  id: string;
  displayName?: { text: string; languageCode?: string };
  primaryType?: string;
  primaryTypeDisplayName?: { text: string };
  location: { latitude: number; longitude: number };
  formattedAddress?: string;
  rating?: number;
  googleMapsUri?: string;
}

async function searchNearby(
  key: string,
  lat: number,
  lon: number,
  radiusM: number,
  languageCode: string,
): Promise<GooglePlace[]> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": [
        "places.id",
        "places.displayName",
        "places.primaryType",
        "places.primaryTypeDisplayName",
        "places.location",
        "places.formattedAddress",
        "places.rating",
        "places.googleMapsUri",
      ].join(","),
    },
    body: JSON.stringify({
      includedTypes: [
        "tourist_attraction",
        "museum",
        "historical_landmark",
        "art_gallery",
        "park",
        "market",
      ],
      maxResultCount: 20,
      languageCode,
      regionCode: "KR",
      locationRestriction: {
        circle: {
          center: { latitude: lat, longitude: lon },
          radius: Math.min(radiusM, 50_000), // API max
        },
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google HTTP ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = (await res.json()) as { places?: GooglePlace[] };
  return data.places ?? [];
}

export async function fetchGoogle(
  lat: number,
  lon: number,
  radiusM: number,
): Promise<Place[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return []; // not configured → silently skip

  // Free-tier guard: this source makes 2 calls (ko + en). If that would exceed
  // the monthly free limit, skip Google entirely so we never get charged.
  if (!(await googleAllowed(2))) return [];

  // Korean is primary; English is a fallback for places Google has no Korean
  // name for (returns romanized/English instead of the local script).
  const [ko, en] = await Promise.all([
    searchNearby(key, lat, lon, radiusM, "ko"),
    searchNearby(key, lat, lon, radiusM, "en").catch(() => [] as GooglePlace[]),
  ]);
  await recordGoogleCalls(2);

  const enById = new Map(en.map((p) => [p.id, p]));

  return ko.map((p) => {
    const koText = p.displayName?.text;
    const enText = enById.get(p.id)?.displayName?.text;
    // Use Korean only when Google actually returned a Korean-localized name;
    // otherwise prefer the English/romanized name over the local script.
    const name =
      p.displayName?.languageCode === "ko"
        ? (koText ?? enText ?? "(이름 없음)")
        : (enText ?? koText ?? "(이름 없음)");

    return {
      id: `google:${p.id}`,
      name,
      category: p.primaryTypeDisplayName?.text ?? "관광",
      group: googleGroup(p.primaryType),
      lat: p.location.latitude,
      lon: p.location.longitude,
      source: "google" as const,
      address: p.formattedAddress,
      rating: p.rating,
      url: p.googleMapsUri,
    };
  });
}
