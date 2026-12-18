import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { platformStats, ratingFor, topRatings } from "@/lib/db";
import { GUEST_COOKIE } from "@/lib/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "المتصدرون",
  description: "ترتيب المتدربين على JudgeCraft بالتقييم وعدد المسائل المحلولة.",
  alternates: { canonical: "/leaderboard" },
};

function label(guestId: string): string {
  return `متدرب ${guestId.slice(-4)}`;
}

export default async function LeaderboardPage() {
  const stats = platformStats();
  const cookieStore = await cookies();
  const guestId = cookieStore.get(GUEST_COOKIE)?.value ?? "";
  const rows = topRatings(25);
  const mine = ratingFor(guestId);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">المتصدرون</h1>
        <span className="spacer" />
        <span className="chip tiny"><span className="mono">{stats.submissions}</span> إرسالًا حتى الآن</span>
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
            <div className="problem-row" style={{ fontSize: 12, color: "rgb(var(--muted-rgb))" }}>
              <span className="problem-num">#</span>
              <div>المتدرب</div>
              <span>التقييم</span>
            </div>
          </div>
          <div className="empty">
            الترتيب بيبدأ من أول حل مقبول. كل إرسال بيتحسب لصاحبه على طول، والتقييم بيطلع وينزل مع الحل والأخطاء.
          </div>
        </div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div className="problem-table">
            <div className="problem-row" style={{ fontSize: 12, color: "rgb(var(--muted-rgb))" }}>
              <span className="problem-num">#</span>
              <div>المتدرب</div>
              <span>حل</span>
              <span>التقييم</span>
            </div>
            {rows.map((row, index) => (
              <div key={row.guest_id} className="problem-row">
                <span className="problem-num">{index + 1}</span>
                <div className={row.guest_id === guestId ? "gold" : undefined}>{label(row.guest_id)}</div>
                <span>{row.solved}</span>
                <span className="mono">{row.rating}</span>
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
