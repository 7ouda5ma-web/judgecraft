"use client";

import { useState } from "react";

/** One way in: an account an admin already created. There is no signup here. */
export default function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "تعذّر إكمال الطلب.");
        return;
      }
      window.location.href = "/ops-7f21c9";
    } catch {
      setError("تعذّر الوصول إلى الخادم.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card stack" style={{ gap: 10 }} onSubmit={submit}>
      <p className="tiny muted" style={{ margin: 0, textAlign: "center" }}>
        الحسابات بتتضاف من لوحة التحكم. لو محتاج حساب، كلّم مسؤول المنصة.
      </p>
      <input
        className="search-input"
        type="email"
        placeholder="البريد الإلكتروني"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        autoComplete="username"
        dir="ltr"
        required
      />
      <input
        className="search-input"
        type="password"
        placeholder="كلمة المرور"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="current-password"
        dir="ltr"
        required
      />
      {error ? (
        <p className="small" style={{ margin: 0, color: "#ff9b9b" }}>
          {error}
        </p>
      ) : null}
      <button className="btn btn-gold" type="submit" disabled={busy}>
        {busy ? "جارٍ الدخول…" : "دخول"}
      </button>
    </form>
  );
}
