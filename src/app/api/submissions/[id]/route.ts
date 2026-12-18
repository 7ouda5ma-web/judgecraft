import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { ownerKey } from "@/lib/ownership";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  const guestId = (request.headers.get("cookie") ?? "").match(/jc_guest=([A-Za-z0-9_-]{16,64})/)?.[1] ?? "";
  const owner = ownerKey(user?.id ?? null, guestId);
  const row = getDb()
    .prepare(
      "SELECT id, language, verdict, passed, total, runtime_ms, failed_idx, detail_ar, created_at FROM submissions WHERE id = ? AND owner = ?",
    )
    .get(id, owner) as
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
  return NextResponse.json({ ...row, owner: owner.startsWith("g:") ? "guest" : "account" });
}
