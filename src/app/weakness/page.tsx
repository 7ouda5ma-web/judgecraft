import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { weaknessByTopic } from "@/lib/db";
import { GUEST_COOKIE } from "@/lib/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "خريطة أخطائي",
  description: "تصنيف أخطائك حسب الموضوع ونوع الخطأ حتى تعرف ما تكرره.",
  alternates: { canonical: "/weakness" },
};

const VERDICT_LABEL: Record<string, string> = {
  AC: "مقبول",
  WA: "إجابة خطأ",
  TLE: "تجاوز الوقت",
  RTE: "خطأ وقت التشغيل",
  CE: "خطأ في الترجمة",
  OLE: "مخرج أكبر من المسموح",
};

/** Submission timestamps are stored in milliseconds. */
function when(milliseconds: number): string {
  if (!milliseconds) return "";
  const diff = Math.max(0, Math.floor((Date.now() - milliseconds) / 1000));
  if (diff < 60) return "الآن";
  if (diff < 3600) return `قبل ${Math.floor(diff / 60)} دقيقة`;
  if (diff < 86400) return `قبل ${Math.floor(diff / 3600)} ساعة`;
  return `قبل ${Math.floor(diff / 86400)} يوم`;
}

export default async function WeaknessPage() {
  const cookieStore = await cookies();
  const guestId = cookieStore.get(GUEST_COOKIE)?.value ?? "";
  const topics = weaknessByTopic(guestId);
  const failures = topics.reduce((sum, topic) => sum + topic.failures, 0);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">خريطة أخطائي</h1>
        {topics.length > 0 ? <span className="chip chip-gold">{topics.length} موضوع</span> : null}
      </div>

      {topics.length === 0 ? (
        <>
          <div className="empty-card">
            <h2>اعرف نوع خطئك المتكرر</h2>
            <p>
              كل إرسال بيتحفظ بحكمه وموضوعه. أول ما تحل مسألة وتاخد حكم غير مقبول، هتلاقي هنا الموضوع
              اللي محتاج ترجع له، ونوع الخطأ اللي بيتكرر فيه.
            </p>
            <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
              <Link href="/problems" className="btn btn-gold btn-sm">
                ابدأ التدريب
              </Link>
            </div>
          </div>
        </>
      ) : (
        <>
          <p className="muted small" style={{ margin: 0 }}>
            {failures} محاولة غير مقبولة على {topics.length} موضوع، مرتبة بالأكثر تكرارًا. المسألة الواحدة
            بتتحسب على كل موضوع تابع له.
          </p>
          <div className="stack" style={{ gap: 10 }}>
            {topics.map((topic) => (
              <article key={topic.topic} className="card stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 10 }}>
                  <h2 className="h3" style={{ margin: 0 }}>
                    {topic.topic === "general" ? "بدون موضوع" : topic.topic}
                  </h2>
                  <span className="spacer" />
                  <span className="chip tiny">{topic.failures} خطأ</span>
                  <span className="chip tiny">{topic.attempts} محاولة</span>
                </div>
                <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                  {topic.verdicts.map((verdict) => (
                    <span key={verdict.verdict} className="chip tiny">
                      {VERDICT_LABEL[verdict.verdict] ?? verdict.verdict} · {verdict.count}
                    </span>
                  ))}
                </div>
                <div className="row small muted" style={{ gap: 10, flexWrap: "wrap" }}>
                  {topic.lastProblem ? (
                    <span>
                      آخر محاولة:{" "}
                      <Link href={`/problems/${topic.lastProblem.slug}`} className="gold">
                        {topic.lastProblem.title_ar}
                      </Link>
                    </span>
                  ) : null}
                  <span>{when(topic.lastAt)}</span>
                </div>
                <div className="row">
                  <Link href={`/problems?topic=${encodeURIComponent(topic.topic)}`} className="btn btn-sm btn-gold">
                    تدرّب على الموضوع
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
