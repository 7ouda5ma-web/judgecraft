import type { Metadata } from "next";
import Link from "next/link";
import { ownerLabel, platformStats, ratingFor, topRatings } from "@/lib/db";
import { currentViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "المتصدرون",
  description: "ترتيب المتدربين على JudgeCraft بالتقييم وعدد المسائل المحلولة.",
  alternates: { canonical: "/leaderboard" },
};

function label(owner: string): string {
  return ownerLabel(owner);
}

export default async function LeaderboardPage() {
  const stats = platformStats();
  const viewer = await currentViewer();
  const rows = topRatings(25);
  const mine = ratingFor(viewer.owner);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">المتصدرون</h1>
        <span className="spacer" />
        <span className="chip tiny"><span className="mono">{stats.submissions}</span> محاولة حتى الآن</span>
      </div>

      {mine ? (
        <div className="card row" style={{ gap: 12 }}>
          <span className="small muted">تقييمك</span>
          <strong className="mono">{mine.rating}</strong>
          <span className="chip tiny"><span className="mono">{mine.solved}</span> مسألة محلولة</span>
          <span className="spacer" />
          <Link href="/weakness" className="btn btn-sm btn-ghost">
            خريطة أخطائي
          </Link>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="card" style={{ padding: 0 }}>
          <div className="problem-table">
            <div className="problem-row board-row" style={{ fontSize: 12, color: "rgb(var(--muted-rgb))" }}>
              <span className="problem-num">#</span>
              <div>المتدرب</div>
              <span>التقييم</span>
            </div>
          </div>
          <div className="empty">
            الترتيب بيبدأ من أول حل مقبول. كل محاولة بتتحسب لصاحبها على طول، والتقييم بيطلع وينزل مع الحل والأخطاء.
          </div>
        </div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div className="problem-table">
            <div className="problem-row board-row" style={{ fontSize: 12, color: "rgb(var(--muted-rgb))" }}>
              <span className="problem-num">#</span>
              <div>المتدرب</div>
              <span>حل</span>
              <span>التقييم</span>
            </div>
            {rows.map((row, index) => (
              <div key={row.owner} className="problem-row board-row">
                <span className="problem-num">{index + 1}</span>
                <div className={row.owner === viewer.owner ? "gold" : undefined}>{label(row.owner)}</div>
                <span>{row.solved}</span>
                <span className="mono board-rating">{row.rating}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="row">
        <Link href="/problems" className="btn btn-gold btn-sm">
          ارفع تقييمك
        </Link>
      </div>
    </div>
  );
}
