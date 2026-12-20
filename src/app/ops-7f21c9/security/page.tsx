import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { countFlags, recentAudit, recentFlags } from "@/lib/db";
import AdminNav from "../AdminNav";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "الأمان — لوحة التحكم", robots: { index: false, follow: false } };

function when(ms: number): string {
  return new Date(ms).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" });
}

export default async function AdminSecurity() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const auditRows = recentAudit(40);
  const flags = recentFlags(25);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="section-head">
        <h1 className="h2">الأمان</h1>
        <span className="chip chip-gold">{countFlags()} بلاغ</span>
      </div>
      <AdminNav active="/ops-7f21c9/security" />

      <section className="card stack" style={{ gap: 8 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          بلاغات الإرسالات
        </h2>
        <p className="tiny muted" style={{ margin: 0 }}>
          يُبلَّغ هنا لما يتكرر نفس جسم الحل على نفس المسألة من أي متدرب.
        </p>
        {flags.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>
            لا توجد بلاغات.
          </p>
        ) : (
          <div className="problem-table">
            {flags.map((flag) => (
              <div key={flag.id} className="problem-row">
                <span className="problem-num">{flag.id}</span>
                <div>
                  <div className="small mono">{flag.kind}</div>
                  <div className="tiny muted">{flag.detail}</div>
                </div>
                <span className="tiny muted mono">{flag.submission_id.slice(0, 8)}</span>
                <span className="tiny muted">{when(flag.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card stack" style={{ gap: 8 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          سجل التغييرات
        </h2>
        {auditRows.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>
            لا توجد تغييرات مسجّلة بعد.
          </p>
        ) : (
          <div className="problem-table">
            {auditRows.map((row) => (
              <div key={row.id} className="problem-row">
                <span className="problem-num">{row.id}</span>
                <div>
                  <div className="small mono">{row.action}</div>
                  <div className="tiny muted">{row.detail || row.target}</div>
                </div>
                <span className="tiny muted" dir="ltr">
                  {row.actor}
                </span>
                <span className="tiny muted">{when(row.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
