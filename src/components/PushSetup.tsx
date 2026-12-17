"use client";

import { useCallback, useEffect, useState } from "react";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalised = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(normalised);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

const isIos = () =>
  typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent) && !("MSStream" in window);

const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true);

/**
 * Turns on real system notifications: one press asks the browser for
 * permission, registers the service worker and stores the subscription. Once it
 * is on, a notification raised on the platform arrives on the phone even with
 * the app closed. iPhone only allows this from a home-screen app, so iOS users
 * get the instruction instead of a button that cannot work.
 */
export default function PushSetup() {
  const [state, setState] = useState<"unknown" | "off" | "on" | "denied" | "ios" | "unsupported">("unknown");
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  const supported = () =>
    typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;

  const check = useCallback(async () => {
    if (!supported()) {
      setState("unsupported");
      return;
    }
    if (isIos() && !isStandalone()) {
      setState("ios");
      return;
    }
    if (Notification.permission === "denied") {
      setState("denied");
      return;
    }
    const registration = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await registration?.pushManager.getSubscription();
    setState(sub ? "on" : "off");
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const enable = useCallback(async () => {
    setBusy(true);
    setHint(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState("denied");
        setHint("المتصفح رفض الإشعارات. تقدر تسمح بها من إعدادات الموقع في المتصفح.");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const answer = await fetch("/api/push/subscribe", { cache: "no-store" });
      const data = (await answer.json()) as { key?: string; ready?: boolean };
      if (!data.key) {
        setHint("الإشعارات مش متظبطة على السيرفر لسه.");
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
        setHint("معرفناش نحفظ الاشتراك. جرّب تاني.");
        return;
      }
      setState("on");
      setHint("الإشعارات شغالة — هتوصلك حتى لو التطبيق مقفول.");
    } catch {
      setHint("حصلت مشكلة في تشغيل الإشعارات. جرّب تاني.");
    } finally {
      setBusy(false);
    }
  }, []);

  if (state === "unsupported") {
    return (
      <p className="tiny muted" style={{ margin: 0 }}>
        المتصفح ده مش بيدعم إشعارات النظام. الصوت جوه الصفحة شغال.
      </p>
    );
  }

  if (state === "ios") {
    return (
      <p className="small muted" style={{ margin: 0 }}>
        على الآيفون: اضغط زر المشاركة في سفاري ثم «إضافة إلى الشاشة الرئيسية»، وافتح المنصة من الأيقونة الجديدة،
        وبعدها هتقدر تشغّل الإشعارات.
      </p>
    );
  }

  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="btn btn-sm btn-gold" onClick={enable} disabled={busy || state === "on"}>
          {busy ? "بيظبط…" : state === "on" ? "الإشعارات شغالة ✓" : "شغّل إشعارات النظام"}
        </button>
        {state === "denied" ? <span className="tiny muted">محتاج تسمح بالإشعارات من إعدادات المتصفح.</span> : null}
      </div>
      {hint ? <span className="tiny muted">{hint}</span> : null}
      {isIos() ? (
        <span className="tiny muted">على الآيفون لازم تضيف المنصة للشاشة الرئيسية الأول.</span>
      ) : null}
    </div>
  );
}
