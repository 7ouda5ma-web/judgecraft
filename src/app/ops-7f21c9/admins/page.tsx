import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import AdminNav from "../AdminNav";
import { promoteAdmin, saveUserRole } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "الأدمن — لوحة التحكم", robots: { index: false, follow: false } };

export default async function AdminAdmins() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const owners = getDb()
    .prepare("SELECT id, email, display_name, created_at FROM users WHERE role = 'owner' ORDER BY id ASC")
    .all() as { id: number; email: string; display_name: string; created_at: number }[];

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="section-head">
        <h1 className="h2">الأدمن</h1>
        <span className="chip chip-gold">{owners.length}</span>
      </div>
      <AdminNav active="/ops-7f21c9/admins" />
      <form action={promoteAdmin} className="card row" style={{ gap: 8, flexWrap: "wrap" }}>
        <input className="input" name="email" type="email" dir="ltr" placeholder="ايميل الحساب الموجود" required style={{ maxWidth: 280 }} />
        <button type="submit" className="btn btn-gold btn-sm">أضف مشرف</button>
        <span className="tiny muted">لازم يكون الحساب متسجل بالفعل — تقدر تنشئه من تبويب «المستخدمون».</span>
      </form>
      <div className="card" style={{ padding: 0 }}>
        <div className="problem-table">
          {owners.map((row) => (
            <div key={row.id} className="problem-row">
              <span className="problem-num">{row.id}</span>
              <div>
                <div dir="ltr">{row.email}</div>
                <div className="tiny muted">{row.display_name || "بدون اسم"}</div>
              </div>
              <span className="tiny muted">{new Date(row.created_at).toLocaleDateString("ar-EG")}</span>
              <span>
                {row.id === user.id ? (
                  <span className="tiny muted">أنت</span>
                ) : (
                  <form action={saveUserRole}>
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="role" value="student" />
                    <button className="btn btn-sm btn-ghost" type="submit">
                      إزالة صلاحية الإدارة
                    </button>
                  </form>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
