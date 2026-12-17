import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import AdminNav from "../AdminNav";
import ReorderList from "@/components/ReorderList";
import { reorderBoxes, saveBox } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "الصناديق — لوحة التحكم", robots: { index: false, follow: false } };

export default async function AdminBoxes({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const { edit } = await searchParams;
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT b.id, b.slug, b.title_ar, b.subtitle_ar, b.color, b.icon,
              (SELECT COUNT(*) FROM materials m WHERE m.box_id = b.id) AS material_count
       FROM boxes b ORDER BY b.position ASC`,
    )
    .all() as { id: number; slug: string; title_ar: string; subtitle_ar: string; color: string; icon: string; material_count: number }[];
  const editing = edit
    ? (db.prepare("SELECT * FROM boxes WHERE id = ?").get(Number(edit)) as Record<string, unknown> | undefined)
    : undefined;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="section-head">
        <h1 className="h2">الصناديق</h1>
        <span className="chip chip-gold">{rows.length}</span>
      </div>
      <AdminNav active="/ops-7f21c9/boxes" />

      <details className="card">
        <summary className="small" style={{ cursor: "pointer", fontWeight: 700 }}>ترتيب الصناديق بالسحب</summary>
        <div style={{ marginTop: 10 }}>
          <ReorderList
            items={rows.map((row) => ({ id: row.id, label: row.title_ar, hint: row.slug }))}
            action={reorderBoxes}
            field="order"
          />
        </div>
      </details>

      <form action={saveBox} className="card stack" style={{ gap: 10 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          {editing ? `تعديل: ${String(editing.title_ar)}` : "صندوق جديد"}
        </h2>
        <input type="hidden" name="id" value={editing ? String(editing.id) : ""} />
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <label className="stack small" style={{ gap: 4 }}>
            المعرّف
            <input className="input" name="slug" dir="ltr" defaultValue={editing ? String(editing.slug) : ""} required />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            العنوان
            <input className="input" name="title_ar" defaultValue={editing ? String(editing.title_ar) : ""} required />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            العنوان الفرعي
            <input className="input" name="subtitle_ar" dir="ltr" defaultValue={editing ? String(editing.subtitle_ar) : ""} />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            اللون
            <input className="input" name="color" dir="ltr" defaultValue={editing ? String(editing.color) : "#4f7cff"} />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            الأيقونة
            <input className="input" name="icon" dir="ltr" defaultValue={editing ? String(editing.icon) : "book"} />
          </label>
        </div>
        <label className="stack small" style={{ gap: 4 }}>
          الوصف
          <textarea className="input" name="description_ar" rows={3} defaultValue={editing ? String(editing.description_ar) : ""} />
        </label>
        <div className="row" style={{ gap: 10 }}>
          <button className="btn btn-gold btn-sm" type="submit">
            حفظ
          </button>
          {editing ? (
            <Link href="/ops-7f21c9/boxes" className="btn btn-sm btn-ghost">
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
                <Link href={`/boxes/${row.slug}`}>{row.title_ar}</Link>
                <div className="tiny muted mono">{row.slug}</div>
              </div>
              <span className="tiny">{row.material_count} مادة</span>
              <span className="row" style={{ gap: 6 }}>
                <Link href={`/ops-7f21c9/boxes?edit=${row.id}`} className="btn btn-sm btn-ghost">
                  تعديل
                </Link>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
