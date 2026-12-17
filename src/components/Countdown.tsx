"use client";

import { useEffect, useState } from "react";

/** Live remaining time for a contest window, computed in the visitor's browser. */
export default function Countdown({ target, label }: { target: number; label: string }) {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, target - Date.now()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [target]);

  if (left === null) return <span className="chip tiny">{label}</span>;
  const seconds = Math.floor(left / 1000);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const text =
    days > 0
      ? `${days} يوم و${hours} ساعة`
      : hours > 0
        ? `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
        : `${minutes}:${String(secs).padStart(2, "0")}`;
  return (
    <span className="chip chip-gold tiny" dir="ltr">
      {label} {left === 0 ? "انتهى" : text}
    </span>
  );
}
