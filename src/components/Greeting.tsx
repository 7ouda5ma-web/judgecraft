"use client";

import { useEffect, useState } from "react";

const LAST_KEY = "jc_welcome_last";
// Module state survives client-side navigation but resets on a real page load,
// so the welcome shows on every load and refresh, and never on a soft nav.
let shownThisLoad = false;

const STUDENT_MORNING = [(name: string) => `صباح الخير يا ${name}`];
const STUDENT_DAY = [
  (name: string) => `أهلاً بيك يا ${name}`,
  (name: string) => `يلا نبدأ يا ${name}`,
  (name: string) => `نوّرت يا ${name}، جاهز لمسألة؟`,
];
const STUDENT_NIGHT = [(name: string) => `مساء الخير يا ${name}`];

const GUEST_MORNING = ["صباح الخير، أهلاً بيك في JudgeCraft", "صباح الفل، ابدأ من المسائل"];
const GUEST_DAY = ["أهلاً بيك في JudgeCraft", "ابدأ التدريب من أول مسألة"];
const EN_MORNING = ["Good morning", "Morning — let's get started"];
const EN_DAY = ["Welcome back", "Ready for a problem?"];
const EN_NIGHT = ["Good evening", "Good to see you — take a problem"];

/** True when the visitor switched the interface to English. */
function englishMode(): boolean {
  try {
    // English is the default: only an explicit switch to Arabic turns it off.
    return window.localStorage.getItem("jc_lang") !== "ar";
  } catch {
    return false;
  }
}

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
 * Signed-in users and guests each get their own set of lines, with no role label, the
 * hour is read in the browser (Cairo time) so a cached page never shows the
 * wrong part of the day, and the banner slides away by itself.
 */
export default function Greeting({
  role,
  name,
  guestName,
  resume,
}: {
  role?: string;
  name?: string;
  guestName?: string;
  resume?: { label: string; kind: string } | null;
}) {
  const [text, setText] = useState("");
  const [visible, setVisible] = useState(false);
  const [asked, setAsked] = useState(false);
  const [typed, setTyped] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (shownThisLoad) return;
    shownThisLoad = true;

    const hour = Number(
      new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Cairo" }).format(new Date()),
    );

    // Same parts of the day as the guest card: morning until noon, evening
    // from 6pm, plain hello in between.
    const dayLines = hour >= 4 && hour < 12 ? STUDENT_MORNING : hour >= 18 || hour < 4 ? STUDENT_NIGHT : STUDENT_DAY;
    const english = englishMode();
    const enBucket = hour >= 4 && hour < 12 ? EN_MORNING : hour >= 18 || hour < 4 ? EN_NIGHT : EN_DAY;

    if (role) {
      const label = name?.trim() || "بطل";
      // A member who was somewhere gets the place they stopped at, so the card
      // picks up the thread instead of just saying hello.
      // The place is cut short on purpose: the card is one line, not a banner
      // that covers the header.
      const place = resume?.label ? resume.label.trim().slice(0, 42) : "";
      // The member's card greets by the same part of the day as the guest one:
      // morning until noon, evening from 6pm, plain hello in between.
      const lines = dayLines;
      setText(
        english
          ? place
            ? `${pickLine("student-en", enBucket)}, ${label} — you stopped at ${place}${resume && resume.label.trim().length > 42 ? "…" : ""}`
            : `${pickLine("student-en", enBucket)}, ${label}`
          : place
            ? `${pickLine("student", lines.map((line) => line(label)))} — كنت واقف عند ${place}${resume && resume.label.trim().length > 42 ? "…" : ""}`
            : pickLine("student", lines.map((line) => line(label))),
      );
    } else if (guestName?.trim()) {
      // A visitor who told us their name is greeted by it, exactly like a member.
      setText(
        english
          ? `${pickLine("guest-en", enBucket)}, ${guestName.trim()}`
          : pickLine("student", dayLines.map((line) => line(guestName.trim()))),
      );
    } else if (english) {
      setText(`${pickLine("guest-en", enBucket)}, welcome to JudgeCraft`);
    } else if (hour >= 4 && hour < 12) {
      setText(pickLine("morning", GUEST_MORNING));
    } else if (hour >= 12 && hour < 18) {
      setText(pickLine("day", GUEST_DAY));
    } else {
      setText(pickLine("night", GUEST_NIGHT));
    }

    const show = window.setTimeout(() => setVisible(true), 350);
    // With no name yet the banner stays put and asks for one instead of sliding away.
    const anonymous = !role && !guestName?.trim();
    const hide = anonymous ? 0 : window.setTimeout(() => setVisible(false), 4800);
    if (anonymous) setAsked(true);
    return () => {
      window.clearTimeout(show);
      if (hide) window.clearTimeout(hide);
    };
  }, [role, name, guestName, resume]);

  async function saveName() {
    const value = typed.trim();
    if (value.length < 2 || saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/guest/name", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: value }),
      });
      if (response.ok) {
        setText(englishMode() ? `Welcome, ${value}` : `أهلاً بيك يا ${value}`);
        setAsked(false);
        window.setTimeout(() => setVisible(false), 4000);
      }
    } catch {
      /* the banner simply stays */
    } finally {
      setSaving(false);
    }
  }

  if (!text) return null;

  // Asking for a name is a real step, not a passing hello: it sits in the page
  // flow above the header instead of floating over it, so the nav stays usable
  // on a phone. The hello itself keeps its short slide-in.
  const placement: React.CSSProperties = asked
    ? { position: "relative", margin: "10px auto" }
    // Out of the way of everything: a hello sits above the assistant button at
    // the bottom, so it never covers the header, the announcement or the page.
    : { position: "fixed", bottom: 92 };

  return (
    <div
      aria-live="polite"
      style={{
        ...placement,
        insetInline: 0,
        margin: "0 auto",
        width: "fit-content",
        maxWidth: "min(620px, calc(100vw - 32px))",
        whiteSpace: asked ? "normal" : "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        zIndex: 90,
        padding: "10px 18px",
        borderRadius: 14,
        background: "rgb(var(--surface-rgb) / 0.97)",
        border: "1px solid rgb(var(--accent-rgb) / 0.45)",
        boxShadow: "0 18px 44px -22px rgb(var(--accent-rgb) / 0.65)",
        color: "rgb(var(--text-rgb))",
        fontSize: 14,
        fontWeight: 700,
        pointerEvents: asked ? "auto" : "none",
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(-14px)",
        transition: "opacity 420ms ease, transform 420ms ease",
      }}
    >
      <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span>{text}</span>
        {asked ? (
          <>
            <input
              className="input"
              style={{ width: 150, padding: "4px 8px", fontSize: 13 }}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void saveName();
              }}
              placeholder="اسمك إيه؟"
              aria-label="اسمك عشان نرحب بيك"
              maxLength={40}
            />
            <button type="button" className="btn btn-sm btn-gold" onClick={() => void saveName()} disabled={saving}>
              {saving ? "…" : "تمام"}
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
