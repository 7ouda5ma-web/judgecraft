import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getMaterial } from "@/lib/db";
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
  if (!user) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const material = getMaterial(materialId);
  if (!material) return NextResponse.json({ error: "not found" }, { status: 404 });

  let undo = false;
  try {
    const body = (await request.json()) as { undo?: unknown } | null;
    undo = body?.undo === true;
  } catch {
    undo = false;
  }

  if (undo) unmarkMaterialDone(user.id, materialId);
  else {
    markMaterialDone(user.id, materialId);
    touchActivity(user.id, "material", `/materials/${materialId}`, material.title_ar);
  }
  return NextResponse.json({ done: isMaterialDone(user.id, materialId) });
}
