"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { META_PIXEL_ID, pageView } from "@/lib/metaPixel";

/**
 * Client-side Meta Pixel SPA navigator.
 *
 * The Meta Pixel base code (queue stub + fbq init + initial PageView) is
 * installed as a synchronous inline <script> in the root layout (layout.tsx).
 * That script runs before React hydration, so window.fbq is defined as a
 * queuing stub before any useEffect can fire anywhere in the app.
 *
 * This component's sole responsibility is to fire PageView on every
 * client-side route change that happens after the initial load.
 * It deliberately skips its first render to avoid duplicating the PageView
 * that the layout script already fired on initial load.
 */
export function MetaPixel() {
  const pathname = usePathname();
  const firstRun = useRef(true);
  const lastFired = useRef<string | null>(null);

  useEffect(() => {
    // Skip the very first run: the inline layout script already fired PageView
    // for the initial page load. Only fire for subsequent SPA navigations.
    if (firstRun.current) {
      firstRun.current = false;
      lastFired.current = pathname;
      return;
    }
    // Guard against React StrictMode double-invoke and same-route re-renders.
    if (lastFired.current === pathname) return;
    lastFired.current = pathname;
    pageView();
  }, [pathname]);

  if (!META_PIXEL_ID) return null;

  // noscript fallback for non-JavaScript visitors.
  return (
    <noscript>
      <img
        height="1"
        width="1"
        style={{ display: "none" }}
        src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
        alt=""
      />
    </noscript>
  );
}
