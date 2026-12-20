import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import Notice from "@/components/Notice";
import AdminNav from "../AdminNav";
import { addUser, approveUser, deleteUser, rejectUser, resendPassword, saveUserRole, setUserActive, setUserPassword } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "المستخدمون — لوحة التحكم", robots: { index: false, follow: false } };

interface Row {
  id: number;
  email: string;
  display_name: string;
  role: string;
  rating: number;
  created_at: number;
  active: number;
  status: string;
  attempts: number;
}

export default async function AdminUsers({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; msg?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const { q = "", role = "", msg } = await searchParams;
  const filters: string[] = [];
  const params: (string | number)[] = [];
  if (q.trim()) {
    filters.push("(u.email LIKE ? OR u.display_name LIKE ?)");
    params.push(`%${q.trim()}%`, `%${q.trim()}%`);
  }
  if (role === "owner" || role === "student" || role === "guest") {
    filters.push("u.role = ?");
    params.push(role);
  }
  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  // Only accounts are listed here: the owner's own account and the rows a
  // first visit creates are both kept out of this table.
  const withoutOwner = where ? `${where} AND u.role NOT IN ('owner', 'guest')` : "WHERE u.role NOT IN ('owner', 'guest')";
  const rows = getDb()
    .prepare(
      `SELECT u.id, u.email, u.display_name, u.role, u.rating, u.created_at, COALESCE(u.active, 1) AS active, COALESCE(u.status, 'active') AS status,
        (SELECT COUNT(*) FROM submissions s WHERE s.owner = 'u:' || u.id) AS attempts,
        u.guest_id, u.last_ip, u.ua, u.first_seen, u.last_seen, u.visits
       FROM users u ${withoutOwner} ORDER BY u.id ASC LIMIT 400`,
    )
    .all(...params) as Row[];
  const total = (getDb().prepare("SELECT COUNT(*) AS n FROM users WHERE role NOT IN ('owner', 'guest')").get() as { n: number }).n;
  const guestRows = rows.filter((row) => row.role === "guest");
  const accountRows = rows.filter((row) => row.role !== "guest");

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="section-head">
        <h1 className="h2">المستخدمون</h1>
        <span className="chip chip-gold">{rows.length} من {total}</span>
      </div>
      <AdminNav active="/ops-7f21c9/users" />

      <Notice code={msg} />

      <form className="card row" style={{ gap: 8, flexWrap: "wrap" }} method="get">
        <input className="input" name="q" defaultValue={q} placeholder="ابحث بالاسم أو الإيميل" style={{ maxWidth: 240 }} />
        <select className="input" name="role" defaultValue={role} style={{ maxWidth: 150 }}>
          <option value="">كل الأدوار</option>
          <option value="student">طالب</option>
          <option value="owner">أدمن</option>
        </select>
        <button type="submit" className="btn btn-sm btn-gold">فلترة</button>
        <a className="btn btn-sm btn-ghost" href="/ops-7f21c9/users">مسح</a>
      </form>

      <details className="card">
        <summary className="small" style={{ cursor: "pointer", fontWeight: 700 }}>أضف مستخدم</summary>
        <form action={addUser} className="stack" style={{ gap: 10, marginTop: 12 }}>
          <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            <label className="stack small" style={{ gap: 4, flex: "1 1 180px" }}>
              الاسم
              <input className="input" name="display_name" required />
            </label>
            <label className="stack small" style={{ gap: 4, flex: "1 1 180px" }}>
              الإيميل
              <input className="input" name="email" type="email" dir="ltr" required />
            </label>
          </div>
          <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            <label className="stack small" style={{ gap: 4, flex: "1 1 150px" }}>
              الدور
              <select className="input" name="role" defaultValue="student">
                <option value="student">طالب</option>
                <option value="owner">أدمن</option>
              </select>
            </label>
            <label className="stack small" style={{ gap: 4, flex: "0 0 auto" }}>
              الحالة
              <span className="row" style={{ gap: 6 }}>
                <input type="checkbox" name="active" defaultChecked /> نشط
              </span>
            </label>
          </div>
          <div className="row">
            <button type="submit" className="btn btn-gold btn-sm">أضف المستخدم</button>
            <span className="tiny muted">الباسورد بيتعمل هنا وبيتبعت على إيميله — مش محتاج تكتبه.</span>
          </div>
        </form>
      </details>

      {rows.length === 0 ? (
        <div className="card tiny muted" style={{ textAlign: "center", padding: 22 }}>
          مفيش مستخدمين مطابقين للفلتر. جرّب مسح البحث أو أضف مستخدم جديد.
        </div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {rows.map((row) => {
            const isSelf = row.id === user.id;
            return (
              <article key={row.id} className="card stack" style={{ gap: 10 }}>
                <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                  <strong className="small">{row.display_name || "بدون اسم"}</strong>
                  <span className="tiny muted" dir="ltr">
                    {row.role === "guest" ? "زائر — من غير إيميل" : row.email}
                  </span>
                  <span className="chip tiny">
                    {row.role === "owner" ? "أدمن" : row.role === "guest" ? "زائر" : "طالب"}
                  </span>
                  <span className={`chip tiny${row.active ? " chip-gold" : ""}`}>{row.active ? "نشط" : "معطّل"}</span>
                  {row.status === "pending" ? <span className="chip tiny chip-gold">بانتظار الموافقة</span> : null}
                  {row.status === "rejected" ? <span className="chip tiny">مرفوض</span> : null}
                  <span className="spacer" />
                  <span className="tiny muted">تقييم {row.rating} · {row.attempts} محاولة · {new Date(row.created_at * 1000).toLocaleDateString("en-GB")}</span>
                </div>

                {isSelf ? (
                  <p className="tiny muted" style={{ margin: 0 }}>ده حسابك: الدور والتعطيل والحذف متاحين لباقي الحسابات فقط.</p>
                ) : (
                  <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                    {row.status === "pending" ? (
                      <>
                        <form action={approveUser}>
                          <input type="hidden" name="id" value={row.id} />
                          <button type="submit" className="btn btn-sm btn-gold">وافق وابعت الباسورد</button>
                        </form>
                        <form action={rejectUser}>
                          <input type="hidden" name="id" value={row.id} />
                          <ConfirmSubmit message={`تأكيد رفض طلب ${row.email}؟ هيوصله إيميل بالرفض.`}>ارفض الطلب</ConfirmSubmit>
                        </form>
                      </>
                    ) : null}
                    {row.status === "active" ? (
                      <form action={resendPassword}>
                        <input type="hidden" name="id" value={row.id} />
                        <button type="submit" className="btn btn-sm btn-ghost">ابعتله باسورده</button>
                      </form>
                    ) : null}
                    <form action={saveUserRole}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="role" value={row.role === "owner" ? "student" : "owner"} />
                      <button type="submit" className="btn btn-sm btn-ghost">
                        {row.role === "owner" ? "حوّله طالب" : "حوّله أدمن"}
                      </button>
                    </form>
                    <form action={setUserActive}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="active" value={row.active ? "0" : "1"} />
                      <button type="submit" className="btn btn-sm btn-ghost">
                        {row.active ? "عطّل الحساب" : "فعّل الحساب"}
                      </button>
                    </form>
                    <form action={setUserPassword} className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                      <input type="hidden" name="id" value={row.id} />
                      <input className="input" name="password" type="text" dir="ltr" placeholder="كلمة سر جديدة" minLength={8} required style={{ maxWidth: 190 }} />
                      <button type="submit" className="btn btn-sm btn-ghost">غيّر كلمة السر</button>
                    </form>
                    <form action={deleteUser}>
                      <input type="hidden" name="id" value={row.id} />
                      <ConfirmSubmit message={`تأكيد حذف حساب ${row.email}؟ لا يمكن الرجوع في الخطوة دي.`}>حذف</ConfirmSubmit>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
