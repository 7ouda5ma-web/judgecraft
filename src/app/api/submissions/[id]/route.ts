import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { newGuestId, readGuestId } from "@/lib/identity";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const guestId = readGuestId(request.headers.get("cookie")) ?? newGuestId();
  const row = getDb()
    .prepare(
      "SELECT id, language, verdict, passed, total, runtime_ms, failed_idx, detail_ar, created_at FROM submissions WHERE id = ?",
    )
    .get(id) as
    | {
        id: string;
        language: string;
        verdict: string;
        passed: number;
        total: number;
        runtime_ms: number;
        failed_idx: number | null;
        detail_ar: string;
        created_at: number;
      }
    | undefined;
  if (!row) return NextResponse.json({ error: "الإرسال غير موجود." }, { status: 404 });
  return NextResponse.json({ ...row, guest: guestId.slice(0, 6) });
}
