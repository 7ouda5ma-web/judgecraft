import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { pushToInactive } from "@/lib/push";
import { pushSendKey } from "@/lib/push-key";

export const dynamic = "force-dynamic";

const DEFAULT_TITLE = "JudgeCraft";
const DEFAULT_BODY = "وحشتنا، فاضل ٥ دقايق تحل مسألة النهاردة";

function sameSecret(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * The sender is protected by a key, sent as `x-push-key` or as a bearer token.
 * The key comes from PUSH_SEND_KEY in the environment when it is set, and
 * otherwise from the one the panel keeps for the owner, so the route is never
 * open to an anonymous caller.
 */
async function authorized(request: Request): Promise<boolean> {
  const configuredKey = (process.env.PUSH_SEND_KEY || "").trim() || pushSendKey();
  const given = (
    request.headers.get("x-push-key") ||
    (/^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") || "")?.[1] ?? "")
  ).trim();
  if (sameSecret(configuredKey, given)) return true;
  // The owner's own session can always fire it by hand, so a first test never
  // needs the secret copied anywhere.
  const user = await currentUser();
  return Boolean(user && user.role === "owner");
}

async function handle(request: Request): Promise<Response> {
  if (!(await authorized(request))) {
    return NextResponse.json({ error: "غير مسموح." }, { status: 401 });
  }
  const url = new URL(request.url);
  const hours = Number(url.searchParams.get("hours") || 24);
  const limit = Number(url.searchParams.get("limit") || 200);
  const dry = ["1", "true", "yes"].includes((url.searchParams.get("dry") || "").toLowerCase());

  let title = DEFAULT_TITLE;
  let body = DEFAULT_BODY;
  let target = "/problems";
  if (request.method === "POST") {
    try {
      const payload = (await request.json()) as { title?: string; body?: string; url?: string };
      if (payload.title?.trim()) title = payload.title.trim().slice(0, 80);
      if (payload.body?.trim()) body = payload.body.trim().slice(0, 200);
      if (payload.url?.trim()) target = payload.url.trim().slice(0, 200);
    } catch {
      /* the defaults are the message */
    }
  }

  const stats = await pushToInactive({ hours, limit, title, body, url: target, dry });
  return NextResponse.json({
    dry,
    hours: Number.isFinite(hours) ? hours : 24,
    ...stats,
    title,
    body,
    url: target,
  });
}

/** GET previews who would be reached; POST sends. Both need the same key. */
export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
