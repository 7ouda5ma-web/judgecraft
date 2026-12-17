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
