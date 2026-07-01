"use client";

import type { Place } from "@/lib/types";
import { estimateWalkMinutes, formatDistance, formatWalkTime } from "@/lib/distance";
import { groupMeta } from "@/lib/categories";
import { estimateTaxiFareKRW, formatKRW, isInKorea } from "@/lib/taxi";

const SOURCE_BADGE: Record<string, { label: string; cls: string }> = {
  google: { label: "Google", cls: "bg-emerald-100 text-emerald-700" },
  kakao: { label: "카카오", cls: "bg-yellow-100 text-yellow-800" },
  osm: { label: "OSM", cls: "bg-sky-100 text-sky-700" },
};

export default function PlaceList({ places }: { places: Place[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {places.map((p, i) => {
        const badge = SOURCE_BADGE[p.source];
        return (
          <li
            key={p.id}
            className="flex gap-3 rounded-xl border border-zinc-200 bg-white p-3 shadow-sm transition hover:border-zinc-300 hover:shadow"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-500 text-sm font-bold text-white">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-semibold text-zinc-900">
                  {p.name}
                </h3>
                {p.rating != null && (
                  <span className="shrink-0 text-xs text-amber-600">
                    ★ {p.rating.toFixed(1)}
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
                <span className="font-medium text-red-600">
                  {formatDistance(p.distanceM)}
                </span>
                {p.distanceM != null && (
                  <>
                    <span>·</span>
                    <span>🚶 {formatWalkTime(estimateWalkMinutes(p.distanceM))}</span>
                  </>
                )}
                <span>·</span>
                <span>
                  {groupMeta(p.group).emoji} {p.category}
                </span>
                {badge && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                )}
              </div>
              {p.address && (
                <p className="mt-1 truncate text-xs text-zinc-400">
                  {p.address}
                </p>
              )}
              {p.distanceM != null && isInKorea(p.lat, p.lon) && (
                <p className="mt-1 text-xs text-zinc-600">
                  🚕 예상 택시요금 약{" "}
                  <span className="font-medium">
                    {formatKRW(estimateTaxiFareKRW(p.distanceM))}
                  </span>
                </p>
              )}
              {p.url && (
                <a
                  href={p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block text-xs font-medium text-blue-600 hover:underline"
                >
                  상세보기 →
                </a>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
