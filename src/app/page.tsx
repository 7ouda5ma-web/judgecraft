import Link from "next/link";
import { allTopics, difficultyCounts, listProblems, platformStats } from "@/lib/db";

export const dynamic = "force-dynamic";

const DIFFICULTY_LABEL: Record<string, string> = { easy: "سهل", medium: "متوسط", hard: "صعب" };

export default function HomePage() {
  const stats = platformStats();
  const counts = difficultyCounts();
  const topics = allTopics().slice(0, 6);
  const problems = listProblems().slice(0, 5);

  return (
    <div className="stack" style={{ gap: 26 }}>
      <section className="hero stack">
        <span className="hero-eyebrow">● تدريب ICPC بالعربية</span>
        <h1 className="h1">
          تدرّب على المسائل،
          <br />
          ودع <span className="gold">سقراط</span> يرشدك إلى خطئك.
        </h1>
        <div className="rule" />
        <p>
          منصة تدريب عربية للبرمجة التنافسية. اكتب حلك بلغة بايثون أو C++، وسيصدر الحكم فورًا من مصحّح حقيقي
          على كل اختبارات المسألة. وإن أخطأت، يسألك سقراط سؤالًا واحدًا في كل مرة حتى تكتشف الخطأ بنفسك،
          دون أن يعطيك الحل أبدًا.
        </p>
        <div className="row">
          <Link href="/problems" className="btn btn-gold">
            ابدأ التدريب الآن
          </Link>
          <a href="/api/health" className="btn btn-ghost">
            حالة المصحّح
          </a>
        </div>
      </section>

      <section className="stat-row">
        <div className="stat">
          <div className="stat-num">{stats.problems}</div>
          <div className="stat-label">مسألة جاهزة</div>
        </div>
        <div className="stat">
          <div className="stat-num">{stats.tests}</div>
          <div className="stat-label">اختبار حقيقي</div>
        </div>
        <div className="stat">
          <div className="stat-num">{counts.easy}</div>
          <div className="stat-label">مسألة سهلة للبداية</div>
        </div>
        <div className="stat">
          <div className="stat-num">2</div>
          <div className="stat-label">لغات: بايثون وC++</div>
        </div>
      </section>

      <section className="feature-grid">
        <article className="card card-gold">
          <h2 className="h3 gold">مصحّح حقيقي</h2>
          <p className="soft small">
            يُترجم كود C++ ويُشغّل بايثون داخل حدود زمنية وذاكرية، ويقارن مخرجك بالمتوقع على كل الاختبارات،
            ثم يخبرك بأول اختبار فشل.
          </p>
        </article>
        <article className="card">
          <h2 className="h3">سقراط لا يعطيك الحل</h2>
          <p className="soft small">
            مدرب يرى كودك ونتيجة إرسالك، ويرد بسؤال واحد قصير في كل مرة. كل رد يمر على فلتر يمنع تسريب الكود
            أو الحل.
          </p>
        </article>
        <article className="card">
          <h2 className="h3">بدون تسجيل</h2>
          <p className="soft small">اقرأ المسائل وأرسل الحلول مباشرة. لا حساب، لا بريد، ولا انتظار موافقة.</p>
        </article>
      </section>

      <section className="stack">
        <div className="row">
          <h2 className="h2">أحدث المسائل</h2>
          <span className="spacer" />
          <Link href="/problems" className="btn btn-sm btn-ghost">
            كل المسائل
          </Link>
        </div>
        <div className="card" style={{ padding: 0 }}>
          <div className="problem-table">
            {problems.map((problem) => (
              <div key={problem.slug} className="problem-row">
                <span className="problem-num">#{problem.position + 1}</span>
                <div>
                  <Link href={`/problems/${problem.slug}`} className="problem-title">
                    {problem.title_ar}
                  </Link>
                  <div className="problem-topics">
                    {problem.topics.slice(0, 3).map((topic) => (
                      <span key={topic} className="chip tiny">
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
                <span className={`chip chip-${problem.difficulty}`}>{DIFFICULTY_LABEL[problem.difficulty]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="stack">
        <h2 className="h2">الموضوعات</h2>
        <div className="filter-group">
          {topics.map((topic) => (
            <Link key={topic.topic} href={`/problems?topic=${encodeURIComponent(topic.topic)}`} className="filter-chip">
              {topic.topic} · {topic.count}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
