import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const token = process.env.INGEST_TOKEN || "";
  const supplied = new URL(request.url).searchParams.get("token") ?? "";
  if (!token || supplied !== token) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const dir = process.env.JUDGECRAFT_DATA_DIR || path.join(process.cwd(), "data");
  try {
    const body = await readFile(path.join(dir, "extract.json"));
    return new NextResponse(body, {
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "nothing extracted yet" }, { status: 404 });
  }
}
