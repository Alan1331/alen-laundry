"use client";

import { useCallback, useEffect, useState } from "react";

export type Fix = { lat: number; lng: number; accuracyM: number };

export type GpsState =
  | { status: "locating" }
  | { status: "ok"; fix: Fix }
  | { status: "denied" | "unavailable" | "timeout" };

/** Asks the device for its location on mount, and again whenever `retry` is called. */
export function useLocation() {
  const [gps, setGps] = useState<GpsState>({ status: "locating" });

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setTimeout(() => setGps({ status: "unavailable" }), 0);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        setGps({
          status: "ok",
          fix: { lat: position.coords.latitude, lng: position.coords.longitude, accuracyM: position.coords.accuracy },
        }),
      (error) =>
        setGps({
          status:
            error.code === error.PERMISSION_DENIED ? "denied" : error.code === error.TIMEOUT ? "timeout" : "unavailable",
        }),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  const retry = useCallback(() => {
    setGps({ status: "locating" });
    locate();
  }, [locate]);

  return { gps, retry };
}
