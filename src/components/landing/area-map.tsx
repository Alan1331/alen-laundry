"use client";

import dynamic from "next/dynamic";

// Leaflet needs `window`, so the map only loads in the browser.
const ZoneMap = dynamic(() => import("@/components/zone-map"), {
  ssr: false,
  loading: () => <div className="h-72 w-full animate-pulse bg-brand-wash" />,
});

/** The delivery zones with no customer position, for visitors who are only looking. */
export function AreaMap() {
  return (
    <div className="isolate overflow-hidden rounded-2xl border border-line">
      <ZoneMap position={null} />
    </div>
  );
}
