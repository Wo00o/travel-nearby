"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Circle,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Place } from "@/lib/types";
import { formatDistance } from "@/lib/distance";

// Custom numbered teardrop marker — avoids Leaflet's broken default icon paths.
function numberedIcon(n: number): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<div style="background:#ef4444;color:#fff;width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,.4);border:2px solid #fff"><span style="transform:rotate(-45deg);font-size:13px;font-weight:700">${n}</span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
}

const originIcon = L.divIcon({
  className: "",
  html: `<div style="background:#2563eb;width:18px;height:18px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px #2563eb"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

// Must match the search radius in /api/nearby.
const RADIUS_M = 10_000;

// Fit the map so the whole 10km search area is visible when the origin changes.
function FitToRadius({ lat, lon }: { lat: number; lon: number }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.latLng(lat, lon).toBounds(RADIUS_M * 2);
    map.fitBounds(bounds, { padding: [20, 20] });
  }, [lat, lon, map]);
  return null;
}

function ClickHandler({ onPick }: { onPick: (lat: number, lon: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

interface Props {
  origin: { lat: number; lon: number };
  places: Place[];
  onPick: (lat: number, lon: number) => void;
}

export default function MapView({ origin, places, onPick }: Props) {
  return (
    <MapContainer
      center={[origin.lat, origin.lon]}
      zoom={14}
      scrollWheelZoom
      className="h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitToRadius lat={origin.lat} lon={origin.lon} />
      <ClickHandler onPick={onPick} />

      {/* Light-shaded 10km search area around the picked location */}
      <Circle
        center={[origin.lat, origin.lon]}
        radius={RADIUS_M}
        pathOptions={{
          color: "#3b82f6",
          weight: 1,
          opacity: 0.4,
          fillColor: "#3b82f6",
          fillOpacity: 0.08,
        }}
      />

      <Marker position={[origin.lat, origin.lon]} icon={originIcon}>
        <Popup>설정한 위치</Popup>
      </Marker>

      {places.map((p, i) => (
        <Marker key={p.id} position={[p.lat, p.lon]} icon={numberedIcon(i + 1)}>
          <Popup>
            <b>
              {i + 1}. {p.name}
            </b>
            <br />
            {p.category} · {formatDistance(p.distanceM)}
            {p.address ? (
              <>
                <br />
                {p.address}
              </>
            ) : null}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
