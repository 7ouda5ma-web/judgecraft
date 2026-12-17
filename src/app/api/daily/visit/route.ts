import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { cairoDay, markToday, streakFor } from "@/lib/daily";

export const dynamic = "force-dynamic";

/** Records that the student showed up today and answers with the current streak. */
export async function POST() {
  const user = await currentUser();
  const day = cairoDay();
  if (!user) return NextResponse.json({ day, streak: 0, signedIn: false });
  markToday(user.id, day);
  return NextResponse.json({ day, streak: streakFor(user.id, day), signedIn: true });
}
