import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import AdminNav from "../AdminNav";
import { deleteProblem, saveProblem } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "المسائل — لوحة التحكم", robots: { index: false, follow: false } };

interface Row {
  id: number;
  slug: string;
  title_ar: string;
  difficulty: string;
  time_limit_ms: number;
  memory_limit_mb: number;
  test_count: number;
}

export default async function AdminProblems({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const { edit } = await searchParams;
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT p.id, p.slug, p.title_ar, p.difficulty, p.time_limit_ms, p.memory_limit_mb,
              (SELECT COUNT(*) FROM tests t WHERE t.problem_id = p.id) AS test_count
       FROM problems p ORDER BY p.position ASC LIMIT 400`,
    )
    .all() as Row[];
  const editing = edit
    ? (db.prepare("SELECT * FROM problems WHERE id = ?").get(Number(edit)) as Record<string, unknown> | undefined)
    : undefined;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="section-head">
        <h1 className="h2">المسائل</h1>
        <span className="chip chip-gold">{rows.length}</span>
      </div>
      <AdminNav active="/ops-7f21c9/problems" />

      <form action={saveProblem} className="card stack" style={{ gap: 10 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          {editing ? `تعديل: ${String(editing.title_ar)}` : "مسألة جديدة"}
        </h2>
        <input type="hidden" name="id" value={editing ? String(editing.id) : ""} />
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <label className="stack small" style={{ gap: 4 }}>
            المعرّف (slug)
            <input className="input" name="slug" dir="ltr" defaultValue={editing ? String(editing.slug) : ""} required />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            العنوان بالعربي
            <input className="input" name="title_ar" defaultValue={editing ? String(editing.title_ar) : ""} required />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            Difficulty
            <select className="input" name="difficulty" defaultValue={editing ? String(editing.difficulty) : "easy"}>
              <option value="easy">easy</option>
              <option value="medium">medium</option>
              <option value="hard">hard</option>
            </select>
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            Topics (بفاصلة)
            <input
              className="input"
              name="topics"
              dir="ltr"
              defaultValue={editing ? String(editing.topics ?? "").replace(/[\[\]"]/g, "") : ""}
            />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            الحد الزمني (ms)
            <input className="input" name="time_limit_ms" type="number" defaultValue={editing ? Number(editing.time_limit_ms) : 2000} />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            الذاكرة (MB)
            <input className="input" name="memory_limit_mb" type="number" defaultValue={editing ? Number(editing.memory_limit_mb) : 256} />
          </label>
        </div>
        <label className="stack small" style={{ gap: 4 }}>
          نص المسألة (Markdown)
          <textarea className="input" name="statement_md" rows={6} defaultValue={editing ? String(editing.statement_md) : ""} />
        </label>
        <label className="stack small" style={{ gap: 4 }}>
          الحدود
          <textarea className="input" name="constraints_ar" rows={2} defaultValue={editing ? String(editing.constraints_ar) : ""} />
        </label>
        <div className="row" style={{ gap: 10 }}>
          <button className="btn btn-gold btn-sm" type="submit">
            حفظ
          </button>
          {editing ? (
            <Link href="/ops-7f21c9/problems" className="btn btn-sm btn-ghost">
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
                <Link href={`/problems/${row.slug}`}>{row.title_ar}</Link>
                <div className="tiny muted mono">{row.slug}</div>
              </div>
              <span className="tiny">{row.difficulty}</span>
              <span className="tiny">{row.test_count} اختبار</span>
              <span className="row" style={{ gap: 6 }}>
                <Link href={`/ops-7f21c9/problems?edit=${row.id}`} className="btn btn-sm btn-ghost">
                  تعديل
                </Link>
                <form action={deleteProblem}>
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
