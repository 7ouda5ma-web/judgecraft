import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getDb, listAdminGrants } from "@/lib/db";
import Notice from "@/components/Notice";
import AdminNav from "../AdminNav";
import { promoteAdmin, removeAdminGrant, saveUserRole } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "الأدمن — لوحة التحكم", robots: { index: false, follow: false } };

export default async function AdminAdmins({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const { msg } = await searchParams;
  const owners = getDb()
    .prepare("SELECT id, email, display_name, created_at FROM users WHERE role = 'owner' ORDER BY id ASC")
    .all() as { id: number; email: string; display_name: string; created_at: number }[];
  const grants = listAdminGrants();

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="section-head">
        <h1 className="h2">الأدمن</h1>
        <span className="chip chip-gold">{owners.length}</span>
      </div>
      <AdminNav active="/ops-7f21c9/admins" />

      <Notice code={msg} />

      <form action={promoteAdmin} className="card row" style={{ gap: 8, flexWrap: "wrap" }}>
        <input className="input" name="email" type="email" dir="ltr" placeholder="ايميل الشخص" required style={{ maxWidth: 280 }} />
        <button type="submit" className="btn btn-gold btn-sm">أضف مشرف</button>
        <span className="tiny muted">
          مش لازم يكون عنده حساب. لو الإيميل لسه مش متسجل، الصلاحية بتتحفظ عليه وبتشتغل أول ما يعمل حساب — من غير باسورد
          ومن غير انتظار.
        </span>
      </form>

      {grants.length > 0 ? (
        <section className="card stack" style={{ gap: 10 }}>
          <strong className="small">إيميلات مستنية تعمل حساب</strong>
          {grants.map((grant) => (
            <div key={grant.email} className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <span className="small" dir="ltr">{grant.email}</span>
              <span className="spacer" />
              <span className="tiny muted">هيدخل أدمن أول ما يسجل</span>
              <form action={removeAdminGrant}>
                <input type="hidden" name="email" value={grant.email} />
                <button className="btn btn-sm btn-ghost" type="submit">شيل الطلب</button>
              </form>
            </div>
          ))}
        </section>
      ) : null}

      <div className="card" style={{ padding: 0 }}>
        <div className="problem-table">
          {owners.map((row) => (
            <div key={row.id} className="problem-row">
              <span className="problem-num">{row.id}</span>
              <div>
                <div dir="ltr">{row.email}</div>
                <div className="tiny muted">{row.display_name || "بدون اسم"}</div>
              </div>
              <span className="tiny muted">{new Date(row.created_at).toLocaleDateString("en-GB")}</span>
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
