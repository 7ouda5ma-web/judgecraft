import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Workspace from "@/components/Workspace";
import { getProblem, getTests, listProblems, solvedSlugsForOwner } from "@/lib/db";
import { renderMarkdown } from "@/lib/markdown";
import StatementText from "@/components/StatementText";
import CommentsSection from "@/components/CommentsSection";
import { currentViewer } from "@/lib/viewer";
import HintPanel from "@/components/HintPanel";
import HowToSolve from "@/components/HowToSolve";
import { touchActivity } from "@/lib/progress";
import { tidyText } from "@/lib/text";
import { topicAr } from "@/lib/topics-ar";

export const dynamic = "force-dynamic";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
const DIFFICULTY_LABEL: Record<string, string> = { easy: "سهل", medium: "متوسط", hard: "صعب" };

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const problem = getProblem(slug);
  if (!problem) return { title: "مسألة غير موجودة" };
  return {
    title: problem.title_ar,
    description: `${problem.title_ar} — مسألة تدريب على ${problem.topics.map(topicAr).join("، ")} مع مصحّح آلي بخمس لغات: بايثون وC++ وC وجافا وجافاسكريبت.`,
    alternates: { canonical: `/problems/${problem.slug}` },
    openGraph: {
      title: `${problem.title_ar} | JudgeCraft`,
      description: `${problem.title_ar} — ${problem.title_en}`,
      url: `${SITE_URL}/problems/${problem.slug}`,
    },
  };
}

export default async function ProblemPage({ params }: PageProps) {
  const { slug } = await params;
  const problem = getProblem(slug);
  if (!problem) notFound();

  const viewer = await currentViewer();
  touchActivity(viewer.owner, "problem", `/problems/${problem.slug}`, problem.title_ar);
  const solvedHere = solvedSlugsForOwner(viewer.owner).has(problem.slug);

  const tests = getTests(problem.id);
  const samples = tests.filter((test) => test.visible === 1);
  const all = listProblems();
  const position = all.findIndex((item) => item.slug === problem.slug);
  const prev = position > 0 ? all[position - 1] : null;
  const next = position >= 0 && position < all.length - 1 ? all[position + 1] : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: problem.title_ar,
    inLanguage: "ar",
    learningResourceType: "problem",
    teaches: problem.topics,
    url: `${SITE_URL}/problems/${problem.slug}`,
    isPartOf: { "@type": "WebSite", name: "JudgeCraft", url: SITE_URL },
  };

  return (
    <div className="stack" style={{ gap: 18 }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav className="row small muted" aria-label="مسار التنقل">
        <Link href="/problems">المسائل</Link>
        <span>/</span>
        <span className="gold" dir="auto">{tidyText(problem.title_ar)}</span>
      </nav>

      <div className="workspace">
        <section className="card statement stack" style={{ gap: 10 }}>
          <div className="row">
            <h1 className="h2" style={{ margin: 0 }} dir="auto">
              {tidyText(problem.title_ar)}
            </h1>
            <span className={`chip chip-${problem.difficulty}`}>{DIFFICULTY_LABEL[problem.difficulty]}</span>
            {solvedHere ? <span className="chip chip-easy" title="عندك حل مقبول على حسابك">✓ محلولة</span> : null}
          </div>
          <div className="row" style={{ gap: 6 }}>
            <span className="chip tiny">
              حد زمني <span dir="ltr">{problem.time_limit_ms}</span> م.ث
            </span>
            <span className="chip tiny">
              ذاكرة <span dir="ltr">{problem.memory_limit_mb}</span> ميجابايت
            </span>
            <span className="chip tiny">{tests.length} اختبار</span>
            <span className="chip tiny" title="Python 3 · C++ 17 · C 17 · Java · JavaScript">
              5 لغات: <span dir="ltr">Python · C++ · C · Java · JS</span>
            </span>
            {problem.topics.filter((topic) => topic && topic !== "general").map((topic) => (
              <span key={topic} className="chip tiny" dir="auto">
                {topicAr(topic)}
              </span>
            ))}
          </div>

          <StatementText html={renderMarkdown(problem.statement_md)} lang="ar" />

          {problem.constraints_ar ? (
            <>
              <h2 className="h3 gold">القيود</h2>
              {/* Bounds are written with C++ symbols: read them left to right
                  and keep them isolated from the Arabic around them. */}
              <p className="soft ltr-auto" dir={/[\u0600-\u06FF]/.test(problem.constraints_ar) ? "auto" : "ltr"} style={{ margin: 0 }}>
                {problem.constraints_ar}
              </p>
            </>
          ) : null}

          <HintPanel
            slug={problem.slug}
            ar={[problem.hint1_ar, problem.hint2_ar]}
            en={[problem.hint1_en, problem.hint2_en]}
          />

          <h2 className="h3 gold">أمثلة</h2>
          <div className="stack" style={{ gap: 10 }}>
            {samples.map((sample) => (
              <div key={sample.idx} className="sample">
                <div className="sample-box">
                  <div className="tiny muted">المدخل</div>
                  <pre className="mono" dir="ltr">{sample.input.trimEnd()}</pre>
                </div>
                <div className="sample-box">
                  <div className="tiny muted">المخرج المتوقع</div>
                  <pre className="mono" dir="ltr">{sample.expected.trimEnd()}</pre>
                </div>
              </div>
            ))}
          </div>
        </section>

        <Workspace
          guide={<HowToSolve />}
          slug={problem.slug}
          titleAr={problem.title_ar}
          starterPy={problem.starter_py}
          starterCpp={problem.starter_cpp}
          starterC={problem.starter_c ?? ""}
          starterJava={problem.starter_java ?? ""}
          samples={samples.map((sample) => ({ idx: sample.idx, input: sample.input, expected: sample.expected }))}
          timeLimitMs={problem.time_limit_ms}
          memoryLimitMb={problem.memory_limit_mb}
          testCount={tests.length}
        />
      </div>

      <CommentsSection kind="problem" target={problem.slug} />

      <nav className="row" style={{ justifyContent: "space-between" }}>
        {prev ? (
          <Link href={`/problems/${prev.slug}`} className="btn btn-sm btn-ghost">
            → {prev.title_ar}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/problems/${next.slug}`} className="btn btn-sm btn-ghost">
            {next.title_ar} ←
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
