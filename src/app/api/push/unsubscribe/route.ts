import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { dropSubscription } from "@/lib/push";

export const dynamic = "force-dynamic";

/**
 * The browser that turns notifications off calls this. The subscription is
 * matched by its endpoint, which is unique, so one browser cannot remove
 * another person's subscription by guessing an id.
 */
async function remove(request: Request): Promise<Response> {
  const user = await currentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  let endpoint = "";
  try {
    const body = (await request.json()) as { endpoint?: string };
    endpoint = (body.endpoint || "").trim();
  } catch {
    endpoint = "";
  }
  if (!endpoint) {
    const url = new URL(request.url);
    endpoint = (url.searchParams.get("endpoint") || "").trim();
  }
  if (!endpoint) return NextResponse.json({ ok: false, error: "الاشتراك مش محدد." }, { status: 400 });
  dropSubscription(endpoint);
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  return remove(request);
}

export async function DELETE(request: Request) {
  return remove(request);
}
