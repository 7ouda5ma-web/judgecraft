import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBox, listMaterials, videosForBox } from "@/lib/db";
import { renderMarkdown } from "@/lib/markdown";
import { watchUrl } from "@/lib/videos";
import VideoFacade from "@/components/VideoFacade";
import { currentViewer } from "@/lib/viewer";
import { LESSON_GATE_PCT, boxProgress, doneMaterialIds, lessonAccess } from "@/lib/progress";
import { tidyText } from "@/lib/text";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const box = getBox(slug);
  if (!box) return { title: "مادة غير موجودة" };
  return {
    title: box.title_ar,
    description: box.description_ar || box.subtitle_ar,
    alternates: { canonical: `/boxes/${box.slug}` },
  };
}

const KIND_LABEL: Record<string, string> = {
  lesson: "درس",
  page: "صفحة",
  video: "فيديو",
  problem: "مسألة",
  file: "ملف",
};

export default async function BoxPage({ params }: PageProps) {
  const { slug } = await params;
  const box = getBox(slug);
  if (!box) notFound();
  const materials = listMaterials(box.id);
  const videos = videosForBox(box.slug);
  const viewer = await currentViewer();
  const user = viewer.user;
  const progress = boxProgress(viewer.owner, box.id);
  const finished = doneMaterialIds(viewer.owner, box.id);
  // A lesson opens once the one before it reaches the gate; the rest stay
  // visible but not clickable, with the reason written on them.
  const access = lessonAccess(viewer.owner, box.id);
  const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="stack" style={{ gap: 18 }}>
      <nav className="row small muted" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span>/</span>
        <span className="gold">{box.title_ar}</span>
      </nav>

      <section className="card card-gold stack" style={{ gap: 8 }}>
        <div className="row">
          <h1 className="h2" style={{ margin: 0 }}>
            {tidyText(box.title_ar)}
          </h1>
          <span className="chip chip-gold">{materials.length} مادة</span>
          {user ? <span className="chip tiny">خلصت {progress.done} من {progress.total}</span> : null}
        </div>
        {box.subtitle_ar ? <p className="tiny muted" style={{ margin: 0 }}>{tidyText(box.subtitle_ar)}</p> : null}
        {box.description_ar ? (
          <div className="statement" dangerouslySetInnerHTML={{ __html: renderMarkdown(tidyText(box.description_ar)) }} />
        ) : null}
        {user && progress.total > 0 ? (
          <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="تقدّمك في المسار">
            <span className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        ) : null}
      </section>

      <section className="card" style={{ padding: 0 }}>
        <div className="problem-table">
          {videos.length > 0 ? (
            <section className="card stack" style={{ gap: 12 }}>
              <div className="row">
                <h2 className="h3" style={{ margin: 0 }}>فيديوهات المسار</h2>
                <span className="spacer" />
                <span className="chip tiny">{videos.length} فيديو</span>
              </div>
              <div className="video-grid">
                {videos.map((video) => (
                  <div key={video.youtube_id} className="video-card">
                    <VideoFacade id={video.youtube_id} title={video.title} />
                    <a className="tiny gold" href={watchUrl(video.youtube_id)} target="_blank" rel="noreferrer">
                      افتح على يوتيوب · {video.channel}
                    </a>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {materials.map((material, index) => {
            const state = access.get(material.id);
            const locked = state ? !state.unlocked : false;
            const previous = index > 0 ? materials[index - 1] : null;
            return (
              <div key={material.id} className={`problem-row${locked ? " row-locked" : ""}`}>
                <span className="problem-num">
                  {locked ? "🔒" : finished.has(material.id) ? "✓" : index + 1}
                </span>
                <div>
                  {locked ? (
                    <span className="problem-title locked-title" aria-disabled="true" dir="auto">
                      {tidyText(material.title_ar)}
                    </span>
                  ) : (
                    <Link href={`/materials/${material.id}`} className="problem-title" dir="auto">
                      {tidyText(material.title_ar)}
                    </Link>
                  )}
                  <div className="problem-topics">
                    <span className="chip tiny">{KIND_LABEL[material.kind] ?? material.kind}</span>
                    {material.problem_slug ? <span className="chip tiny">مسألة مرتبطة</span> : null}
                    {finished.has(material.id) ? <span className="chip tiny chip-gold">خلصتها</span> : null}
                    {state?.hasQuiz && state.percent > 0 ? (
                      <span className="chip tiny">{state.percent}% في الكويز</span>
                    ) : null}
                  </div>
                </div>
                {locked ? (
                  <span className="tiny muted">
                    {`مقفول — خلّص «${tidyText(previous?.title_ar ?? "الدرس السابق")}» بنسبة ${LESSON_GATE_PCT}% الأول`}
                  </span>
                ) : (
                  <span className="tiny muted">{material.body_md ? "محتوى كامل" : "—"}</span>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
