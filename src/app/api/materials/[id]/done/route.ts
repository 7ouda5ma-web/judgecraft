import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getMaterial } from "@/lib/db";
import { ownerKey } from "@/lib/ownership";
import { readGuestId } from "@/lib/identity";
import { isMaterialDone, markMaterialDone, touchActivity, unmarkMaterialDone } from "@/lib/progress";

export const dynamic = "force-dynamic";

/** Marks a lesson finished on the signed-in account, or takes the mark back. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const materialId = Number(id);
  if (!Number.isInteger(materialId) || materialId <= 0) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const user = await currentUser();
  const guestId = readGuestId(request.headers.get("cookie")) ?? "";
  // A visitor's finished lesson is kept on the server too, under their visitor
  // id, and moves onto the account the moment they sign up.
  const owner = ownerKey(user?.id ?? null, guestId);
  if (!owner || owner === "g:") return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const material = getMaterial(materialId);
  if (!material) return NextResponse.json({ error: "not found" }, { status: 404 });

  let undo = false;
  try {
    const body = (await request.json()) as { undo?: unknown } | null;
    undo = body?.undo === true;
  } catch {
    undo = false;
  }

  if (undo) unmarkMaterialDone(owner, materialId);
  else {
    markMaterialDone(owner, materialId);
    touchActivity(owner, "material", `/materials/${materialId}`, material.title_ar);
  }
  return NextResponse.json({ done: isMaterialDone(owner, materialId), saved: Boolean(user) });
}
