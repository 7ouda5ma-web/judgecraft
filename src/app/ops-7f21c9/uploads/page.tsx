import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { listUploads } from "@/lib/db";
import AdminNav from "../AdminNav";
import { deleteUpload, uploadFile } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "الملفات المرفوعة", robots: { index: false, follow: false } };

function size(bytes: number): string {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
}

export default async function AdminUploads() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const uploads = listUploads(200);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <h1 className="h2" style={{ margin: 0 }}>الملفات المرفوعة</h1>
      <AdminNav active="/ops-7f21c9/uploads" />
      <form action={uploadFile} className="card row" style={{ gap: 10, flexWrap: "wrap" }}>
        <input className="input" type="file" name="file" required />
        <button type="submit" className="btn btn-gold btn-sm">ارفع الملف</button>
        <span className="tiny muted">حتى ٢٠ م.ب لكل ملف، وكل ملف مرفوع هنا متاح للربط بأي مادة.</span>
      </form>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div className="admin-list-head">الملفات ({uploads.length})</div>
        {uploads.length === 0 ? (
          <div className="tiny muted" style={{ padding: 18, textAlign: "center" }}>مفيش ملفات مرفوعة لسه.</div>
        ) : (
          uploads.map((row) => (
            <div key={row.id} className="admin-list-row" style={{ flexWrap: "wrap", gap: 8 }}>
              <a className="gold small" href={`/api/uploads/${row.id}`}>{row.filename}</a>
              <span className="chip tiny" dir="ltr">{row.mime_type}</span>
              <span className="tiny muted">{size(row.byte_size)}</span>
              <span className="tiny muted">{new Date(row.created_at).toLocaleDateString("en-GB")}</span>
              <span className="spacer" />
              <form action={deleteUpload}>
                <input type="hidden" name="id" value={row.id} />
                <button type="submit" className="btn btn-sm btn-ghost">حذف</button>
              </form>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
