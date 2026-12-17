import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import AdminNav from "../AdminNav";
import ReorderList from "@/components/ReorderList";
import { deleteMaterial, saveMaterial, reorderMaterials } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "المواد — لوحة التحكم", robots: { index: false, follow: false } };

export default async function AdminMaterials({ searchParams }: { searchParams: Promise<{ edit?: string; box?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const { edit, box } = await searchParams;
  const db = getDb();
  const boxes = db.prepare("SELECT id, slug, title_ar FROM boxes ORDER BY position").all() as {
    id: number;
    slug: string;
    title_ar: string;
  }[];
  const filterBox = box ? boxes.find((item) => item.slug === box) : undefined;
  const rows = db
    .prepare(
      `SELECT m.id, m.box_id, m.kind, m.title_ar, m.problem_slug, b.title_ar AS box_title, b.slug AS box_slug
       FROM materials m JOIN boxes b ON b.id = m.box_id
       ${filterBox ? "WHERE m.box_id = @box" : ""}
       ORDER BY b.position ASC, m.position ASC LIMIT 400`,
    )
    .all(filterBox ? { box: filterBox.id } : {}) as {
    id: number;
    box_id: number;
    kind: string;
    title_ar: string;
    problem_slug: string | null;
    box_title: string;
    box_slug: string;
  }[];
  const editing = edit
    ? (db.prepare("SELECT * FROM materials WHERE id = ?").get(Number(edit)) as Record<string, unknown> | undefined)
    : undefined;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="section-head">
        <h1 className="h2">المواد</h1>
        <span className="chip chip-gold">{rows.length}</span>
      </div>
      <AdminNav active="/ops-7f21c9/materials" />

      <details className="card">
        <summary className="small" style={{ cursor: "pointer", fontWeight: 700 }}>ترتيب المواد بالسحب</summary>
        <div style={{ marginTop: 10 }}>
          <ReorderList
            items={rows.map((row) => ({ id: row.id, label: row.title_ar, hint: row.box_title ?? "" }))}
            action={reorderMaterials}
            field="order"
          />
        </div>
      </details>

      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <Link href="/ops-7f21c9/materials" className={`btn btn-sm ${filterBox ? "btn-ghost" : "btn-gold"}`}>
          الكل
        </Link>
        {boxes.map((item) => (
          <Link
            key={item.id}
            href={`/ops-7f21c9/materials?box=${item.slug}`}
            className={`btn btn-sm ${filterBox?.id === item.id ? "btn-gold" : "btn-ghost"}`}
          >
            {item.title_ar}
          </Link>
        ))}
      </div>

      <form action={saveMaterial} className="card stack" style={{ gap: 10 }} encType="multipart/form-data">
        <h2 className="h3" style={{ margin: 0 }}>
          {editing ? `تعديل: ${String(editing.title_ar)}` : "مادة جديدة"}
        </h2>
        <input type="hidden" name="id" value={editing ? String(editing.id) : ""} />
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <label className="stack small" style={{ gap: 4 }}>
            الصندوق
            <select className="input" name="box_id" defaultValue={editing ? String(editing.box_id) : String(filterBox?.id ?? boxes[0]?.id ?? "")}>
              {boxes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title_ar}
                </option>
              ))}
            </select>
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            النوع
            <select className="input" name="kind" defaultValue={editing ? String(editing.kind) : "lesson"}>
              {["lesson", "page", "quiz", "video", "problem"].map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ))}
            </select>
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            العنوان
            <input className="input" name="title_ar" defaultValue={editing ? String(editing.title_ar) : ""} required />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            رقم مرفق موجود (اختياري)
            <input className="input" name="upload_id" dir="ltr" defaultValue={editing ? String(editing.upload_id ?? "") : ""} />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            مسألة مرتبطة (slug)
            <input className="input" name="problem_slug" dir="ltr" defaultValue={editing ? String(editing.problem_slug ?? "") : ""} />
          </label>
        </div>
        <label className="stack small" style={{ gap: 4 }}>
          ملف مرفق (PDF أو غيره، حتى 20 ميجابايت)
          <input className="input" type="file" name="file" />
        </label>
        <label className="stack small" style={{ gap: 4 }}>
          المحتوى (Markdown)
          <textarea className="input" name="body_md" rows={6} defaultValue={editing ? String(editing.body_md) : ""} />
        </label>
        <div className="row" style={{ gap: 10 }}>
          <button className="btn btn-gold btn-sm" type="submit">
            حفظ
          </button>
          {editing ? (
            <Link href="/ops-7f21c9/materials" className="btn btn-sm btn-ghost">
              إلغاء
            </Link>
          ) : null}
        </div>
      </form>

      <div className="card" style={{ padding: 0 }}>
        <div className="problem-table">
          {rows.map((row) => (
            <div key={row.id} className="problem-row">
              <span className="problem-num">{row.id}</span>
              <div>
                <Link href={`/materials/${row.id}`}>{row.title_ar}</Link>
                <div className="tiny muted">{row.box_title} · {row.kind}</div>
              </div>
              <span className="row" style={{ gap: 6 }}>
                <Link href={`/ops-7f21c9/materials?edit=${row.id}`} className="btn btn-sm btn-ghost">
                  تعديل
                </Link>
                <form action={deleteMaterial}>
                  <input type="hidden" name="id" value={row.id} />
                  <button className="btn btn-sm btn-ghost" type="submit">
                    حذف
                  </button>
                </form>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
