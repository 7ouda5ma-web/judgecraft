import type { Metadata } from "next";
import Link from "next/link";
import CommentForm from "@/components/CommentForm";
import { listComments } from "@/lib/comments";
import { currentViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "أفكار",
  description: "أفكار ومقترحات الطلاب لتطوير منصة JudgeCraft.",
  alternates: { canonical: "/ideas" },
};

export default async function IdeasPage() {
  const viewer = await currentViewer();
  const ideas = listComments("idea", "site", 100);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">أفكار</h1>
        <span className="chip tiny">{ideas.length} فكرة</span>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        لو عندك فكرة تخلّي المنصة أحسن — مسألة ناقصة، شرح أوضح، أو حاجة نفسك تشوفها — اكتبها هنا. الأفكار
        بتوصل لفريق المنصة.
      </p>

      <section className="card stack" style={{ gap: 10 }}>
        {viewer.signedIn ? (
          <CommentForm kind="idea" target="site" />
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            القراءة للجميع، والكتابة للطلاب المسجّلين.{" "}
            <Link href="/ops-7f21c9/signin" className="gold">
              سجّل دخول
            </Link>{" "}
            واكتب فكرتك.
          </p>
        )}

        {ideas.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>
            لسه مفيش أفكار مكتوبة. كن أول واحد.
          </p>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            {ideas.map((idea) => (
              <div key={idea.id} className="comment-row">
                <div className="row" style={{ gap: 8 }}>
                  <strong className="small">{idea.author_name}</strong>
                  <span className="tiny muted">
                    {new Date(idea.created_at * 1000).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" })}
                  </span>
                </div>
                <p className="small" style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>
                  {idea.body}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
