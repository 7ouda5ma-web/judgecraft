import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import AdminNav from "../AdminNav";
import { deleteUser, saveUserRole } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "المستخدمون — لوحة التحكم", robots: { index: false, follow: false } };

export default async function AdminUsers() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const rows = getDb()
    .prepare(
      `SELECT u.id, u.email, u.display_name, u.role, u.rating, u.created_at,
        (SELECT COUNT(*) FROM submissions s WHERE s.guest_id = u.email) AS attempts
       FROM users u ORDER BY u.id ASC LIMIT 400`,
    )
    .all() as { id: number; email: string; display_name: string; role: string; rating: number; created_at: number; attempts: number }[];

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="section-head">
        <h1 className="h2">المستخدمون</h1>
        <span className="chip chip-gold">{rows.length}</span>
      </div>
      <AdminNav active="/ops-7f21c9/users" />

      <div className="card" style={{ padding: 0 }}>
        <div className="problem-table">
          <div className="problem-row" style={{ fontSize: 12, color: "rgb(var(--muted-rgb))" }}>
            <span className="problem-num">#</span>
            <div>الاسم والإيميل</div>
            <span>الدور</span>
            <span>التقييم</span>
            <span>المحاولات</span>
            <span>تاريخ التسجيل</span>
            <span>إجراء</span>
          </div>
          {rows.map((row) => (
            <div key={row.id} className="problem-row">
              <span className="problem-num">{row.id}</span>
              <div>
                <div dir="ltr">{row.email}</div>
                <div className="tiny muted">{row.display_name || "بدون اسم"}</div>
              </div>
              <span className="tiny">{row.role === "owner" ? "مالك" : "طالب"}</span>
              <span className="tiny">{row.rating}</span>
              <span className="tiny">{row.attempts}</span>
              <span className="tiny">{new Date(row.created_at * 1000).toLocaleDateString("ar-EG")}</span>
              <span className="row" style={{ gap: 6 }}>
                {row.id === user.id ? (
                  <span className="tiny muted">أنت</span>
                ) : (
                  <>
                    <form action={saveUserRole}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="role" value={row.role === "owner" ? "student" : "owner"} />
                      <button className="btn btn-sm btn-ghost" type="submit">
                        {row.role === "owner" ? "اجعله طالبًا" : "اجعله مالكًا"}
                      </button>
                    </form>
                    <form action={deleteUser}>
                      <input type="hidden" name="id" value={row.id} />
                      <button className="btn btn-sm btn-ghost" type="submit">
                        حذف
                      </button>
                    </form>
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>
        الحساب المالك لا يمكنه تغيير دوره أو حذف نفسه من هنا.
      </p>
    </div>
  );
}
