import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMaterial, getQuizForMaterial, getUpload } from "@/lib/db";
import QuizRunner from "@/components/QuizRunner";
import { renderMarkdown } from "@/lib/markdown";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const material = getMaterial(Number(id));
  if (!material) return { title: "مادة غير موجودة" };
  return {
    title: material.title_ar,
    description: `${material.title_ar} — ${material.box_title}`,
    alternates: { canonical: `/materials/${material.id}` },
  };
}

export default async function MaterialPage({ params }: PageProps) {
  const { id } = await params;
  const material = getMaterial(Number(id));
  if (!material) notFound();
  const quiz = getQuizForMaterial(material.id);
  const upload = material.upload_id ? getUpload(Number(material.upload_id)) : null;

  return (
    <div className="stack" style={{ gap: 18 }}>
      <nav className="row small muted" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span>/</span>
        <Link href={`/boxes/${material.box_slug}`}>{material.box_title}</Link>
        <span>/</span>
        <span className="gold">{material.title_ar}</span>
      </nav>

      <article className="card statement stack" style={{ gap: 10 }}>
        <h1 className="h2" style={{ margin: 0 }}>
          {material.title_ar}
        </h1>
        <div dangerouslySetInnerHTML={{ __html: renderMarkdown(material.body_md || (getQuizForMaterial(material.id) ? "" : "لا يوجد محتوى محفوظ لهذه المادة بعد.")) }} />
        {upload ? (
          <div className="row" style={{ gap: 10 }}>
            <a href={`/uploads/${upload.id}`} className="btn btn-sm btn-ghost" target="_blank" rel="noreferrer">
              افتح الملف المرفق ({upload.filename})
            </a>
          </div>
        ) : null}
        {material.problem_slug ? (
          <div className="row">
            <Link href={`/problems/${material.problem_slug}`} className="btn btn-gold btn-sm">
              اذهب إلى المسألة
            </Link>
          </div>
        ) : null}
      </article>

      {quiz ? (
        <article id="quiz" className="card stack" style={{ gap: 14 }}>
          <h2 className="h3" style={{ margin: 0 }}>
            {quiz.title_ar || "اختبار قصير"}
          </h2>
          <p className="small muted" style={{ margin: 0 }}>
            {quiz.questions.length} أسئلة — النجاح بيحتاج {quiz.pass_pct}%
          </p>
          <QuizRunner materialId={material.id} questions={quiz.questions} passPct={quiz.pass_pct} />
        </article>
      ) : null}
    </div>
  );
}
