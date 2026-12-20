"use client";

import { useState } from "react";

type Mode = "login" | "signup";

export default function SignInForm({ googleEnabled = false }: { googleEnabled?: boolean }) {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<{ email: string; password: string; sent: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload = mode === "login" ? { email, password } : { email, name };
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        code?: string;
        password?: string;
        email?: string;
        emailSent?: boolean;
        pending?: boolean;
        mailed?: boolean;
        message?: string;
      };
      if (!response.ok || !data.ok) {
        if (data.code === "pending") setNotice(data.error ?? null);
        setError(data.error ?? "تعذّر إكمال الطلب.");
        return;
      }
      if (mode === "signup") {
        // Signup opens the account at once and signs the person in, so the
        // password it was created with is shown here once, to keep.
        if (data.password) {
          setIssued({ email: data.email ?? email, password: data.password, sent: false });
          return;
        }
        if (data.mailed) {
          setMode("login");
          setNotice(data.message ?? "بعتنالك باسوردك على إيميلك.");
          setPassword("");
          return;
        }
        if (data.pending) {
          setMode("login");
          setNotice(data.message ?? "طلبك وصل، مستني الموافقة.");
          setPassword("");
          return;
        }
        if (data.emailSent) {
          setMode("login");
          setNotice("بعتنالك الباسورد على إيميلك. خده كوبي من الرسالة وحطه هنا.");
          setPassword("");
          return;
        }
        setIssued({ email: data.email ?? email, password: data.password ?? "", sent: false });
        return;
      }
      window.location.href = "/ops-7f21c9";
    } catch {
      setError("تعذّر الوصول إلى الخادم.");
    } finally {
      setBusy(false);
    }
  }

  /** Works from the login tab too: the stored password goes to that inbox. */
  async function sendMeMyPassword() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { ok?: boolean; message?: string; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "تعذّر إرسال الباسورد دلوقتي.");
        return;
      }
      setNotice(data.message ?? "بعتنالك باسوردك على إيميلك.");
    } catch {
      setError("تعذّر الوصول إلى الخادم.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!issued || !issued.password) return;
    try {
      await navigator.clipboard.writeText(issued.password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (issued?.sent) {
    return (
      <div className="card stack" style={{ gap: 12 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          حسابك جاهز
        </h2>
        <p className="small" style={{ margin: 0 }}>
          بعتنا كلمة السر على <span dir="ltr">{issued.email}</span>. افتح الإيميل، خد كلمة السر، وادخل.
        </p>
        <p className="tiny muted" style={{ margin: 0 }}>
          مش لاقي الرسالة؟ بص في مجلد الرسائل غير المرغوبة (Spam)، أو كلّم مسؤول المنصة يعملك كلمة سر جديدة.
        </p>
        <button type="button" className="btn btn-gold" onClick={() => (window.location.href = "/ops-7f21c9")}>
          دخول
        </button>
      </div>
    );
  }

  if (issued) {
    return (
      <div className="card stack" style={{ gap: 12 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          حسابك جاهز
        </h2>
        <p className="small" style={{ margin: 0 }}>
          الإيميل: <span dir="ltr">{issued.email}</span>
        </p>
        <p className="small muted" style={{ margin: 0 }}>
          الإيميل مبعوتش، فدي كلمة السر بتاعتك مرة واحدة بس — انسخها واحفظها في مكان آمن.
        </p>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <code className="chip" dir="ltr" style={{ fontSize: 15, padding: "8px 12px" }}>
            {issued.password}
          </code>
          <button type="button" className="btn btn-sm" onClick={copy}>
            {copied ? "اتنسخت ✓" : "نسخ"}
          </button>
        </div>
        <p className="tiny" style={{ margin: 0, color: "#f0c36a" }}>
          لو ضاعت كلمة السر كلّم مسؤول المنصة يعملك واحدة جديدة.
        </p>
        <button type="button" className="btn btn-gold" onClick={() => (window.location.href = "/ops-7f21c9")}>
          دخول للوحة
        </button>
      </div>
    );
  }

  return (
    <form className="card stack" style={{ gap: 10 }} onSubmit={submit}>
      <div className="seg" style={{ alignSelf: "center" }}>
        <button type="button" data-on={mode === "login"} onClick={() => {
            setMode("login");
            setNotice(null);
          }}>
          دخول
        </button>
        <button type="button" data-on={mode === "signup"} onClick={() => {
            setMode("signup");
            setNotice(null);
          }}>
          إنشاء حساب
        </button>
      </div>
      <p className="tiny muted" style={{ margin: 0, textAlign: "center" }}>
        {mode === "login"
          ? "ادخل بإيميلك وكلمة السر."
          : "اكتب اسمك وإيميلك، وهنبعتلك الباسورد على الإيميل بعد الموافقة."}
      </p>
      {mode === "signup" ? (
        <input
          className="search-input"
          type="text"
          placeholder="الاسم"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          required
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
      {mode === "login" ? (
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
      ) : null}
      {notice ? (
        <p className="small" style={{ margin: 0, color: "rgb(var(--ok-rgb))" }}>
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="small" style={{ margin: 0, color: "#ff9b9b" }}>
          {error}
        </p>
      ) : null}
      <button className="btn btn-gold" type="submit" disabled={busy}>
        {busy ? "لحظة…" : mode === "login" ? "دخول" : "اعمل حساب"}
      </button>
      {mode === "login" ? (
        <button type="button" className="btn btn-sm btn-ghost" onClick={sendMeMyPassword} disabled={busy || !email.trim()}>
          نسيت الباسورد؟ ابعتلي باسوردي على الإيميل
        </button>
      ) : null}
      {googleEnabled ? (
        <a className="btn btn-sm google-btn" href="/api/auth/google/start">
          <span className="google-g">G</span> الدخول بحساب جوجل
        </a>
      ) : null}
    </form>
  );
}
