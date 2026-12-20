import type { Metadata } from "next";
import Link from "next/link";
import { currentViewer } from "@/lib/viewer";
import { commentsByOwner, commentHref, commentKindLabel } from "@/lib/comments";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "كومنتاتي",
  description: "كل الكومنتات اللي كتبتها على مسائل المنصة ودروسها.",
  alternates: { canonical: "/comments" },
  robots: { index: false, follow: true },
};

export default async function MyCommentsPage() {
  const viewer = await currentViewer();
  const comments = viewer.signedIn ? commentsByOwner(viewer.owner) : [];

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">كومنتاتي</h1>
        <span className="chip tiny">{comments.length} كومنت</span>
      </div>

      {!viewer.signedIn ? (
        <div className="empty-card">
          <h2>سجّل دخول عشان تشوف كومنتاتك</h2>
          <p>الكومنتات مرتبطة بحسابك، فتظهر على أي جهاز تدخل منه.</p>
          <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
            <Link href="/ops-7f21c9/signin" className="btn btn-gold btn-sm">
              تسجيل الدخول
            </Link>
          </div>
        </div>
      ) : comments.length === 0 ? (
        <div className="empty-card">
          <h2>لسه مفيش كومنتات</h2>
          <p>افتح أي مسألة أو درس، واكتب أول كومنت تحت الشرح.</p>
          <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
            <Link href="/problems" className="btn btn-gold btn-sm">
              ابدأ من المسائل
            </Link>
          </div>
        </div>
      ) : (
        <div className="card stack" style={{ gap: 10 }}>
          {comments.map((comment) => (
            <div key={comment.id} className="comment-row">
              <div className="row" style={{ gap: 8 }}>
                <span className="chip tiny">{commentKindLabel(comment.kind)}</span>
                <Link href={commentHref(comment.kind, comment.target)} className="small gold">
                  {comment.kind === "problem" ? comment.target : comment.kind === "material" ? `درس #${comment.target}` : "أفكار"}
                </Link>
                <span className="spacer" />
                <span className="tiny muted">
                  {new Date(comment.created_at * 1000).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" })}
                </span>
              </div>
              <p className="small" style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>
                {comment.body}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
