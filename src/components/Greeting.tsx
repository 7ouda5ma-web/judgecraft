"use client";

import { useEffect, useState } from "react";

const SEEN_KEY = "jc_welcome_seen";

/**
 * The welcome banner: it shows once per visit on whatever page the visitor
 * lands on, greets them by Cairo time, and slides away by itself. The hour is
 * read in the browser so a cached page never shows the wrong part of the day,
 * and the visit flag lives in sessionStorage so moving between pages does not
 * bring it back.
 */
export default function Greeting({ name }: { name?: string }) {
  const [text, setText] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(SEEN_KEY) === "1") return;
      window.sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* private mode can refuse storage; the banner still shows */
    }
    const hour = Number(
      new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Cairo" }).format(new Date()),
    );
    const who = name ? ` يا ${name}` : "";
    if (hour >= 4 && hour < 12) setText(`صباح الخير${who}، أهلاً بيك في JudgeCraft`);
    else if (hour >= 12 && hour < 18) setText(`أهلاً بيك في JudgeCraft${who}`);
    else setText(`مساء الخير${who}، أهلاً بيك في JudgeCraft`);
    const show = window.setTimeout(() => setVisible(true), 350);
    const hide = window.setTimeout(() => setVisible(false), 4800);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [name]);

  if (!text) return null;

  return (
    <div
      aria-live="polite"
      style={{
        position: "fixed",
        insetInline: 0,
        top: 16,
        margin: "0 auto",
        width: "fit-content",
        maxWidth: "calc(100vw - 32px)",
        zIndex: 90,
        padding: "10px 18px",
        borderRadius: 14,
        background: "rgb(var(--surface-rgb) / 0.97)",
        border: "1px solid rgb(var(--accent-rgb) / 0.45)",
        boxShadow: "0 18px 44px -22px rgb(var(--accent-rgb) / 0.65)",
        color: "rgb(var(--text-rgb))",
        fontSize: 14,
        fontWeight: 700,
        pointerEvents: "none",
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(-14px)",
        transition: "opacity 420ms ease, transform 420ms ease",
      }}
    >
      {text}
    </div>
  );
}
