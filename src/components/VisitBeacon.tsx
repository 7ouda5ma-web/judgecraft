"use client";

import { useEffect } from "react";

/**
 * Records one page view for the «الطلاب والزائرين» tab. It runs in the browser,
 * so it also covers pages that are served from a static render, and it is a
 * single fire-and-forget request: nothing on the page waits for it.
 */
const seen = new Set<string>();

export default function VisitBeacon() {
  useEffect(() => {
    const path = `${window.location.pathname}${window.location.search}`;
    if (path.startsWith("/ops-") || path.startsWith("/api/")) return;
    const key = `${path}:${Math.floor(Date.now() / 20000)}`;
    if (seen.has(key)) return;
    seen.add(key);
    void fetch("/api/visits", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path }),
      keepalive: true,
    }).catch(() => undefined);
  }, []);
  return null;
}
