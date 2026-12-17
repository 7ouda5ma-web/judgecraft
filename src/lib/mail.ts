import { getDb } from "./db";

const RESEND_ENDPOINT = "https://api.resend.com/emails";

export interface MailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface MailResult {
  ok: boolean;
  id?: string;
  error?: string;
  status?: string;
}

/** Asks Resend what actually happened to the message it just accepted. */
export async function deliveryStatus(id: string): Promise<string> {
  const key = (process.env.RESEND_API_KEY || "").trim();
  if (!key || !id) return "unknown";
  try {
    const response = await fetch(`https://api.resend.com/emails/${id}`, {
      headers: { authorization: `Bearer ${key}` },
    });
    if (!response.ok) return "unknown";
    const data = (await response.json()) as { last_event?: string };
    return data.last_event || "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * Sends one transactional email through Resend. The key lives in the
 * environment (RESEND_API_KEY) and never in the repo or the database.
 */
export async function sendMail(input: MailInput): Promise<MailResult> {
  const key = (process.env.RESEND_API_KEY || "").trim();
  if (!key) return { ok: false, error: "missing_key" };
  const from = (process.env.MAIL_FROM || "JudgeCraft <no-reply@thejudgecraft.xyz>").trim();

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [input.to], subject: input.subject, html: input.html, text: input.text }),
    });
    const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string; error?: string };
    if (!response.ok) return { ok: false, error: data.message || data.error || `http_${response.status}` };
    return { ok: true, id: data.id, status: "accepted" };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "network" };
  }
}

/* ------------------------------ idempotency ------------------------------ */

const WINDOW_SECONDS = 300;
const inflight = new Set<string>();

function ensureLog() {
  getDb().exec(`
    CREATE TABLE IF NOT EXISTS mail_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      recipient TEXT NOT NULL,
      sent_at INTEGER NOT NULL,
      ok INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_mail_log ON mail_log(kind, recipient, sent_at DESC);
  `);
}

/**
 * True when this kind of mail already went to this address inside the window.
 * A double click, a re-run of a server action or a retried request must never
 * put the same password in someone's inbox three times.
 */
export function recentlySent(kind: string, recipient: string, windowSeconds = WINDOW_SECONDS): boolean {
  const email = recipient.trim().toLowerCase();
  if (!email) return false;
  const key = `${kind}:${email}`;
  if (inflight.has(key)) return true;
  try {
    ensureLog();
    const since = Math.floor(Date.now() / 1000) - windowSeconds;
    const row = getDb()
      .prepare("SELECT id FROM mail_log WHERE kind = ? AND recipient = ? AND sent_at >= ? ORDER BY sent_at DESC LIMIT 1")
      .get(kind, email, since);
    return Boolean(row);
  } catch {
    return false;
  }
}

/** Sends at most one mail of this kind to this address per window. */
export async function sendMailOnce(input: MailInput & { kind: string; windowSeconds?: number }): Promise<MailResult & { skipped?: boolean }> {
  const email = input.to.trim().toLowerCase();
  const key = `${input.kind}:${email}`;
  if (recentlySent(input.kind, email, input.windowSeconds ?? WINDOW_SECONDS)) {
    return { ok: true, skipped: true, status: "duplicate" };
  }
  inflight.add(key);
  try {
    const result = await sendMail(input);
    if (result.ok) {
      try {
        ensureLog();
        getDb()
          .prepare("INSERT INTO mail_log (kind, recipient, sent_at, ok) VALUES (?, ?, ?, ?)")
          .run(input.kind, email, Math.floor(Date.now() / 1000), 1);
      } catch {
        /* logging is best effort */
      }
    }
    return result;
  } finally {
    inflight.delete(key);
  }
}

/**
 * The welcome a new account gets the moment it registers, before anyone has
 * approved it: the request landed, and the password follows on approval. It
 * carries no password, so nothing is handed over before the owner says yes.
 */
export function requestReceivedEmail(input: { email: string; name?: string }): { subject: string; html: string; text: string } {
  const link = "https://thejudgecraft.xyz/";
  const hello = input.name?.trim() ? `أهلاً بيك يا ${input.name.trim()}` : "أهلاً بيك";
  const subject = "أهلاً بيك في JudgeCraft — طلب حسابك وصل";
  const text = [
    `${hello} في JudgeCraft.`,
    "",
    `استلمنا طلب حسابك على ${input.email}، وهو مستني موافقة مسؤول المنصة.`,
    "أول ما يتم الطلب، هيوصلك على نفس الإيميل ده باسورد حسابك.",
    "",
    `تعرف على المنصة من هنا: ${link}`,
    "",
    "BATU ICPC Community — JudgeCraft",
  ].join("\n");
  const html = `<!doctype html>
<html dir="rtl" lang="ar"><body style="margin:0;background:#060b13;font-family:Segoe UI,Tahoma,Arial,sans-serif;color:#e8eef6">
  <div style="max-width:520px;margin:0 auto;padding:28px 20px">
    <h1 style="font-size:22px;margin:0 0 6px;color:#d9b45a">${hello} في JudgeCraft</h1>
    <p style="margin:0 0 18px;color:#8a9cb0;font-size:14px">منصة تدريب سقراط الذكي للبرمجة التنافسية — BATU ICPC</p>
    <div style="background:#101f30;border:1px solid #1d2f45;border-radius:14px;padding:16px">
      <p style="margin:0 0 10px;font-size:14px;color:#c8d4e2">استلمنا طلب حسابك على <span style="direction:ltr;font-family:monospace">${input.email}</span></p>
      <p style="margin:0;font-size:14px;color:#c8d4e2">الطلب مستني موافقة مسؤول المنصة، وأول ما يتم هيوصلك باسوردك على نفس الإيميل.</p>
    </div>
    <p style="margin:18px 0 10px">
      <a href="${link}" style="display:inline-block;background:#d9b45a;color:#0a1420;font-weight:800;padding:11px 18px;border-radius:8px;text-decoration:none">اتعرف على المنصة</a>
    </p>
    <p style="margin:0;font-size:12.5px;color:#8a9cb0">لو مش إنت اللي طلبت الحساب، اتجاهل الرسالة دي.</p>
  </div>
</body></html>`;
  return { subject, html, text };
}

/** The welcome message that carries the generated password. */
export function welcomeEmail(input: { email: string; password: string }): { subject: string; html: string; text: string } {
  const link = "https://thejudgecraft.xyz/ops-7f21c9/signin";
  const subject = "حسابك على JudgeCraft جاهز";
  const text = [
    "أهلاً بيك في JudgeCraft.",
    "",
    `إيميلك: ${input.email}`,
    `كلمة السر: ${input.password}`,
    "",
    `ادخل من هنا: ${link}`,
    "",
    "غيّر كلمة السر بعد أول دخول من لوحة التحكم.",
    "",
    "BATU ICPC Community — JudgeCraft",
  ].join("\n");
  const html = `<!doctype html>
<html dir="rtl" lang="ar"><body style="margin:0;background:#060b13;font-family:Segoe UI,Tahoma,Arial,sans-serif;color:#e8eef6">
  <div style="max-width:520px;margin:0 auto;padding:28px 20px">
    <h1 style="font-size:22px;margin:0 0 6px;color:#d9b45a">أهلاً بيك في JudgeCraft</h1>
    <p style="margin:0 0 18px;color:#8a9cb0;font-size:14px">منصة تدريب سقراط الذكي للبرمجة التنافسية — BATU ICPC</p>
    <div style="background:#101f30;border:1px solid #1d2f45;border-radius:14px;padding:16px">
      <p style="margin:0 0 8px;font-size:13px;color:#c8d4e2">إيميلك</p>
      <p style="margin:0 0 14px;font-size:15px;direction:ltr;font-family:monospace">${input.email}</p>
      <p style="margin:0 0 8px;font-size:13px;color:#c8d4e2">كلمة السر</p>
      <p style="margin:0;font-size:18px;direction:ltr;font-family:monospace;color:#f0d491;letter-spacing:1px">${input.password}</p>
    </div>
    <p style="margin:18px 0 10px">
      <a href="${link}" style="display:inline-block;background:#d9b45a;color:#0a1420;font-weight:800;padding:11px 18px;border-radius:8px;text-decoration:none">ادخل للمنصة</a>
    </p>
    <p style="margin:0;font-size:12.5px;color:#8a9cb0">غيّر كلمة السر بعد أول دخول من إعدادات حسابك. لو مش إنت اللي طلبت الحساب، اتجاهل الرسالة دي.</p>
  </div>
</body></html>`;
  return { subject, html, text };
}
