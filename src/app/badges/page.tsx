import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { currentViewer } from "@/lib/viewer";
import { badgesFor } from "@/lib/badges";
import { progressOverview } from "@/lib/progress";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: "شاراتي — JudgeCraft",
  description: "الشارات اللي كسبتها من الدروس والكويزات وتحدي اليوم، محسوبة من شغلك الحقيقي على حسابك.",
  path: "/badges",
});

export default async function BadgesPage() {
  const viewer = await currentViewer();
  const user = viewer.user;
  const badges = badgesFor(viewer.owner);
  const overview = progressOverview(viewer.owner);
  const earned = badges.filter((badge) => badge.earned).length;

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">شاراتي</h1>
        <span className="chip chip-gold">
          {earned} من {badges.length}
        </span>
      </div>

      {!user ? (
        <section className="card stack" style={{ gap: 8 }}>
          <p className="small" style={{ margin: 0 }}>
            شاراتك بتتحسب من شغلك على المتصفح ده: {overview.lessonsDone} درس خلصته · {overview.quizzesTaken} محاولة كويز ·{" "}
            {overview.quizzesPassed} كويز ناجح.
          </p>
          <p className="tiny muted" style={{ margin: 0 }}>
            لو عملت حساب، كل اللي عملته هنا ينتقل معاك على حسابك وعلى أي جهاز.
          </p>
        </section>
      ) : (
        <section className="card stack" style={{ gap: 6 }}>
          <p className="small" style={{ margin: 0 }}>
            شغلك على الحساب: {overview.lessonsDone} درس خلصته · {overview.quizzesTaken} محاولة كويز ·{" "}
            {overview.quizzesPassed} كويز ناجح.
          </p>
          <p className="tiny muted" style={{ margin: 0 }}>
            كل شارة بتتحسب من الداتا نفسها، مفيش شارة بتتاخد من غير شغل.
          </p>
        </section>
      )}

      <section className="badge-grid">
        {badges.map((badge) => {
          const pct = Math.min(100, Math.round((badge.now / badge.target) * 100));
          return (
            <article key={badge.id} className={badge.earned ? "card badge-card badge-earned" : "card badge-card"}>
              <div className="row" style={{ gap: 8 }}>
                <span className={badge.earned ? "badge-medal on" : "badge-medal"} aria-hidden="true">
                  ★
                </span>
                <h2 className="h3" style={{ margin: 0 }}>
                  {badge.title}
                </h2>
                <span className="spacer" />
                <span className="chip tiny">{badge.earned ? "اتكسبت" : `${badge.now}/${badge.target}`}</span>
              </div>
              <p className="small muted" style={{ margin: 0 }}>
                {badge.desc}
              </p>
              <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <span className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
