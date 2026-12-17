import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { dropSubscription, pushPublicKey, pushReady, saveSubscription } from "@/lib/push";

export const dynamic = "force-dynamic";

/** The browser asks for the key it must subscribe with. */
export async function GET() {
  const user = await currentUser();
  return NextResponse.json({
    key: pushPublicKey(),
    ready: pushReady(),
    signedIn: Boolean(user),
  });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "لازم تسجل دخول الأول." }, { status: 401 });
  let body: { subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }
  const sub = body.subscription;
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) {
    return NextResponse.json({ error: "بيانات الإشعارات ناقصة." }, { status: 400 });
  }
  const ok = saveSubscription(user.id, { endpoint: sub.endpoint, keys: sub.keys });
  return NextResponse.json({ ok });
}

export async function DELETE(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  let body: { endpoint?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (body.endpoint) dropSubscription(body.endpoint);
  return NextResponse.json({ ok: true });
}
