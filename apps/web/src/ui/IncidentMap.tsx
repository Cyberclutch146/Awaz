"use client";
import type { Report } from "@awaz/shared";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { useLang } from "../state/Lang";

type Props = { location: Report["location"]; className?: string };

/** Leaflet with OpenStreetMap tiles. Loaded in the browser only; the address and figures under it do not wait for it. */
export function IncidentMap({ location: { lat, lon, accuracy_m }, className = "h-64" }: Props) {
  const { t } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    if (lat === null || lon === null) return;
    let gone = false;
    let remove = () => {};
    import("leaflet").then(({ default: L }) => {
      if (gone || !box.current) return;
      const css = getComputedStyle(document.documentElement);
      const token = (name: string) => css.getPropertyValue(name).trim();
      const map = L.map(box.current, { scrollWheelZoom: false }).setView([lat, lon], 17);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      const ink = token("--sign");
      if (accuracy_m) L.circle([lat, lon], { radius: accuracy_m, color: ink, weight: 2, fillColor: ink, fillOpacity: 0.15 }).addTo(map);
      L.circleMarker([lat, lon], { radius: 9, color: ink, weight: 4, fillColor: token("--lamp"), fillOpacity: 1 }).addTo(map);
      setState("ready");
      remove = () => map.remove();
    }).catch(() => {
      if (!gone) setState("failed");
    });
    return () => {
      gone = true;
      remove();
    };
  }, [lat, lon, accuracy_m]);

  if (lat === null || lon === null) return null;
  return (
    <div className={`relative overflow-hidden rounded-card bg-raised ${className}`}>
      <div ref={box} role="img" aria-label={t("web.mapLabel")} className="h-full w-full" />
      {state !== "ready" && <p className="absolute inset-0 flex items-center justify-center font-semibold text-secondary">{t(state === "failed" ? "web.mapFailed" : "web.mapLoading")}</p>}
    </div>
  );
}
