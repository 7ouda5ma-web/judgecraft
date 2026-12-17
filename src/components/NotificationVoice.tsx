"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const FLAG = "jc_voice_on";
const LAST = "jc_voice_last";

/**
 * The browser refuses speech until the visitor has interacted with the page, so
 * the first notification can never speak on its own. One explicit "Enable
 * voice" press unlocks it and is remembered; from then on every new
 * notification is read out in English, and a soft tone stands in when speech is
 * unavailable.
 */
export default function NotificationVoice() {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const lastId = useRef<number>(0);

  const speak = useCallback((text: string) => {
    if (!text) return;
    const synth = window.speechSynthesis;
    if (!synth) return;
    const say = new SpeechSynthesisUtterance(text);
    say.lang = "en-US";
    say.rate = 0.98;
    say.pitch = 1;
    const voice = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith("en"));
    if (voice) say.voice = voice;
    synth.cancel();
    synth.speak(say);
  }, []);

  /** A short two-note tone, for when the device has no English voice at all. */
  const chime = useCallback(() => {
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.value = 0.05;
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      setTimeout(() => {
        osc.frequency.value = 1180;
        setTimeout(() => {
          osc.stop();
          ctx.close();
        }, 140);
      }, 160);
    } catch {
      /* no audio available */
    }
  }, []);

  const announce = useCallback(
    (text: string) => {
      if (!("speechSynthesis" in window)) {
        chime();
        return;
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-US";
      utter.onerror = () => chime();
      speak(text);
    },
    [chime, speak],
  );

  const enable = useCallback(() => {
    setEnabled(true);
    try {
      window.localStorage.setItem(FLAG, "1");
    } catch {
      /* private mode: the choice lasts this page only */
    }
    // This press is the user gesture the browser wants before it allows speech.
    announce("Notifications voice is on");
  }, [announce]);

  useEffect(() => {
    try {
      setEnabled(window.localStorage.getItem(FLAG) === "1");
      lastId.current = Number(window.localStorage.getItem(LAST) ?? "0") || 0;
    } catch {
      /* ignore */
    }
    setReady(true);
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
  }, []);

  useEffect(() => {
    if (!ready || !enabled) return;
    let stopped = false;

    const tick = async () => {
      try {
        const response = await fetch("/api/notifications/feed", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { items?: { id: number; title: string }[] };
        const items = data.items ?? [];
        if (items.length === 0) return;
        const newest = items[0].id;
        if (lastId.current === 0) {
          lastId.current = newest;
          try {
            window.localStorage.setItem(LAST, String(newest));
          } catch {
            /* ignore */
          }
          return;
        }
        if (newest > lastId.current && !stopped) {
          const fresh = items.filter((item) => item.id > lastId.current).slice(0, 3);
          lastId.current = newest;
          try {
            window.localStorage.setItem(LAST, String(newest));
          } catch {
            /* ignore */
          }
          for (const item of fresh.reverse()) announce(item.title);
        }
      } catch {
        /* offline for a moment */
      }
    };

    void tick();
    const timer = window.setInterval(tick, 20_000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [announce, enabled, ready]);

  if (!ready) return null;

  return (
    <button
      type="button"
      className={`icon-btn voice-btn${enabled ? " is-on" : ""}`}
      onClick={enable}
      aria-pressed={enabled}
      aria-label={enabled ? "الصوت شغال" : "فعّل الصوت"}
      title={enabled ? "الصوت شغال — هيتكلم مع كل إشعار" : "فعّل الصوت"}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <path d="M4 9v6h3l5 4V5L7 9H4z" />
        {enabled ? <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12" /> : <path d="M16 9l5 6M21 9l-5 6" />}
      </svg>
    </button>
  );
}
