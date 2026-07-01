import type { NextRequest } from "next/server";
import { getNearbyPlaces } from "@/lib/sources";

// GET /api/nearby?lat=..&lon=..  → closest 10 places within 10km.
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
    // Return a larger candidate pool so the client can filter by category
    // instantly (without re-querying) and still show the closest 10 per filter.
    const result = await getNearbyPlaces(lat, lon, {
      radiusM: 10_000,
      limit: 50,
    });
    return Response.json(result);
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
