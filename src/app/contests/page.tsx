import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { collectionJsonLd, pageMeta } from "@/lib/seo";
import Link from "next/link";
import { contestState, listContests } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: 'المسابقات — JudgeCraft',
  description: 'مسابقات برمجية بترتيب حي ونقاط وجزاء على وقت الحل.',
  path: '/contests',
});

const STATE_LABEL: Record<string, string> = {
  running: "جارية الآن",
  upcoming: "قادمة",
  ended: "منتهية",
};

function formatDate(seconds: number): string {
  return new Date(seconds * 1000).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
}

export default function ContestsPage() {
  const contests = listContests();
  return (
    <>
      <JsonLd data={collectionJsonLd({ name: "المسابقات — JudgeCraft", description: "مسابقات برمجية بترتيب حي ونقاط وجزاء على وقت الحل.", path: "/contests" })} />
      <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">المسابقات</h1>
        {contests.length > 0 ? <span className="chip chip-gold">{contests.length} مسابقة</span> : null}
      </div>

      {contests.length === 0 ? (
        <div className="empty-card">
          <h2>لا توجد مسابقة بعد</h2>
          <p>
            المسابقة بتظهر هنا أول ما تتضاف من لوحة التحكم: مسائلها، وقت بدايتها ونهايتها، وترتيب مباشر بترتيب
            ICPC — عدد المسائل المحلولة ثم الجزاء الزمني. حتى ذلك الحين، تدرّب على بنك المسائل.
          </p>
          <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
            <Link href="/problems" className="btn btn-gold btn-sm">
              اذهب إلى المسائل
            </Link>
          </div>
        </div>
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          {contests.map((contest) => {
            const state = contestState(contest);
            return (
              <article key={contest.id} className="card stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 10 }}>
                  <h2 className="h3" style={{ margin: 0 }}>
                    <Link href={`/contests/${contest.slug}`} className="gold">
                      {contest.title_ar}
                    </Link>
                  </h2>
                  <span className="spacer" />
                  <span className={`chip tiny${state === "running" ? " chip-gold" : ""}`}>{STATE_LABEL[state]}</span>
                  <span className="chip tiny">{contest.problem_count} مسألة</span>
                </div>
                {contest.description_ar ? <p className="small muted" style={{ margin: 0 }}>{contest.description_ar}</p> : null}
                <p className="tiny muted mono" style={{ margin: 0 }}>
                  {formatDate(contest.starts_at)} — {formatDate(contest.ends_at)}
                </p>
                <div className="row">
                  <Link href={`/contests/${contest.slug}`} className="btn btn-sm btn-gold">
                    افتح المسابقة
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
      </>
  );
}
