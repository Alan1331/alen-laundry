"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { FREE_RADIUS_M, LAUNDRY_LOCATION, MAX_RADIUS_M, type LatLng } from "@/lib/geo";

type Position = LatLng & { accuracyM: number };

const laundry: L.LatLngExpression = [LAUNDRY_LOCATION.lat, LAUNDRY_LOCATION.lng];

/** Laundry pin, the 5 km free zone, the 10 km limit, and the customer's own position. */
export default function ZoneMap({ position }: { position: Position | null }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const userLayer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!container.current) return;
    const map = L.map(container.current, { scrollWheelZoom: false, zoomSnap: 0.25 });
    mapRef.current = map;

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    L.circle(laundry, { radius: FREE_RADIUS_M, color: "#17794f", weight: 2, fillOpacity: 0.1 })
      .bindTooltip("Gratis ≤ 5 km", { sticky: true })
      .addTo(map);
    const limit = L.circle(laundry, {
      radius: MAX_RADIUS_M,
      color: "#9a5b00",
      weight: 2,
      dashArray: "6 6",
      fillOpacity: 0.04,
    })
      .bindTooltip("Batas layanan 10 km", { sticky: true })
      .addTo(map);

    L.marker(laundry, {
      icon: L.divIcon({
        className: "",
        html: '<div style="width:18px;height:18px;border-radius:5px;background:#2c46d6;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      }),
      keyboard: false,
    })
      .bindTooltip("Alen Laundry", { permanent: true, direction: "top", offset: [0, -8] })
      .addTo(map);

    // Leaflet can't fit bounds until the map has some view.
    map.setView(laundry, 11);
    map.fitBounds(limit.getBounds(), { padding: [8, 8] });
    userLayer.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      userLayer.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = userLayer.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (!position) return;

    const here: L.LatLngExpression = [position.lat, position.lng];
    L.circle(here, { radius: position.accuracyM, color: "#1a2038", weight: 1, fillOpacity: 0.1 }).addTo(layer);
    L.circleMarker(here, { radius: 8, color: "#fff", weight: 3, fillColor: "#1a2038", fillOpacity: 1 })
      .bindTooltip("Lokasimu", { permanent: true, direction: "bottom", offset: [0, 6] })
      .addTo(layer);

    const bounds = L.latLng(laundry).toBounds(MAX_RADIUS_M * 2).extend(here);
    map.fitBounds(bounds, { padding: [16, 16] });
  }, [position]);

  return <div ref={container} className="h-72 w-full" />;
}
