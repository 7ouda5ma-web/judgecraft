"use client";

import { useEffect } from "react";

/**
 * After a filter is applied the page lands with the results already in view, so
 * nobody has to scroll down looking for what they just asked for.
 */
export default function ScrollToResults({ id }: { id: string }) {
  useEffect(() => {
    const target = document.getElementById(id);
    if (!target) return;
    const timer = window.setTimeout(() => {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [id]);
  return null;
}
