import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { curriculumStats, getDb, platformStats } from "@/lib/db";
import AdminNav from "./AdminNav";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "لوحة التحكم",
  robots: { index: false, follow: false },
};

export default async function AdminDashboard() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const db = getDb();
  const stats = platformStats();
  const curriculum = curriculumStats();
  const users = db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  const recent = db
    .prepare(
      `SELECT s.verdict, s.language, s.created_at, p.title_ar
       FROM submissions s JOIN problems p ON p.id = s.problem_id
       ORDER BY s.created_at DESC LIMIT 8`,
    )
    .all() as { verdict: string; language: string; created_at: number; title_ar: string }[];

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">لوحة التحكم</h1>
        <span className="chip chip-gold">مالك</span>
        <span className="spacer" />
        <span className="tiny muted">{user.email}</span>
        <form action="/api/auth/logout" method="post">
          <button className="btn btn-sm btn-ghost" type="submit">
            خروج
          </button>
        </form>
      </div>

      <AdminNav active="/ops-7f21c9" />

      <section className="stat-row">
        <div className="stat">
          <div className="stat-num">{stats.problems}</div>
          <div className="stat-label">مسألة</div>
        </div>
        <div className="stat">
          <div className="stat-num">{stats.tests}</div>
          <div className="stat-label">اختبار</div>
        </div>
        <div className="stat">
          <div className="stat-num">{curriculum.materials}</div>
          <div className="stat-label">مادة منهجية</div>
        </div>
        <div className="stat">
          <div className="stat-num">{users.n}</div>
          <div className="stat-label">حساب</div>
        </div>
      </section>

      <section className="card stack" style={{ gap: 8 }}>
        <h2 className="h3">أحدث الإرسالات</h2>
        {recent.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>
            لا توجد إرسالات بعد.
          </p>
        ) : (
          <div className="problem-table">
            {recent.map((row, index) => (
              <div key={index} className="problem-row">
                <span className="problem-num">{row.language === "cpp" ? "C++" : "PY"}</span>
                <div className="problem-title">{row.title_ar}</div>
                <span className={`chip ${row.verdict === "AC" ? "chip-easy" : "chip-hard"}`}>{row.verdict}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="row">
        <Link href="/problems" className="btn btn-sm">
          المسائل
        </Link>
        <Link href="/" className="btn btn-sm btn-ghost">
          الموقع
        </Link>
      </section>
    </div>
  );
}
