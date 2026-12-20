"use client";

import { useCallback, useEffect, useState } from "react";

const DISMISS_KEY = "jc_push_nudge";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalised = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(normalised);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

const arabic = () =>
  typeof document !== "undefined" && (document.documentElement.lang || "").toLowerCase().startsWith("ar");

/**
 * A small, quiet offer to turn on system notifications, shown once after the
 * person has actually used the page (not on arrival, never as a modal). It
 * stays away for good once it is dismissed or the notifications are on, and it
 * does nothing at all on a browser that cannot do Web Push.
 */
export default function PushNudge() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const eligible = useCallback(async () => {
    if (typeof window === "undefined") return false;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;
    if (typeof Notification === "undefined" || Notification.permission !== "default") return false;
    if (localStorage.getItem(DISMISS_KEY)) return false;
    // iPhone only allows Web Push from an app added to the home screen.
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (ios && !standalone) return false;
    try {
      const registration = await navigator.serviceWorker.getRegistration("/sw.js");
      const existing = await registration?.pushManager.getSubscription();
      if (existing) return false;
    } catch {
      /* no registration yet is the normal case */
    }
    return true;
  }, []);

  useEffect(() => {
    let timer: number | undefined;
    let done = false;
    const start = () => {
      if (done) return;
      done = true;
      timer = window.setTimeout(() => {
        void eligible().then((ok) => {
          if (ok) setShow(true);
        });
      }, 6000);
    };
    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "scroll"];
    events.forEach((name) => window.addEventListener(name, start, { once: true, passive: true }));
    return () => {
      events.forEach((name) => window.removeEventListener(name, start));
      if (timer) window.clearTimeout(timer);
    };
  }, [eligible]);

  const enable = useCallback(async () => {
    setBusy(true);
    setNote(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        localStorage.setItem(DISMISS_KEY, "dismissed");
        setShow(false);
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const answer = await fetch("/api/push/subscribe", { cache: "no-store" });
      const data = (await answer.json()) as { key?: string; signedIn?: boolean };
      if (!data.key) {
        setNote(arabic() ? "الإشعارات مش متظبطة على السيرفر لسه." : "Notifications are not set up on the server yet.");
        return;
      }
      if (!data.signedIn) {
        setNote(
          arabic()
            ? "سجّل دخولك الأول، وبعدها هنفعّل الإشعارات على حسابك."
            : "Sign in first, then the notifications can follow your account.",
        );
        return;
      }
      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(data.key) as unknown as BufferSource,
        }));
      const saved = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });
      if (!saved.ok) {
        setNote(arabic() ? "معرفناش نحفظ الاشتراك. جرّب تاني." : "Could not save the subscription. Try again.");
        return;
      }
      localStorage.setItem(DISMISS_KEY, "on");
      setShow(false);
    } catch {
      setNote(arabic() ? "حصلت مشكلة في تشغيل الإشعارات." : "Something went wrong turning notifications on.");
    } finally {
      setBusy(false);
    }
  }, []);

  const dismiss = useCallback(() => {
    localStorage.setItem(DISMISS_KEY, "dismissed");
    setShow(false);
  }, []);

  if (!show) return null;
  const ar = arabic();

  return (
    <div
      className="card"
      style={{
        position: "fixed",
        right: 16,
        bottom: 16,
        zIndex: 60,
        maxWidth: 300,
        padding: "12px 14px",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        boxShadow: "0 12px 32px rgba(0,0,0,.45)",
      }}
      dir={ar ? "rtl" : "ltr"}
    >
      <strong className="small">{ar ? "نفعّل الإشعارات؟" : "Turn on notifications?"}</strong>
      <span className="tiny muted">
        {ar
          ? "نبعتلك تذكير قصير لو غبت، ونرجّعك للمسألة اللي وقفت عندها."
          : "A short reminder if you go quiet, so the problem you stopped at is waiting for you."}
      </span>
      {note ? <span className="tiny muted">{note}</span> : null}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-sm btn-gold" onClick={enable} disabled={busy}>
          {busy ? (ar ? "لحظة…" : "One moment…") : ar ? "فعّل الإشعارات" : "Enable"}
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={dismiss} disabled={busy}>
          {ar ? "مش دلوقتي" : "Not now"}
        </button>
      </div>
    </div>
  );
}
