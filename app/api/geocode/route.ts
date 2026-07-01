import type { NextRequest } from "next/server";
import { googleAllowed, recordGoogleCalls } from "@/lib/usage";

// A geocoding candidate the user can pick from when a query is ambiguous.
interface GeoCandidate {
  lat: number;
  lon: number;
  label: string;
  address?: string;
  source: string;
}

const SIZE = 5;

// GET /api/geocode?q=<주소 또는 장소명>  → { candidates: GeoCandidate[] }
// Tries Kakao → Google → Nominatim and returns up to 5 matches from the first
// source that yields results, so the UI can disambiguate (e.g. "카이로 힐튼").
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) {
    return Response.json({ error: "검색어(q)가 필요합니다." }, { status: 400 });
  }

  // 1) Kakao keyword search — handles both addresses and place names.
  const kakaoKey = process.env.KAKAO_REST_API_KEY;
  if (kakaoKey) {
    try {
      const url = new URL("https://dapi.kakao.com/v2/local/search/keyword.json");
      url.searchParams.set("query", q);
      url.searchParams.set("size", String(SIZE));
      const res = await fetch(url, {
        headers: { Authorization: `KakaoAK ${kakaoKey}` },
      });
      if (res.ok) {
        const data = await res.json();
        const docs = data.documents ?? [];
        if (docs.length > 0) {
          return Response.json({
            candidates: docs.map(
              (d: Record<string, string>): GeoCandidate => ({
                lat: Number(d.y),
                lon: Number(d.x),
                label: d.place_name,
                address: d.road_address_name || d.address_name,
                source: "kakao",
              }),
            ),
          });
        }
      }
    } catch {
      // fall through
    }
  }

  // 2) Google Places Text Search — great for place names, even without Kakao.
  //    Guarded by the free-tier limit (1 call); skipped once the limit is hit.
  const googleKey = process.env.GOOGLE_PLACES_API_KEY;
  if (googleKey && (await googleAllowed(1))) {
    try {
      const res = await fetch(
        "https://places.googleapis.com/v1/places:searchText",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": googleKey,
            "X-Goog-FieldMask":
              "places.location,places.displayName,places.formattedAddress",
          },
          body: JSON.stringify({
            textQuery: q,
            languageCode: "ko",
            regionCode: "KR",
            maxResultCount: SIZE,
          }),
        },
      );
      await recordGoogleCalls(1);
      if (res.ok) {
        const data = await res.json();
        const places = data.places ?? [];
        if (places.length > 0) {
          return Response.json({
            candidates: places.map(
              (p: {
                location: { latitude: number; longitude: number };
                displayName?: { text: string };
                formattedAddress?: string;
              }): GeoCandidate => ({
                lat: p.location.latitude,
                lon: p.location.longitude,
                label: p.displayName?.text ?? q,
                address: p.formattedAddress,
                source: "google",
              }),
            ),
          });
        }
      }
    } catch {
      // fall through
    }
  }

  // 3) Nominatim (OpenStreetMap) — free, no key. Requires a descriptive UA.
  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", q);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", String(SIZE));
    const res = await fetch(url, {
      headers: {
        "User-Agent": "travel-nearby/0.1 (personal project)",
        "Accept-Language": "ko",
      },
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return Response.json({
          candidates: data.map(
            (h: {
              lat: string;
              lon: string;
              display_name: string;
            }): GeoCandidate => ({
              lat: Number(h.lat),
              lon: Number(h.lon),
              label: h.display_name,
              source: "osm",
            }),
          ),
        });
      }
    }
  } catch {
    // fall through to 404
  }

  return Response.json(
    { error: "위치를 찾지 못했습니다. 더 구체적으로 입력해 보세요." },
    { status: 404 },
  );
}
