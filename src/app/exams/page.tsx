import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { listQuizzes } from "@/lib/db";
import { tidyText } from "@/lib/text";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: 'الامتحانات — JudgeCraft',
  description: 'امتحانات قصيرة على كل صندوق منهجي مع تصحيح فوري.',
  path: '/exams',
});

export default function ExamsPage() {
  const quizzes = listQuizzes();
  const groups: { slug: string; title: string; items: typeof quizzes }[] = [];
  for (const quiz of quizzes) {
    const group = groups.find((item) => item.slug === quiz.box_slug);
    if (group) group.items.push(quiz);
    else groups.push({ slug: quiz.box_slug, title: quiz.box_title, items: [quiz] });
  }
  const questionTotal = quizzes.reduce((sum, quiz) => sum + quiz.question_count, 0);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="section-head">
        <h1 className="h2">الامتحانات</h1>
        <span className="chip chip-gold">
          {quizzes.length} امتحان · {questionTotal} سؤال
        </span>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        امتحان قصير بعد كل درس، بدرجة نجاح وتصحيح فوري وشرح لكل سؤال. افتح أي امتحان وجاوب أسئلته، وهتشوف
        نتيجتك على طول.
      </p>

      {groups.length === 0 ? (
        <div className="empty-card">
          <h2>لسه مفيش امتحانات</h2>
          <p>الامتحانات بتظهر هنا أول ما تتحمّل مواد المنهج.</p>
        </div>
      ) : null}

      <div className="stack" style={{ gap: 16 }}>
        {groups.map((group) => (
          <section key={group.slug} className="card stack" style={{ gap: 10 }}>
            <div className="row">
              <h2 className="h3" style={{ margin: 0 }}>
                <Link href={`/boxes/${group.slug}`} className="gold">
                  {tidyText(group.title)}
                </Link>
              </h2>
              <span className="spacer" />
              <span className="chip tiny">{group.items.length} امتحان</span>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              {group.items.map((quiz) => (
                <div
                  key={quiz.slug}
                  className="row"
                  style={{ gap: 10, padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 12 }}
                >
                  <div className="stack" style={{ gap: 2 }}>
                    <Link href={`/materials/${quiz.material_id}#quiz`} style={{ fontWeight: 600 }}>
                      {quiz.title_ar || quiz.slug}
                    </Link>
                    <span className="tiny muted">
                      {quiz.question_count} سؤال · النجاح {quiz.pass_pct}%
                    </span>
                  </div>
                  <span className="spacer" />
                  <Link href={`/materials/${quiz.material_id}#quiz`} className="btn btn-sm btn-gold">
                    ابدأ الامتحان
                  </Link>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
