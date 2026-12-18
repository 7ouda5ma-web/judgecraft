import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { readGuestId } from "@/lib/identity";
import { ownerKey } from "@/lib/ownership";
import { cairoDay, markToday, streakFor } from "@/lib/daily";

export const dynamic = "force-dynamic";

/** Records that the student showed up today and answers with the current streak. */
export async function POST(request: Request) {
  const user = await currentUser();
  const day = cairoDay();
  const guestId = readGuestId(request.headers.get("cookie")) ?? "";
  const owner = ownerKey(user?.id ?? null, guestId);
  if (!owner || owner === "g:") return NextResponse.json({ day, streak: 0, signedIn: false });
  markToday(owner, day);
  return NextResponse.json({ day, streak: streakFor(owner, day), signedIn: Boolean(user) });
}
