import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { collectionJsonLd, pageMeta } from "@/lib/seo";
import Link from "next/link";
import { topicAr } from "@/lib/topics-ar";
import ScrollToResults from "@/components/ScrollToResults";
import TopicFilter from "@/components/TopicFilter";
import { allTopics, difficultyCounts, listProblems, solvedSlugsForOwner } from "@/lib/db";
import { currentViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: 'المسائل — JudgeCraft',
  description: 'أكثر من ٣٥٠ مسألة برمجة بالعربية مع مصحّح آلي بخمس لغات: Python وC++ وC وJava وJavaScript.',
  path: '/problems',
});

const DIFFICULTIES = [
  { key: "easy", label: "سهل" },
  { key: "medium", label: "متوسط" },
  { key: "hard", label: "صعب" },
];

interface PageProps {
  searchParams: Promise<{ q?: string; difficulty?: string; topic?: string }>;
}

function buildHref(params: { q?: string; difficulty?: string; topic?: string }) {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.difficulty) search.set("difficulty", params.difficulty);
  if (params.topic) search.set("topic", params.topic);
  const qs = search.toString();
  return qs ? `/problems?${qs}` : "/problems";
}

export default async function ProblemsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const q = params.q?.trim() || "";
  const difficulty = params.difficulty || "";
  const topic = params.topic || "";

  const problems = listProblems({ q, difficulty, topic });
  // Solved problems are read from the student's own submissions, so the tick
  // follows the account and not the browser.
  const viewer = await currentViewer();
  const solved = solvedSlugsForOwner(viewer.owner);
  const topics = allTopics();
  const counts = difficultyCounts();
  const filtered = Boolean(q || difficulty || topic);

  return (
    <>
      <JsonLd data={collectionJsonLd({ name: "المسائل — JudgeCraft", description: "أكثر من ٣٥٠ مسألة برمجة بالعربية مع مصحّح آلي بخمس لغات.", path: "/problems" })} />
      <div className="stack" style={{ gap: 20 }}>
      <header className="stack" style={{ gap: 8 }}>
        <div className="row">
          <h1 className="h2">المسائل</h1>
          <span className="chip chip-gold">{problems.length} مسألة</span>
          {filtered ? (
            <Link href="/problems" className="btn btn-sm btn-ghost">
              إزالة الفلاتر
            </Link>
          ) : null}
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          اختر مسألة، اكتب حلك، وأرسله ليصدر الحكم من المصحّح على كل اختباراتها.
        </p>
      </header>

      <section className="card filters">
        <form action="/problems" method="get" className="row" style={{ gap: 8 }}>
          <input
            className="search-input"
            type="search"
            name="q"
            defaultValue={q}
            placeholder="ابحث بالاسم أو الموضوع: ماث، مصفوفات، dp…"
            aria-label="ابحث في المسائل"
            style={{ flex: 1, minWidth: 200 }}
          />
          {difficulty ? <input type="hidden" name="difficulty" value={difficulty} /> : null}
          {topic ? <input type="hidden" name="topic" value={topic} /> : null}
          <button className="btn btn-gold" type="submit">
            بحث
          </button>
        </form>

        <div className="row" style={{ gap: 10 }}>
          <span className="tiny muted">الصعوبة</span>
          <div className="filter-group">
            <Link href={buildHref({ q, topic })} className="filter-chip" data-on={!difficulty}>
              الكل
            </Link>
            {DIFFICULTIES.map((item) => (
              <Link
                key={item.key}
                href={buildHref({ q, topic, difficulty: item.key })}
                className="filter-chip"
                data-on={difficulty === item.key}
              >
                {item.label} · {counts[item.key] ?? 0}
              </Link>
            ))}
          </div>
        </div>

        <div className="row" style={{ gap: 10, alignItems: "flex-start" }}>
          <span className="tiny muted" style={{ paddingTop: 6 }}>
            الموضوع
          </span>
          <div className="stack" style={{ gap: 6, flex: 1, minWidth: 0 }}>
            <TopicFilter
              items={topics.map((item) => ({ topic: item.topic, label: topicAr(item.topic), count: item.count }))}
              active={topic}
              q={q}
              difficulty={difficulty}
            />
            <span className="tiny muted">
              المسألة قد تنتمي لأكثر من موضوع، فمجموع أرقام المواضيع أكبر من عدد المسائل.
            </span>
          </div>
        </div>
      </section>

      {filtered ? <ScrollToResults id="results" /> : null}

      <section className="card" id="results" style={{ padding: 0 }}>
        {problems.length === 0 ? (
          <div className="empty">
            لا توجد مسألة تطابق هذا البحث.
            <div style={{ marginTop: 10 }}>
              <Link href="/problems" className="btn btn-sm">
                اعرض كل المسائل
              </Link>
            </div>
          </div>
        ) : (
          <div className="problem-table">
            {problems.map((problem) => (
              <Link key={problem.slug} href={`/problems/${problem.slug}`} className="problem-row">
                <span className="problem-num">#{problem.position + 1}</span>
                <div>
                  <span className="problem-title">{problem.title_ar}</span>
                  <div className="problem-topics">
                    <span className="tiny muted" dir="ltr">{problem.title_en}</span>
                    {problem.topics.map((item) => (
                      <span key={item} className="chip tiny">
                        {topicAr(item)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="problem-side">
                  {solved.has(problem.slug) ? <span className="chip chip-easy" title="محلولة على حسابك">✓ محلولة</span> : null}
                  <span className={`chip chip-${problem.difficulty}`}>
                    {DIFFICULTIES.find((d) => d.key === problem.difficulty)?.label ?? problem.difficulty}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
      </>
  );
}
