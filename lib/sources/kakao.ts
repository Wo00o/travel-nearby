import type { Place } from "@/lib/types";
import { kakaoGroup } from "@/lib/categories";

// Kakao Local API — category search. Strong for Korean POIs. Free (daily quota).
// Docs: https://developers.kakao.com/docs/latest/ko/local/dev-guide
const ENDPOINT = "https://dapi.kakao.com/v2/local/search/category.json";
const KEYWORD_ENDPOINT = "https://dapi.kakao.com/v2/local/search/keyword.json";

const CATEGORIES = [
  { code: "AT4", label: "관광명소" },
  { code: "CT1", label: "문화시설" },
] as const;

interface KakaoDoc {
  id: string;
  place_name: string;
  x: string; // longitude
  y: string; // latitude
  road_address_name?: string;
  address_name?: string;
  place_url?: string;
}

export async function fetchKakao(
  lat: number,
  lon: number,
  radiusM: number,
): Promise<Place[]> {
  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) return []; // not configured → silently skip

  const radius = Math.min(radiusM, 20_000); // Kakao max
  const out: Place[] = [];

  for (const cat of CATEGORIES) {
    const url = new URL(ENDPOINT);
    url.searchParams.set("category_group_code", cat.code);
    url.searchParams.set("x", String(lon));
    url.searchParams.set("y", String(lat));
    url.searchParams.set("radius", String(radius));
    url.searchParams.set("sort", "distance");
    url.searchParams.set("size", "15");

    const res = await fetch(url, {
      headers: { Authorization: `KakaoAK ${key}` },
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Kakao HTTP ${res.status}: ${body.slice(0, 200)}`);
    }

    const data = (await res.json()) as { documents?: KakaoDoc[] };
    for (const d of data.documents ?? []) {
      out.push({
        id: `kakao:${d.id}`,
        name: d.place_name,
        category: cat.label,
        group: kakaoGroup(cat.code),
        lat: Number(d.y),
        lon: Number(d.x),
        source: "kakao",
        address: d.road_address_name || d.address_name || undefined,
        url: d.place_url,
      });
    }
  }

  // Traditional markets: no category group code exists, so use a keyword search.
  const kwUrl = new URL(KEYWORD_ENDPOINT);
  kwUrl.searchParams.set("query", "전통시장");
  kwUrl.searchParams.set("x", String(lon));
  kwUrl.searchParams.set("y", String(lat));
  kwUrl.searchParams.set("radius", String(radius));
  kwUrl.searchParams.set("sort", "distance");
  kwUrl.searchParams.set("size", "15");

  const kwRes = await fetch(kwUrl, {
    headers: { Authorization: `KakaoAK ${key}` },
  });
  if (!kwRes.ok) {
    const body = await kwRes.text();
    throw new Error(`Kakao HTTP ${kwRes.status}: ${body.slice(0, 200)}`);
  }
  const kwData = (await kwRes.json()) as { documents?: KakaoDoc[] };
  for (const d of kwData.documents ?? []) {
    out.push({
      id: `kakao:${d.id}`,
      name: d.place_name,
      category: "전통시장",
      group: "market",
      lat: Number(d.y),
      lon: Number(d.x),
      source: "kakao",
      address: d.road_address_name || d.address_name || undefined,
      url: d.place_url,
    });
  }

  return out;
}
