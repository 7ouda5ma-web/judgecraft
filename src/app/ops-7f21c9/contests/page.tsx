import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { contestState, getDb } from "@/lib/db";
import AdminNav from "../AdminNav";
import { createContest, deleteContest, updateContest } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "المسابقات", robots: { index: false, follow: false } };

const STATE_AR: Record<string, string> = { running: "جارية الآن", upcoming: "قادمة", ended: "منتهية" };

/** The datetime-local input wants a local wall-clock value without a zone. */
function toLocalInput(seconds: number): string {
  const date = new Date(seconds * 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function when(seconds: number): string {
  return new Date(seconds * 1000).toLocaleString("ar-EG", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
}

export default async function AdminContests() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const contests = getDb()
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM contest_problems cp WHERE cp.contest_id = c.id) AS problem_count,
        (SELECT COUNT(DISTINCT s.guest_id) FROM submissions s
          WHERE s.problem_id IN (SELECT p.id FROM problems p JOIN contest_problems cp ON cp.problem_slug = p.slug WHERE cp.contest_id = c.id)
            AND s.created_at >= c.starts_at * 1000 AND s.created_at <= c.ends_at * 1000) AS participants
       FROM contests c ORDER BY c.starts_at DESC`,
    )
    .all() as { id: number; slug: string; title_ar: string; description_ar: string; starts_at: number; ends_at: number; problem_count: number; participants: number }[];

  return (
    <div className="stack" style={{ gap: 16 }}>
      <h1 className="h2" style={{ margin: 0 }}>المسابقات</h1>
      <AdminNav active="/ops-7f21c9/contests" />

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div className="admin-list-head">المسابقات ({contests.length})</div>
        {contests.length === 0 ? (
          <div className="tiny muted" style={{ padding: 18, textAlign: "center" }}>مفيش مسابقات لسه.</div>
        ) : (
          contests.map((contest) => {
            const state = contestState(contest);
            return (
              <div key={contest.id} className="admin-list-row" style={{ flexWrap: "wrap", gap: 8 }}>
                <a className="gold small" href={`/contests/${contest.slug}`}>{contest.title_ar}</a>
                <span className="chip tiny">{STATE_AR[state] ?? state}</span>
                <span className="tiny muted">البداية: {when(contest.starts_at)}</span>
                <span className="tiny muted">النهاية: {when(contest.ends_at)}</span>
                <span className="chip tiny">{contest.problem_count} مسائل</span>
                <span className="chip tiny">{contest.participants} مشاركين</span>
                <span className="spacer" />
                <form action={deleteContest}>
                  <input type="hidden" name="slug" value={contest.slug} />
                  <button type="submit" className="btn btn-sm btn-ghost">حذف</button>
                </form>
                <details style={{ width: "100%" }}>
                  <summary className="tiny" style={{ cursor: "pointer" }}>تعديل</summary>
                  <form action={updateContest} className="stack" style={{ gap: 8, marginTop: 8 }}>
                    <input type="hidden" name="slug" value={contest.slug} />
                    <input className="input" name="title_ar" defaultValue={contest.title_ar} required />
                    <input className="input" name="description_ar" defaultValue={contest.description_ar ?? ""} placeholder="الوصف" />
                    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                      <label className="tiny muted">البداية
                        <input className="input" type="datetime-local" name="starts_at" defaultValue={toLocalInput(contest.starts_at)} required />
                      </label>
                      <label className="tiny muted">النهاية
                        <input className="input" type="datetime-local" name="ends_at" defaultValue={toLocalInput(contest.ends_at)} required />
                      </label>
                    </div>
                    <div className="row">
                      <button type="submit" className="btn btn-gold btn-sm">حفظ التعديل</button>
                    </div>
                  </form>
                </details>
              </div>
            );
          })
        )}
      </div>

      <form action={createContest} className="card stack" style={{ gap: 10 }}>
        <h2 className="h3" style={{ margin: 0 }}>مسابقة جديدة</h2>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <input name="title_ar" className="input" placeholder="عنوان المسابقة" required />
          <input name="slug" className="input" placeholder="batu-week-2" dir="ltr" required />
        </div>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <label className="tiny muted">البداية <input name="starts_at" type="datetime-local" className="input" required /></label>
          <label className="tiny muted">النهاية <input name="ends_at" type="datetime-local" className="input" required /></label>
        </div>
        <input name="description_ar" className="input" placeholder="وصف مختصر" />
        <input name="problems" className="input" dir="ltr" placeholder="activity-selection, alternating-sum" />
        <div className="row">
          <button type="submit" className="btn btn-gold btn-sm">أنشئ المسابقة</button>
        </div>
      </form>
    </div>
  );
}
