import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { commentHref, commentKindLabel, recentComments } from "@/lib/comments";
import AdminNav from "../AdminNav";
import { hideCommentAction } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "الكومنتات",
  robots: { index: false, follow: false },
};

export default async function AdminCommentsPage() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const comments = recentComments(200);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <AdminNav active="/ops-7f21c9/comments" />
      <div className="section-head">
        <h1 className="h2">الكومنتات</h1>
        <span className="chip tiny">{comments.length}</span>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        كل كومنتات الطلاب على المسائل والدروس والأفكار. الحذف بيخفي الكومنت من المنصة فورًا.
      </p>

      {comments.length === 0 ? (
        <div className="empty-card">
          <h2>مفيش كومنتات</h2>
          <p>أول ما يكتب طالب كومنت، هيظهر هنا.</p>
        </div>
      ) : (
        <div className="card stack" style={{ gap: 10 }}>
          {comments.map((comment) => (
            <div key={comment.id} className="comment-row" style={{ opacity: comment.hidden ? 0.55 : 1 }}>
              <div className="row" style={{ gap: 8 }}>
                <span className="chip tiny">{commentKindLabel(comment.kind)}</span>
                <Link href={commentHref(comment.kind, comment.target)} className="small gold">
                  {comment.kind === "idea" ? "أفكار" : comment.target}
                </Link>
                <strong className="small">{comment.author_name}</strong>
                <span className="spacer" />
                <span className="tiny muted">
                  {new Date(comment.created_at * 1000).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}
                </span>
                {comment.hidden ? (
                  <span className="chip tiny">محذوف</span>
                ) : (
                  <form action={hideCommentAction}>
                    <input type="hidden" name="id" value={comment.id} />
                    <button type="submit" className="btn btn-sm btn-ghost">
                      احذف
                    </button>
                  </form>
                )}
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
