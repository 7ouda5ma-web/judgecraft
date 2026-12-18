import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { listVisitors } from "@/lib/db";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import AdminNav from "../AdminNav";
import { addPerson, emailPerson, removeVisitor } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "الطلاب والزائرين — لوحة التحكم", robots: { index: false, follow: false } };

const KIND_LABEL: Record<string, string> = {
  owner: "المالك",
  student: "طالب",
  admin: "أدمن",
  guest: "زائر",
  visitor: "زائر",
};

function when(ts: number): string {
  if (!ts) return "—";
  return new Intl.DateTimeFormat("ar-EG", {
    timeZone: "Africa/Cairo",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(ts * 1000));
}

export default async function AdminVisitors() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const rows = listVisitors(200);
  const accounts = rows.filter((row) => row.email).length;

  return (
    <main className="stack" style={{ gap: 16 }}>
      <AdminNav active="/ops-7f21c9/visitors" />

      <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
        <h1 className="h2" style={{ margin: 0 }}>الطلاب والزائرين</h1>
        <span className="spacer" />
        <span className="pill">{rows.length} شخص</span>
        <span className="pill">{accounts} بحساب</span>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        كل زيارة للموقع بتتسجل: الوقت والصفحة والجهاز، وهوية الزائر من كوكي المنصة. الزائر من غير إيميل
        بيفضل «زائر»، وأول ما يعمل حساب أو يدخل بإيميله بيتحوّل لطالب وسجل زياراته بيتربط بحسابه.
      </p>

      <article className="card stack" style={{ gap: 10 }}>
        <strong className="small">أضف شخص</strong>
        <form action={addPerson} className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <input className="input" name="name" placeholder="الاسم" style={{ maxWidth: 200 }} />
          <input className="input" name="email" type="email" placeholder="الإيميل (اختياري)" style={{ maxWidth: 260 }} dir="ltr" />
          <button className="btn btn-gold btn-sm" type="submit">أضف</button>
        </form>
        <span className="tiny muted">
          لو كتبت إيميل، الحساب بيتعمل كطالب والباسورد بيتبعتله على إيميله فورًا. من غير إيميل، بيفضل سجل زائر.
        </span>
      </article>

      <div className="card" style={{ overflowX: "auto" }}>
        <table className="table" style={{ width: "100%", minWidth: 860 }}>
          <thead>
            <tr>
              <th>الإيميل</th>
              <th>الاسم</th>
              <th>النوع</th>
              <th>أول زيارة</th>
              <th>آخر زيارة</th>
              <th>عدد الزيارات</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="tiny muted">لسه مفيش زيارات مسجلة.</td>
              </tr>
            ) : null}
            {rows.map((row) => (
              <tr key={row.visitor}>
                <td dir="ltr" className="tiny">{row.email || "—"}</td>
                <td className="small">{row.name || "—"}</td>
                <td className="small">{KIND_LABEL[row.role] ?? row.role}</td>
                <td className="tiny muted">{when(row.firstAt)}</td>
                <td className="tiny muted">{when(row.lastAt)}</td>
                <td className="small">{row.visits}</td>
                <td>
                  <div className="stack" style={{ gap: 6 }}>
                    <form action={removeVisitor}>
                      <input type="hidden" name="visitor" value={row.visitor} />
                      <ConfirmSubmit
                        message={row.email ? "هيتشال سجل زيارات الشخص ده. حسابه بيفضل موجود." : "هيتشال الزائر ده وسجل زياراته."}
                        className="btn btn-ghost btn-sm"
                      >
                        حذف
                      </ConfirmSubmit>
                    </form>
                    {row.email ? (
                      <details>
                        <summary className="tiny" style={{ cursor: "pointer" }}>ابعت إيميل</summary>
                        <form action={emailPerson} className="stack" style={{ gap: 6, marginTop: 6, minWidth: 240 }}>
                          <input type="hidden" name="to" value={row.email} />
                          <input className="input" name="subject" placeholder="الموضوع" required />
                          <textarea className="input" name="body" placeholder="نص الرسالة" rows={3} required />
                          <button className="btn btn-sm btn-gold" type="submit">إرسال</button>
                        </form>
                      </details>
                    ) : (
                      <span className="tiny muted">مفيش إيميل</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
