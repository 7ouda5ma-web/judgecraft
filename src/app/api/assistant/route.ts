import { NextResponse } from "next/server";
import { newGuestId, readGuestId, GUEST_COOKIE } from "@/lib/identity";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { askModel, ASSISTANT_SYSTEM_PROMPT, fallbackReply, type ChatTurn } from "@/lib/socrates";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface Body {
  question?: string;
  history?: ChatTurn[];
  page?: string;
  code?: string;
  language?: string;
  verdict?: string;
  lang?: string;
}

/** Only a path is kept: nothing from the query string or the browser reaches the model. */
function pageLine(page: string | undefined): string {
  const path = (page ?? "").split("?")[0].split("#")[0].slice(0, 120).replace(/[^\w\-/\u0600-\u06FF]/g, "");
  if (!path || path === "/") return "الصفحة الحالية: الرئيسية.";
  return `الصفحة الحالية: ${path}.`;
}

/** A model that runs out of budget stops mid-word: end the sentence we have. */
function tidyReply(text: string): string {
  const trimmed = text.trim();
  if (!trimmed || /[.!?؟…:)]$/.test(trimmed)) return trimmed;
  const cut = Math.max(
    trimmed.lastIndexOf("."),
    trimmed.lastIndexOf("؟"),
    trimmed.lastIndexOf("!"),
    trimmed.lastIndexOf("\n"),
  );
  return cut > 60 ? trimmed.slice(0, cut + 1).trim() : trimmed;
}

/** The general helper: explains ideas and reviews code, without the coach's guard. */
export async function POST(request: Request) {
  const ip = clientIp(request);
  const guestId = readGuestId(request.headers.get("cookie")) ?? newGuestId();
  const headers = {
    "set-cookie": `${GUEST_COOKIE}=${guestId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${process.env.COOKIE_SECURE === "1" ? "; Secure" : ""}`,
  };

  const blocked = [
    rateLimit(`assistant:guest:${guestId}`, 12, 60_000),
    rateLimit(`assistant:ip:${ip}`, 30, 60_000),
    rateLimit("assistant:global", 60, 60_000),
  ].find((limit) => !limit.ok);
  if (blocked) {
    return NextResponse.json(
      { error: "تجاوزت عدد الأسئلة المسموح في الدقيقة. انتظر قليلًا.", retryAfter: blocked.retryAfterSeconds },
      { status: 429, headers },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400, headers });
  }
  const question = (body.question ?? "").trim().slice(0, 1200);
  if (question.length < 2) return NextResponse.json({ error: "اكتب سؤالك أولًا." }, { status: 400, headers });

  // The student's own editor, when they are on a problem page: it lets the
  // helper talk about their code and their last verdict instead of guessing.
  const code = typeof body.code === "string" ? body.code.slice(0, 1500) : "";
  const language = typeof body.language === "string" ? body.language.slice(0, 12) : "";
  const verdict = typeof body.verdict === "string" ? body.verdict.slice(0, 24) : "";
  const codeLine = code.trim()
    ? `كود الطالب في المحرر دلوقتي (${language || "لغة غير معروفة"}):\n${code}\nآخر نتيجة إرسال: ${verdict || "لم يرسل بعد"}.`
    : verdict
      ? `آخر نتيجة إرسال للطالب: ${verdict}.`
      : "";

  const history: ChatTurn[] = Array.isArray(body.history)
    ? body.history
        .filter((turn) => (turn.role === "user" || turn.role === "assistant") && typeof turn.content === "string")
        .slice(-8)
        .map((turn) => ({ role: turn.role, content: turn.content.slice(0, 1500) }))
    : [];

  // The instructions belong in a system message, not in an assistant turn: a
  // model that sees them as its own earlier reply drifts off the question.
  // The reader's interface language decides the language of the answer: an
  // English page must not get an Arabic reply.
  const langLine =
    body.lang === "ar"
      ? "لغة واجهة القارئ: العربية. رد بالعربي المصري البسيط."
      : "The reader's interface is English. Answer in English.";
  const context = [pageLine(body.page), langLine, codeLine].filter(Boolean).join("\n");
  const { text } = await askModel(
    [
      { role: "system", content: ASSISTANT_SYSTEM_PROMPT },
      { role: "system", content: context },
      ...history,
      { role: "user", content: question },
    ],
    700,
  );

  if (!text) {
    return NextResponse.json(
      { reply: fallbackReply(question), mode: "fallback" },
      { headers },
    );
  }
  return NextResponse.json({ reply: tidyReply(text), mode: "model" }, { headers });
}
