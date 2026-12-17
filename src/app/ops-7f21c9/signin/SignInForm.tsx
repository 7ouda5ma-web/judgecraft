"use client";

import { useState } from "react";

export default function SignInForm() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, name, setupCode }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; role?: string };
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
      <div className="seg" style={{ alignSelf: "center" }}>
        <button type="button" data-on={mode === "login"} onClick={() => setMode("login")}>
          دخول
        </button>
        <button type="button" data-on={mode === "register"} onClick={() => setMode("register")}>
          إنشاء حساب
        </button>
      </div>
      {mode === "register" ? (
        <input
          className="search-input"
          placeholder="الاسم"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
        />
      ) : null}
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
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        dir="ltr"
        required
      />
      {mode === "register" ? (
        <input
          className="search-input"
          placeholder="رمز إعداد المالك (اتركه فارغًا للحساب العادي)"
          value={setupCode}
          onChange={(event) => setSetupCode(event.target.value)}
          dir="ltr"
        />
      ) : null}
      {error ? <div className="alert">{error}</div> : null}
      <button className="btn btn-gold" type="submit" disabled={busy}>
        {busy ? "جارٍ…" : mode === "login" ? "دخول" : "إنشاء الحساب"}
      </button>
    </form>
  );
}
