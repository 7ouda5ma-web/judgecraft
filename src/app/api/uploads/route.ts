import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { listUploads, saveUpload } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BYTES = 20 * 1024 * 1024;

export async function GET() {
  const user = await currentUser();
  if (!user || user.role !== "owner") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json({ uploads: listUploads() });
}

/** Owner-only upload of a material file. Stored in the database, served at /uploads/[id]. */
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user || user.role !== "owner") return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "invalid form" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "مفيش ملف." }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: "الملف فاضي." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "الملف أكبر من 20 ميجابايت." }, { status: 413 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const upload = saveUpload({
    filename: file.name || "file",
    mimeType: file.type || "application/octet-stream",
    bytes,
    uploadedBy: user.email,
  });
  return NextResponse.json({ upload, url: `/uploads/${upload.id}` });
}
