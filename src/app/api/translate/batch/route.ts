import { NextResponse } from "next/server";
import { translateBatch } from "@/lib/translate";
import { readGuestId } from "@/lib/identity";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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

  let body: { texts?: unknown; target?: unknown };
  try {
    body = (await request.json()) as { texts?: unknown; target?: unknown };
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }
  const texts = Array.isArray(body.texts)
    ? body.texts.filter((item): item is string => typeof item === "string").slice(0, 40)
    : [];
  if (texts.length === 0) return NextResponse.json({ error: "مفيش نص للترجمة." }, { status: 400 });

  const target = body.target === "en" ? "en" : "ar";
  const results = await translateBatch(texts, target);
  return NextResponse.json({ results });
}
