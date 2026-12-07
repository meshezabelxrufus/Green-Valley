"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, Polygon, TileLayer, Tooltip, useMap } from "react-leaflet";
import { useEffect } from "react";
import type { LandParcel } from "@/lib/types";
import { LAND_STATUS, LAND_STATUS_ORDER, ORDINAL_BLUE } from "@/lib/status";
import { fmtArea } from "@/lib/format";

export const stageColor = (s: LandParcel["status"]) => ORDINAL_BLUE[Math.min(LAND_STATUS_ORDER.indexOf(s) + 1, ORDINAL_BLUE.length - 1)];

function Fit({ parcels }: { parcels: LandParcel[] }) {
  const map = useMap();
  useEffect(() => {
    const pts = parcels.flatMap((p) => p.polygon);
    if (pts.length) map.fitBounds(pts, { padding: [24, 24], maxZoom: 17 });
  }, [map, parcels]);
  return null;
}

export default function LandMap({ parcels, selectedId, onSelect, height = 520 }: { parcels: LandParcel[]; selectedId?: string; onSelect?: (id: string) => void; height?: number }) {
  return (
    <div style={{ height }} className="overflow-hidden rounded-xl border">
      <MapContainer center={parcels[0]?.polygon[0] ?? [31.39, 74.26]} zoom={14} scrollWheelZoom className="size-full" attributionControl>
        <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Fit parcels={parcels} />
        {parcels.map((p) => {
          const c = stageColor(p.status);
          const sel = p.id === selectedId;
          return (
            <Polygon key={p.id} positions={p.polygon} pathOptions={{ color: sel ? "#0b3d2e" : c, weight: sel ? 3 : 1.5, fillColor: c, fillOpacity: sel ? 0.75 : 0.5 }} eventHandlers={{ click: () => onSelect?.(p.id) }}>
              <Tooltip sticky>
                <div className="text-xs"><b>{p.code}</b> · Khasra {p.khasraNo}<br />{p.mauza} · {fmtArea(p.areaKanal, p.areaMarla)}<br />{LAND_STATUS[p.status].label}</div>
              </Tooltip>
            </Polygon>
          );
        })}
      </MapContainer>
    </div>
  );
}
