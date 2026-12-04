"use client";

import { useEffect, useRef, useState } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";

export type DeliveryMapPoint = {
  id: string;
  kind: "order" | "staff";
  latitude: number;
  longitude: number;
  title: string;
  details?: string;
};

export function DeliveryMap({ points, label }: { points: DeliveryMapPoint[]; label: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const didFitBounds = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");

  useEffect(() => {
    let disposed = false;
    void import("leaflet").then((leaflet) => {
      if (disposed || !containerRef.current) return;
      const map = leaflet.map(containerRef.current, { scrollWheelZoom: false }).setView([23.8103, 90.4125], 7);
      const tiles = leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      });
      tiles.on("tileerror", () => {
        if (!disposed) setMapError("Map tiles could not be loaded. Check your connection and try again.");
      });
      tiles.addTo(map);
      mapRef.current = map;
      layerRef.current = leaflet.layerGroup().addTo(map);
      leafletRef.current = leaflet;
      setMapReady(true);
      window.setTimeout(() => map.invalidateSize(), 0);
    }).catch((reason: unknown) => {
      if (!disposed) setMapError(reason instanceof Error ? reason.message : "The map could not be loaded.");
    });
    return () => {
      disposed = true;
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
      leafletRef.current = null;
    };
  }, []);

  useEffect(() => {
    const leaflet = leafletRef.current;
    const layer = layerRef.current;
    const map = mapRef.current;
    if (!mapReady || !leaflet || !layer || !map) return;

    layer.clearLayers();
    const bounds = leaflet.latLngBounds([]);
    for (const point of points) {
      if (!Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) continue;
      const marker = leaflet.circleMarker([point.latitude, point.longitude], {
        radius: point.kind === "staff" ? 9 : 8,
        color: "#ffffff",
        weight: 2,
        fillColor: point.kind === "staff" ? "#087f5b" : "#d9480f",
        fillOpacity: 0.95,
      }).addTo(layer);
      const popup = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = point.title;
      popup.append(title);
      if (point.details) {
        const details = document.createElement("div");
        details.textContent = point.details;
        popup.append(details);
      }
      marker.bindPopup(popup);
      bounds.extend([point.latitude, point.longitude]);
    }

    if (points.length > 0 && bounds.isValid() && (!didFitBounds.current || !map.getBounds().contains(bounds))) {
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
      didFitBounds.current = true;
    }
  }, [mapReady, points]);

  return <>
    <div className="delivery-map" role="region" aria-label={label} ref={containerRef} />
    {mapError && <p className="delivery-tracking-warning" role="status">{mapError}</p>}
  </>;
}
