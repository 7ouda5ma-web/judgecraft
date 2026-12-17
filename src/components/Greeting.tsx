"use client";

import { useEffect, useState } from "react";

/**
 * A quiet greeting that follows Cairo time. It renders in the browser so a cached
 * page never shows the wrong part of the day, and adds the visitor's name when
 * the page knows who is signed in.
 */
export default function Greeting({ name }: { name?: string }) {
  const [text, setText] = useState("");

  useEffect(() => {
    const hour = Number(
      new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Cairo" }).format(new Date()),
    );
    const who = name ? ` يا ${name}` : "";
    if (hour >= 4 && hour < 12) setText(`صباح الخير${who}، أهلاً بيك في JudgeCraft`);
    else if (hour >= 12 && hour < 18) setText(`أهلاً بيك في JudgeCraft${who}`);
    else setText(`مساء الخير${who}، أهلاً بيك في JudgeCraft`);
  }, [name]);

  if (!text) return null;
  return <p className="tiny muted greeting" style={{ margin: "0 0 6px" }}>{text}</p>;
}
