import { getUpload } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Serves an uploaded material file. These are study materials, so they are public. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const upload = getUpload(Number(id));
  if (!upload) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(upload.content), {
    headers: {
      "content-type": upload.mime_type,
      "content-length": String(upload.byte_size),
      "content-disposition": `inline; filename="${encodeURIComponent(upload.filename)}"`,
      "cache-control": "public, max-age=3600",
    },
  });
}
