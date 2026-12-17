import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import PlaygroundEditor from "@/components/PlaygroundEditor";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: "تحدي الكود — JudgeCraft",
  description: "اكتب أي كود بأربع لغات وشغّله على مصحّح معزول داخل المنصة، مع إدخال مخصص وسجل لمحاولاتك.",
  path: "/playground",
});

interface Row {
  id: number;
  language: string;
  verdict: string;
  runtime_ms: number;
  created_at: number;
  code: string;
}

export default async function PlaygroundPage() {
  const user = await currentUser();
  const history = user
    ? (getDb()
        .prepare(
          "SELECT id, language, verdict, runtime_ms, created_at, code FROM playground_runs WHERE user_id = ? ORDER BY id DESC LIMIT 15",
        )
        .all(user.id) as Row[])
    : [];

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">تحدي الكود</h1>
        <span className="chip chip-gold">٤ لغات</span>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        مساحة حرة: اكتب أي كود، حدّد الإدخال، وشوف المخرج والخطأ والوقت. بيشتغل على نفس المصحّح المعزول ونفس الحدود،
        و«احفظ في السجل» بيخزّن المحاولة في حسابك.
      </p>

      <PlaygroundEditor />

      <section className="card stack" style={{ gap: 8 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          سجل محاولات الكود
        </h2>
        {!user ? (
          <p className="small muted" style={{ margin: 0 }}>
            <Link href="/ops-7f21c9/signin">سجّل دخولك</Link> عشان محاولاتك تتحفظ هنا.
          </p>
        ) : history.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>
            لسه مفيش محاولات محفوظة.
          </p>
        ) : (
          history.map((row) => (
            <div key={row.id} className="row small" style={{ gap: 10, flexWrap: "wrap" }}>
              <span className="chip tiny" dir="ltr">
                {row.language}
              </span>
              <span className="chip tiny" dir="ltr">
                {row.verdict}
              </span>
              <span className="tiny muted" dir="ltr">
                {Math.round(row.runtime_ms)} ms
              </span>
              <span className="tiny muted" dir="ltr">
                {new Date(row.created_at * 1000).toLocaleString("ar-EG")}
              </span>
              <span className="spacer" />
              <code className="tiny muted" dir="ltr" style={{ maxWidth: 420, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {row.code.split("\n")[0]}
              </code>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
