"use client";

import { useEffect } from "react";

const DISMISS_KEY = "jc_onetap_dismissed";
const SESSION_KEY = "jc_onetap_session";
const SNOOZE_MS = 3 * 86_400_000;

interface CredentialResponse {
  credential?: string;
}

interface GoogleAccounts {
  accounts: {
    id: {
      initialize: (options: {
        client_id: string;
        callback: (response: CredentialResponse) => void;
        auto_select?: boolean;
        cancel_on_tap_outside?: boolean;
      }) => void;
      prompt: () => void;
    };
  };
}

/**
 * Google One Tap: a small prompt with the visitor's own Google account, one tap
 * and they are in. It stays quiet for the rest of the session once dismissed,
 * and for three days after that, so it never nags. Without a configured client
 * id it does nothing and the visitor keeps the normal sign-in page.
 */
export default function GoogleOneTap({ clientId, nonce }: { clientId: string; nonce: string }) {
  useEffect(() => {
    if (!clientId) return;
    try {
      if (window.sessionStorage.getItem(SESSION_KEY) === "1") return;
      const dismissed = Number(window.localStorage.getItem(DISMISS_KEY) || "0");
      if (dismissed && Date.now() - dismissed < SNOOZE_MS) return;
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* storage may be unavailable; showing the prompt once is still fine */
    }

    const handle = (response: CredentialResponse) => {
      if (!response.credential) return;
      fetch("/api/auth/google/one-tap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ credential: response.credential }),
      })
        .then((result) => (result.ok ? window.location.reload() : undefined))
        .catch(() => undefined);
    };

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.nonce = nonce;
    script.onload = () => {
      const google = (window as unknown as { google?: GoogleAccounts }).google;
      if (!google) return;
      google.accounts.id.initialize({ client_id: clientId, callback: handle, cancel_on_tap_outside: true });
      google.accounts.id.prompt();
    };
    document.head.appendChild(script);

    const onDismiss = () => {
      try {
        window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
      } catch {
        /* ignore */
      }
    };
    window.addEventListener("pointerdown", onDismiss, { once: true, capture: true });
    return () => window.removeEventListener("pointerdown", onDismiss, { capture: true } as EventListenerOptions);
  }, [clientId, nonce]);

  return null;
}
