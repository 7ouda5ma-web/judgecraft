import { NextResponse } from "next/server";
import { translateText } from "@/lib/translate";
import { GUEST_COOKIE, readGuestId } from "@/lib/identity";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = clientIp(request);
  const guestId = readGuestId(request.headers.get("cookie")) ?? ip;
  const limits = [
    rateLimit(`translate:guest:${guestId}`, 40, 60_000),
    rateLimit(`translate:ip:${ip}`, 120, 60_000),
    rateLimit("translate:global", 240, 60_000),
  ];
  const blocked = limits.find((limit) => !limit.ok);
  if (blocked) {
    return NextResponse.json(
      { error: "عدد الترجمة كبير دلوقتي. استنى لحظة وجرّب تاني." },
      { status: 429, headers: { "retry-after": String(blocked.retryAfterSeconds ?? 30) } },
    );
  }

  let body: { text?: unknown; target?: unknown };
  try {
    body = (await request.json()) as { text?: unknown; target?: unknown };
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }
  const text = typeof body.text === "string" ? body.text : "";
  if (!text.trim()) return NextResponse.json({ error: "مفيش نص للترجمة." }, { status: 400 });
  if (text.length > 4000) return NextResponse.json({ error: "النص أطول من الحد." }, { status: 413 });

  const target = body.target === "en" ? "en" : "ar";
  const result = await translateText(text, target);
  return NextResponse.json(result);
}
