import type { Metadata } from "next";
import { OG_IMAGE } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMaterial, getQuizForMaterial, getUpload, listMaterials } from "@/lib/db";
import QuizRunner from "@/components/QuizRunner";
import MaterialDone from "@/components/MaterialDone";
import { currentViewer } from "@/lib/viewer";
import { LESSON_GATE_PCT, bestQuizScore, isMaterialDone, lessonAccess, savedQuizAnswers, touchActivity } from "@/lib/progress";
import { renderMarkdown } from "@/lib/markdown";
import { watchUrl, youtubeIdFrom } from "@/lib/videos";
import AutoDoneVideo from "@/components/AutoDoneVideo";
import CommentsSection from "@/components/CommentsSection";
import { problemsByMaterial } from "@/lib/lesson-problems";
import { cfProblemsFor } from "@/lib/lesson-cf";
import { topicAr } from "@/lib/topics-ar";
import { tidyText } from "@/lib/text";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const material = getMaterial(Number(id));
  if (!material) return { title: "مادة غير موجودة" };
  const description = `${material.title_ar} — ${material.box_title}`;
  const path = `/materials/${material.id}`;
  return {
    title: material.title_ar,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      locale: "ar_EG",
      siteName: "JudgeCraft",
      title: material.title_ar,
      description,
      url: path,
      images: [{ url: OG_IMAGE, width: 1200, height: 630, type: "image/png", alt: material.title_ar }],
    },
    twitter: { card: "summary_large_image", title: material.title_ar, description, images: [OG_IMAGE] },
  };
}

export default async function MaterialPage({ params }: PageProps) {
  const { id } = await params;
  const material = getMaterial(Number(id));
  if (!material) notFound();
  const quiz = getQuizForMaterial(material.id);
  const upload = material.upload_id ? getUpload(Number(material.upload_id)) : null;
  const videoId = material.kind === "video" ? youtubeIdFrom(material.body_md || "") : null;
  const viewer = await currentViewer();
  const access = lessonAccess(viewer.owner, material.box_id).get(material.id);
  const locked = access ? !access.unlocked : false;
  const previousMaterial = locked
    ? listMaterials(material.box_id).filter((row) => row.position < material.position).slice(-1)[0] ?? null
    : null;
  const done = isMaterialDone(viewer.owner, material.id);
  // The problems that belong to this lesson, from the same bank the problems
  // page uses; they open once the lesson itself is finished.
  const boxMaterials = listMaterials(material.box_id);
  const lessonProblems =
    problemsByMaterial(
      material.box_slug,
      boxMaterials.map((row) => ({ id: row.id, title_ar: row.title_ar, kind: row.kind })),
    ).get(material.id) ?? [];
  const lessonOpen = done || (access?.percent ?? 0) >= LESSON_GATE_PCT;
  // Practice on Codeforces for the same topic, so a lesson the bank has nothing
  // for still has problems to solve.
  const cfPractice = cfProblemsFor(material.box_slug, material.title_ar);
  const best = bestQuizScore(viewer.owner, material.id);
  // The answers this student already gave, read from the server, so a question
  // they solved shows as solved when they come back on any device.
  const saved = savedQuizAnswers(viewer.owner, material.id);
  touchActivity(viewer.owner, "material", `/materials/${material.id}`, material.title_ar);

  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "LearningResource",
        name: material.title_ar,
        description: `${material.title_ar} — ${material.box_title}`,
        inLanguage: "ar",
        learningResourceType: material.kind === "video" ? "Video" : "Article",
        url: `https://thejudgecraft.xyz/materials/${material.id}`,
        isPartOf: { "@type": "Course", name: material.box_title, provider: { "@type": "Organization", name: "JudgeCraft", url: "https://thejudgecraft.xyz" } },
      }} />
      <div className="stack" style={{ gap: 18 }}>
      <nav className="row small muted" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span>/</span>
        <Link href={`/boxes/${material.box_slug}`}>{material.box_title}</Link>
        <span>/</span>
        <span className="gold">{material.title_ar}</span>
      </nav>

      {locked ? (
        <article className="card stack locked-card" style={{ gap: 10 }}>
          <h1 className="h2" style={{ margin: 0 }} dir="auto">
            {tidyText(material.title_ar)}
          </h1>
          <p className="small" style={{ margin: 0 }}>
            {`الدرس ده مقفول لحد ما تخلّص الدرس اللي قبله بنسبة ${LESSON_GATE_PCT}% على الأقل.`}
            {access?.hasQuiz
              ? " الكويز هو اللي بيتقاس، فمحتاج تجيب النسبة دي فيه."
              : " علامة «خلصت الدرس» هي اللي بتفتح اللي بعده."}
          </p>
          <div className="row" style={{ gap: 8 }}>
            {previousMaterial ? (
              <Link href={`/materials/${previousMaterial.id}`} className="btn btn-gold btn-sm">
                اذهب للدرس السابق: {previousMaterial.title_ar}
              </Link>
            ) : null}
            <Link href={`/boxes/${material.box_slug}`} className="btn btn-sm btn-ghost">
              رجوع للمسار
            </Link>
          </div>
        </article>
      ) : (
      <article className="card statement stack" style={{ gap: 10 }}>
        <h1 className="h2" style={{ margin: 0 }} dir="auto">
          {tidyText(material.title_ar)}
        </h1>
        {videoId ? (
          <div className="stack" style={{ gap: 8 }}>
            <AutoDoneVideo
              id={videoId}
              title={material.title_ar}
              materialId={material.id}
              initialDone={done}
            />
            <a className="btn btn-sm btn-ghost" href={watchUrl(videoId)} target="_blank" rel="noreferrer">
              افتح الفيديو على يوتيوب
            </a>
          </div>
        ) : null}
        <div dangerouslySetInnerHTML={{ __html: renderMarkdown(material.body_md || (getQuizForMaterial(material.id) ? "" : "لا يوجد محتوى محفوظ لهذه المادة بعد.")) }} />
        {upload ? (
          <div className="row" style={{ gap: 10 }}>
            <a href={`/uploads/${upload.id}`} className="btn btn-sm btn-ghost" target="_blank" rel="noreferrer">
              افتح الملف المرفق ({upload.filename})
            </a>
          </div>
        ) : null}
        <div className="row" style={{ gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <MaterialDone materialId={material.id} initialDone={done} signedIn={viewer.signedIn} />
          {best !== null ? <span className="chip tiny chip-gold">أعلى نتيجة في الكويز: {best}%</span> : null}
        </div>
        {material.problem_slug ? (
          <div className="row">
            <Link href={`/problems/${material.problem_slug}`} className="btn btn-gold btn-sm">
              اذهب إلى المسألة
            </Link>
          </div>
        ) : null}
      </article>
      )}

      {lessonProblems.length + cfPractice.items.length > 0 ? (
        <section className="card stack" style={{ gap: 10 }} aria-label="مسائل الدرس">
          <div className="row">
            <h2 className="h3" style={{ margin: 0 }}>
              مسائل الدرس
            </h2>
            <span className="chip tiny">{lessonProblems.length + cfPractice.items.length}</span>
          </div>
          {lessonProblems.length > 0 ? (
            lessonOpen ? (
              <div className="problem-table">
                {lessonProblems.map((problem) => (
                  <Link key={problem.slug} href={`/problems/${problem.slug}`} className="problem-row">
                    <span className="problem-num">#{problem.position + 1}</span>
                    <div>
                      <span className="problem-title" dir="auto">{tidyText(problem.title_ar)}</span>
                      <div className="problem-topics">
                        <span className="tiny muted" dir="ltr">{problem.title_en}</span>
                        {problem.topics.filter((topic) => topic && topic !== "general").slice(0, 3).map((topic) => (
                          <span key={topic} className="chip tiny" dir="auto">{topicAr(topic)}</span>
                        ))}
                      </div>
                    </div>
                    <span className={`chip chip-${problem.difficulty}`}>
                      {problem.difficulty === "easy" ? "سهل" : problem.difficulty === "medium" ? "متوسط" : "صعب"}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="small muted" style={{ margin: 0 }}>
                {`مسائل الدرس بتفتح لما تخلّص الدرس (علامة «خلصت الدرس» أو ${LESSON_GATE_PCT}% في الكويز).`}
              </p>
            )
          ) : null}
          {cfPractice.items.length > 0 ? (
            <div className="stack" style={{ gap: 8 }}>
              <div className="row" style={{ gap: 8, alignItems: "center" }}>
                <span className="small muted">تدريب على Codeforces</span>
                {cfPractice.generic ? <span className="chip tiny">تدريب عام</span> : null}
              </div>
              <div className="problem-table">
                {cfPractice.items.map((problem) => (
                  <a
                    key={problem.url}
                    href={problem.url}
                    target="_blank"
                    rel="noreferrer"
                    className="problem-row"
                  >
                    <span className="problem-num" dir="ltr">{problem.rating}</span>
                    <div>
                      <span className="problem-title" dir="ltr">{problem.title}</span>
                      <div className="problem-topics">
                        <span className="chip tiny">{topicAr(problem.topic)}</span>
                        {problem.exact ? null : <span className="chip tiny">تدريب عام</span>}
                        <span className="tiny muted" dir="ltr">
                          Codeforces {problem.contestId}
                          {problem.index}
                        </span>
                      </div>
                    </div>
                    <span className={`chip chip-${problem.difficulty}`}>
                      {problem.difficulty === "easy" ? "سهل" : problem.difficulty === "medium" ? "متوسط" : "صعب"}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      <CommentsSection kind="material" target={String(material.id)} />

      {quiz ? (
        <article id="quiz" className="card stack" style={{ gap: 14 }}>
          <h2 className="h3" style={{ margin: 0 }}>
            {quiz.title_ar || "اختبار قصير"}
          </h2>
          <p className="small muted" style={{ margin: 0 }}>
            {quiz.questions.length} أسئلة — النجاح بيحتاج {quiz.pass_pct}%
          </p>
          <QuizRunner
            materialId={material.id}
            questions={quiz.questions}
            passPct={quiz.pass_pct}
            saved={[...saved.values()]}
          />
        </article>
      ) : null}
    </div>
      </>
  );
}
