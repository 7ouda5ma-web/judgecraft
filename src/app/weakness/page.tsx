import type { Metadata } from "next";
import Link from "next/link";
import { topicAr } from "@/lib/topics-ar";
import { cookies } from "next/headers";
import { recentDiagnoses, weaknessByCategory, weaknessByTopic, weaknessSummary } from "@/lib/db";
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

const CATEGORY_LABEL: Record<string, string> = {
  off_by_one: "حدود وفهارس",
  overflow: "تجاوز سعة الأعداد",
  complexity: "تعقيد الوقت",
  edge_case: "حالة حدّية",
  wrong_output: "شكل المخرج",
  runtime_error: "خطأ وقت التشغيل",
  compile_error: "خطأ في الترجمة",
  other: "غير مصنّف",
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
  const categories = weaknessByCategory(guestId);
  const summary = weaknessSummary(guestId);
  const diagnoses = recentDiagnoses(guestId);
  const failures = topics.reduce((sum, topic) => sum + topic.failures, 0);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">خريطة أخطائي</h1>
        <span className="chip tiny">إجمالي الأخطاء المصنّفة: {summary.classified}</span>
        <span className="chip tiny">أنواع مختلفة من الأخطاء: {summary.kinds}</span>
        <span className="chip tiny">مسائل محلولة: {summary.solved}</span>
        {topics.length > 0 ? <span className="chip chip-gold">{topics.length} موضوع</span> : null}
      </div>

      {topics.length === 0 ? (
        <>
          <div className="empty-card">
            <h2>اعرف نوع خطئك المتكرر</h2>
            <p>
              كل إرسال بيتحفظ بحكمه وموضوعه. أول ما تحل مسألة وتاخد حكم غير مقبول، الموضوع بيظهر هنا فورًا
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
          {diagnoses.length > 0 ? (
            <section className="card stack" style={{ gap: 10 }}>
              <div className="row">
                <h2 className="h3" style={{ margin: 0 }}>
                  أحدث التشخيصات
                </h2>
                <span className="spacer" />
                <span className="tiny muted">سطر واحد لكل محاولة، من الحكم والاختبار اللي فشل</span>
              </div>
              {diagnoses.map((item) => (
                <div key={item.id} className="stack" style={{ gap: 4, paddingBottom: 8, borderBottom: "1px solid var(--line)" }}>
                  <div className="row small" style={{ gap: 8, flexWrap: "wrap" }}>
                    <span className="chip tiny">{item.category}</span>
                    <Link href={`/problems/${item.slug}`} className="gold">
                      {item.title_ar}
                    </Link>
                    <span className="tiny muted">{VERDICT_LABEL[item.verdict] ?? item.verdict}</span>
                    <span className="spacer" />
                    <span className="tiny muted">{when(item.created_at)}</span>
                  </div>
                  <p className="small" style={{ margin: 0 }}>
                    {item.diagnosis}
                  </p>
                </div>
              ))}
            </section>
          ) : null}

          {categories.length > 0 ? (
            <section className="card stack" style={{ gap: 10 }}>
              <div className="row">
                <h2 className="h3" style={{ margin: 0 }}>
                  أخطائي حسب النوع
                </h2>
                <span className="spacer" />
                <span className="tiny muted">من تصنيف شرحك لكل محاولة</span>
              </div>
              {categories.map((category) => (
                <div
                  key={category.category}
                  className="stack"
                  style={{ gap: 6, paddingBottom: 10, borderBottom: "1px solid var(--line)" }}
                >
                  <div className="row small" style={{ gap: 8, flexWrap: "wrap" }}>
                    <span className="chip chip-gold tiny">{CATEGORY_LABEL[category.category] ?? category.category}</span>
                    <span className="chip tiny">{category.mistakes} محاولة</span>
                    <span className="chip tiny">{category.problems} مسألة</span>
                    {category.reflected > 0 ? (
                      <span className="chip tiny">{category.reflected} بشرحك</span>
                    ) : (
                      <span className="tiny muted">لسه مفيش شرح مكتوب في النوع ده</span>
                    )}
                    <span className="spacer" />
                    <span className="tiny muted">{when(category.lastAt)}</span>
                  </div>
                  {category.notes.map((entry) => (
                    <p key={`${entry.slug}-${entry.at}`} className="small" style={{ margin: 0 }}>
                      <Link href={`/problems/${entry.slug}`} className="gold">
                        {entry.title_ar}
                      </Link>
                      {" — "}
                      {entry.note}
                    </p>
                  ))}
                </div>
              ))}
            </section>
          ) : null}

          <div className="stack" style={{ gap: 10 }}>
            <h2 className="h3" style={{ margin: 0 }}>
              حسب الموضوع
            </h2>
            {topics.map((topic) => (
              <article key={topic.topic} className="card stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 10 }}>
                  <h2 className="h3" style={{ margin: 0 }}>
                    {topicAr(topic.topic)}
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
