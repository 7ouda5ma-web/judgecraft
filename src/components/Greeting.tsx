"use client";

import { useEffect, useState } from "react";

const SEEN_KEY = "jc_welcome_seen";
const LAST_KEY = "jc_welcome_last";

const ADMIN_LINES = [
  "يوه يوه يوه، أهلاً بيك يا أدمن",
  "نوّرت اللوحة يا أدمن",
  "أهلاً يا زعيم، الدنيا مستنياك",
  "جاهز نبني حاجة النهاردة يا أدمن؟",
  "أهلاً بيك يا أدمن، كل حاجة تحت السيطرة",
];

const STUDENT_LINES = [
  (name: string) => `أهلاً بيك يا ${name}`,
  (name: string) => `يلا نبدأ يا ${name}`,
  (name: string) => `نوّرت يا ${name}، جاهز لمسألة؟`,
  (name: string) => `وحشتنا يا ${name}`,
];

const GUEST_MORNING = ["صباح الخير، أهلاً بيك في JudgeCraft", "صباح الفل، ابدأ من المسائل"];
const GUEST_DAY = ["أهلاً بيك في JudgeCraft", "ابدأ التدريب من أول مسألة"];
const GUEST_NIGHT = ["مساء الخير، أهلاً بيك في JudgeCraft", "نوّرت، خد مسألة وشوف مستواك"];

/** One line at random, never the same one twice in a row. */
function pickLine(bucket: string, lines: string[]): string {
  let last = -1;
  try {
    last = Number(window.localStorage.getItem(`${LAST_KEY}:${bucket}`) ?? "-1");
  } catch {
    /* private mode can refuse storage */
  }
  let index = Math.floor(Math.random() * lines.length);
  if (lines.length > 1 && index === last) index = (index + 1 + Math.floor(Math.random() * (lines.length - 1))) % lines.length;
  try {
    window.localStorage.setItem(`${LAST_KEY}:${bucket}`, String(index));
  } catch {
    /* ignore */
  }
  return lines[index];
}

/**
 * The welcome banner: once per visit, on whatever page the visitor lands on.
 * Admins, signed-in students and guests each get their own set of lines, the
 * hour is read in the browser (Cairo time) so a cached page never shows the
 * wrong part of the day, and the banner slides away by itself.
 */
export default function Greeting({ role, name }: { role?: string; name?: string }) {
  const [text, setText] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(SEEN_KEY) === "1") return;
      window.sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* the banner still shows without storage */
    }

    const hour = Number(
      new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Cairo" }).format(new Date()),
    );

    if (role === "owner") {
      setText(pickLine("admin", ADMIN_LINES));
    } else if (role) {
      const label = name?.trim() || "بطل";
      setText(pickLine("student", STUDENT_LINES.map((line) => line(label))));
    } else if (hour >= 4 && hour < 12) {
      setText(pickLine("morning", GUEST_MORNING));
    } else if (hour >= 12 && hour < 18) {
      setText(pickLine("day", GUEST_DAY));
    } else {
      setText(pickLine("night", GUEST_NIGHT));
    }

    const show = window.setTimeout(() => setVisible(true), 350);
    const hide = window.setTimeout(() => setVisible(false), 4800);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [role, name]);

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
