import type { Metadata } from "next";
import Link from "next/link";
import { platformStats } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "المتصدرون",
  description: "ترتيب المتدربين على JudgeCraft بالنقاط وعدد المسائل المحلولة.",
  alternates: { canonical: "/leaderboard" },
};

export default function LeaderboardPage() {
  const stats = platformStats();
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">المتصدرون</h1>
        <span className="spacer" />
        <span className="chip tiny">{stats.submissions} إرسالًا حتى الآن</span>
      </div>
      <div className="card" style={{ padding: 0 }}>
        <div className="problem-table">
          <div className="problem-row" style={{ fontSize: 12, color: "rgb(var(--muted-rgb))" }}>
            <span className="problem-num">#</span>
            <div>المتدرب</div>
            <span>النقاط</span>
          </div>
        </div>
        <div className="empty">
          الترتيب يبدأ عندما تصبح الحسابات مفعّلة. كل إرسال الآن يُسجَّل ويُحتسب لصاحبه عند فتح الحساب.
        </div>
      </div>
      <div className="row">
        <Link href="/problems" className="btn btn-gold btn-sm">
          كن أول من يصعد
        </Link>
      </div>
    </div>
  );
}
