import type { NextRequest } from "next/server";
import { describeWeather } from "@/lib/weather";

// GET /api/weather?lat=..&lon=..  → current weather at that point.
// Uses Open-Meteo: free, no API key, no quota worries.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const lat = Number(sp.get("lat"));
  const lon = Number(sp.get("lon"));

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return Response.json(
      { error: "lat, lon 좌표가 필요합니다." },
      { status: 400 },
    );
  }

  try {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", String(lat));
    url.searchParams.set("longitude", String(lon));
    url.searchParams.set(
      "current",
      "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m",
    );
    url.searchParams.set("wind_speed_unit", "ms");
    url.searchParams.set("timezone", "auto");

    const res = await fetch(url);
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);

    const data = await res.json();
    const c = data.current;
    const { description, emoji } = describeWeather(c.weather_code);

    return Response.json({
      tempC: Math.round(c.temperature_2m),
      description,
      emoji,
      humidity: c.relative_humidity_2m,
      wind: Math.round(c.wind_speed_10m),
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
