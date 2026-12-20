import Link from "next/link";
import CommentForm from "./CommentForm";
import { countComments, listComments } from "@/lib/comments";
import { currentUser } from "@/lib/auth";

/**
 * The conversation under a problem or a lesson: newest first, the reader's own
 * name on each row, and the writing box only for a signed-in student.
 */
export default async function CommentsSection({ kind, target }: { kind: "problem" | "material"; target: string }) {
  const user = await currentUser();
  const comments = listComments(kind, target);
  const total = countComments(kind, target);

  return (
    <section className="card stack" style={{ gap: 12 }} aria-label="الكومنتات">
      <div className="row">
        <h2 className="h3" style={{ margin: 0 }}>
          الكومنتات
        </h2>
        <span className="chip tiny">{total}</span>
      </div>

      {user ? (
        <CommentForm kind={kind} target={target} />
      ) : (
        <p className="small muted" style={{ margin: 0 }}>
          الكومنتات متاحة للقراءة للجميع، والكتابة للطلاب المسجّلين — والتسجيل فوري.{" "}
          <Link href="/ops-7f21c9/signin" className="gold">
            سجّل في ثانية
          </Link>{" "}
          عشان تكتب.
        </p>
      )}

      {comments.length === 0 ? (
        <p className="small muted" style={{ margin: 0 }}>
          لسه مفيش كومنتات هنا. كن أول واحد يكتب.
        </p>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {comments.map((comment) => (
            <div key={comment.id} className="comment-row">
              <div className="row" style={{ gap: 8 }}>
                <strong className="small">{comment.author_name}</strong>
                <span className="tiny muted">
                  {new Date(comment.created_at * 1000).toLocaleString("en-GB", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </span>
              </div>
              <p className="small" style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>
                {comment.body}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
