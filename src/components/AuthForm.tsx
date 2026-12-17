"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** The public sign-in and sign-up form, posting to the same API the app uses. */
export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(mode === "register" ? { name, email, password } : { email, password }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "تعذّر إكمال الطلب.");
        return;
      }
      router.push("/problems");
      router.refresh();
    } catch {
      setError("تعذّر الاتصال. أعد المحاولة.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card stack" style={{ gap: 12 }}>
      {mode === "register" ? (
        <label className="stack small" style={{ gap: 4 }}>
          الاسم
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} required maxLength={60} />
        </label>
      ) : null}
      <label className="stack small" style={{ gap: 4 }}>
        البريد الإلكتروني
        <input className="input" type="email" dir="ltr" value={email} onChange={(event) => setEmail(event.target.value)} required />
      </label>
      <label className="stack small" style={{ gap: 4 }}>
        كلمة السر
        <input className="input" type="password" dir="ltr" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} />
      </label>
      {error ? <p className="tiny" style={{ margin: 0, color: "var(--danger)" }}>{error}</p> : null}
      <button type="submit" className="btn btn-gold" disabled={busy}>
        {busy ? "لحظة…" : mode === "register" ? "أنشئ الحساب" : "دخول"}
      </button>
    </form>
  );
}
