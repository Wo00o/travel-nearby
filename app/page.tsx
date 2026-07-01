"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import PlaceList from "@/components/PlaceList";
import type { Place } from "@/lib/types";
import { GROUPS, type PlaceGroup } from "@/lib/categories";

// Leaflet touches `window`, so the map is client-only.
const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-sm text-zinc-400">
      지도 로딩 중…
    </div>
  ),
});

interface Origin {
  lat: number;
  lon: number;
  label?: string;
}

interface GeoCandidate {
  lat: number;
  lon: number;
  label: string;
  address?: string;
  source: string;
}

interface UsageStatus {
  used: number;
  limit: number;
  remaining: number;
  percent: number;
  warn: boolean;
  googleDisabled: boolean;
  month: string;
}

interface WeatherData {
  tempC: number;
  description: string;
  emoji: string;
  humidity?: number;
  wind?: number;
}

type Filter = PlaceGroup | "all";

const DISPLAY_LIMIT = 10;

export default function Home() {
  const [query, setQuery] = useState("");
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [pool, setPool] = useState<Place[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [candidates, setCandidates] = useState<GeoCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [usage, setUsage] = useState<UsageStatus | null>(null);
  const [showUsageAlert, setShowUsageAlert] = useState(false);
  const [weather, setWeather] = useState<WeatherData | null>(null);

  const fetchWeather = useCallback(async (lat: number, lon: number) => {
    setWeather(null);
    try {
      const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
      if (!res.ok) return;
      setWeather(await res.json());
    } catch {
      // weather is best-effort
    }
  }, []);

  const refreshUsage = useCallback(async () => {
    try {
      const res = await fetch("/api/usage");
      if (!res.ok) return;
      const u: UsageStatus = await res.json();
      setUsage(u);
      // Pop the alert as soon as we enter the warning zone or hit the limit.
      if (u.warn || u.googleDisabled) setShowUsageAlert(true);
    } catch {
      // ignore — usage indicator is best-effort
    }
  }, []);

  useEffect(() => {
    refreshUsage();
  }, [refreshUsage]);

  // Count candidates per group (over the whole in-radius pool).
  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of pool) counts[p.group] = (counts[p.group] ?? 0) + 1;
    return counts;
  }, [pool]);

  // Closest 10 of the selected group (or overall).
  const displayed = useMemo(() => {
    const filtered =
      filter === "all" ? pool : pool.filter((p) => p.group === filter);
    return filtered.slice(0, DISPLAY_LIMIT);
  }, [pool, filter]);

  const runNearby = useCallback(
    async (lat: number, lon: number, label?: string) => {
      setLoading(true);
      setError(null);
      setFilter("all");
      setCandidates([]);
      setOrigin({ lat, lon, label });
      fetchWeather(lat, lon); // fire in parallel, independent of nearby results
      try {
        const res = await fetch(`/api/nearby?lat=${lat}&lon=${lon}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "검색에 실패했습니다.");
        setPool(data.places);
        setSources(data.sourcesUsed || []);
        if (data.places.length === 0) {
          setError("반경 10km 내에 추천할 장소를 찾지 못했어요.");
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setPool([]);
      } finally {
        setLoading(false);
        refreshUsage();
      }
    },
    [refreshUsage, fetchWeather],
  );

  const handleSearch = useCallback(async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setCandidates([]);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "위치를 찾지 못했습니다.");
      refreshUsage(); // geocode may have consumed a Google call
      const found: GeoCandidate[] = data.candidates ?? [];
      const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "");
      const exact = found.filter((c) => norm(c.label) === norm(query));

      if (found.length === 0) {
        throw new Error("위치를 찾지 못했습니다.");
      } else if (found.length === 1) {
        await runNearby(found[0].lat, found[0].lon, found[0].label);
      } else if (exact.length === 1) {
        // Clear winner (e.g. "경복궁") → skip the picker.
        await runNearby(exact[0].lat, exact[0].lon, exact[0].label);
      } else {
        // Ambiguous (e.g. "카이로 힐튼") → let the user pick which place they meant.
        setCandidates(found);
        setLoading(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setLoading(false);
    }
  }, [query, runNearby, refreshUsage]);

  const pickCandidate = useCallback(
    (c: GeoCandidate) => {
      setCandidates([]);
      runNearby(c.lat, c.lon, c.label);
    },
    [runNearby],
  );

  const handleGps = useCallback(() => {
    if (!navigator.geolocation) {
      setError("이 브라우저는 위치 기능을 지원하지 않아요.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        runNearby(pos.coords.latitude, pos.coords.longitude, "현재 위치"),
      () => {
        setError("위치 권한을 허용해 주세요.");
        setLoading(false);
      },
    );
  }, [runNearby]);

  // Filter chips: 전체 + every group that has at least one candidate.
  const chips: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: "전체", count: pool.length },
    ...GROUPS.filter((g) => (groupCounts[g.key] ?? 0) > 0).map((g) => ({
      key: g.key as Filter,
      label: `${g.emoji} ${g.label}`,
      count: groupCounts[g.key],
    })),
  ];

  return (
    <div className="flex flex-1 flex-col bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-zinc-900">P는 피곤해 🫠</h1>
              <p className="mt-1 text-sm font-medium text-zinc-600 italic">
                귀찮음은 10km 앞에서 멈추니까
              </p>
              <p className="mt-0.5 text-sm text-zinc-500">
                위치를 입력하면 반경 10km 안에서 가까운 순으로 10곳을 추천해요.
              </p>

              {usage && (
                <p
                  className={`mt-1 text-xs ${
                    usage.googleDisabled
                      ? "text-red-600"
                      : usage.warn
                        ? "text-amber-600"
                        : "text-zinc-400"
                  }`}
                >
                  Google 무료 사용량 {usage.used}/{usage.limit} ({usage.percent}
                  %)
                  {usage.googleDisabled && " · 한도 도달 → 무료 데이터만 사용 중"}
                </p>
              )}
            </div>

            {/* Weather at the picked location (top-right) */}
            {weather && (
              <div className="shrink-0 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-right">
                <div className="flex items-center justify-end gap-1.5">
                  <span className="text-2xl leading-none">{weather.emoji}</span>
                  <span className="text-2xl font-bold leading-none text-zinc-900">
                    {weather.tempC}°
                  </span>
                </div>
                <div className="mt-1 text-xs text-zinc-500">
                  {weather.description}
                </div>
                {(weather.humidity != null || weather.wind != null) && (
                  <div className="text-[11px] text-zinc-400">
                    습도 {weather.humidity}% · 바람 {weather.wind}m/s
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="숙소 이름이나 주소 (예: 신라스테이 제주, 경주 황리단길)"
              className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
            <button
              onClick={handleSearch}
              disabled={loading}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "찾는 중…" : "추천 받기"}
            </button>
            <button
              onClick={handleGps}
              disabled={loading}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50"
            >
              📍 현재 위치
            </button>
          </div>

          {origin?.label && (
            <p className="mt-2 text-xs text-zinc-500">
              기준 위치: <span className="font-medium">{origin.label}</span>
              {sources.length > 0 && (
                <span className="ml-2 text-zinc-400">
                  (데이터: {sources.join(", ")})
                </span>
              )}
            </p>
          )}
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

          {/* Disambiguation: multiple matches for the query */}
          {candidates.length > 0 && (
            <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
              <p className="mb-2 text-sm font-medium text-blue-900">
                여러 곳이 검색됐어요. 어디를 기준으로 추천할까요?
              </p>
              <ul className="flex flex-col gap-1.5">
                {candidates.map((c, i) => (
                  <li key={`${c.lat},${c.lon},${i}`}>
                    <button
                      onClick={() => pickCandidate(c)}
                      className="w-full rounded-md border border-blue-200 bg-white px-3 py-2 text-left transition hover:border-blue-400 hover:bg-blue-100/60"
                    >
                      <span className="text-sm font-medium text-zinc-900">
                        {c.label}
                      </span>
                      {c.address && (
                        <span className="mt-0.5 block text-xs text-zinc-500">
                          {c.address}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Category filter chips */}
          {pool.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {chips.map((c) => {
                const active = filter === c.key;
                return (
                  <button
                    key={c.key}
                    onClick={() => setFilter(c.key)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400"
                    }`}
                  >
                    {c.label}
                    <span
                      className={`ml-1 ${active ? "text-blue-100" : "text-zinc-400"}`}
                    >
                      {c.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-4 px-4 py-4 lg:grid-cols-[380px_1fr]">
        {/* List */}
        <section className="order-2 lg:order-1">
          {displayed.length > 0 ? (
            <PlaceList places={displayed} />
          ) : (
            <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-400">
              {loading
                ? "주변 장소를 불러오는 중…"
                : pool.length > 0
                  ? "이 카테고리에는 추천 장소가 없어요."
                  : "위치를 입력하고 추천을 받아보세요."}
            </div>
          )}
        </section>

        {/* Map */}
        <section className="order-1 h-[45vh] overflow-hidden rounded-xl border border-zinc-200 lg:order-2 lg:h-[calc(100vh-180px)] lg:sticky lg:top-4">
          {origin ? (
            <MapView
              origin={origin}
              places={displayed}
              onPick={(la, lo) => runNearby(la, lo, "지도에서 선택한 위치")}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-zinc-400">
              위치를 설정하면 지도가 표시돼요.
            </div>
          )}
        </section>
      </main>

      {/* Free-tier alert */}
      {showUsageAlert && usage && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-bold text-zinc-900">
              {usage.googleDisabled
                ? "⛔ 무료 한도에 도달했어요"
                : "⚠️ 무료 한도가 얼마 안 남았어요"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-zinc-600">
              {usage.googleDisabled ? (
                <>
                  이번 달 Google 무료 한도({usage.limit}회)를 모두 사용했어요.
                  지금부터는 <b>요금이 발생하지 않도록</b> Google을 끄고 무료
                  데이터(OSM·카카오)로만 추천합니다. 다음 달에 자동
                  초기화돼요.
                </>
              ) : (
                <>
                  Google 무료 한도의 <b>{usage.percent}%</b>를 사용했어요 (
                  {usage.used}/{usage.limit}회). 한도에 도달하면 요금이 발생하지
                  않도록 자동으로 무료 데이터만 사용하도록 전환됩니다.
                </>
              )}
            </p>
            <button
              onClick={() => setShowUsageAlert(false)}
              className="mt-4 w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
