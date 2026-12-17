import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Accounts are created by an admin from the control panel, not by the visitor.
 * The public signup endpoint stays closed so no one can mint an account (or a
 * session) from the outside.
 */
export async function POST() {
  return NextResponse.json({ error: "الحسابات بتتضاف من لوحة التحكم. كلّم مسؤول المنصة." }, { status: 403 });
}
