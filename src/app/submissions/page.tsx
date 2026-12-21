import type { Metadata } from "next";
import Link from "next/link";
import { solvedSlugsForOwner, submissionsForOwner } from "@/lib/db";
import { currentViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "محاولاتي",
  description: "كل محاولاتك على JudgeCraft مع الحكم والزمن.",
  alternates: { canonical: "/submissions" },
};

const VERDICT_LABEL: Record<string, string> = {
  AC: "مقبول",
  WA: "إجابة خطأ",
  TLE: "تجاوز الوقت",
  RTE: "خطأ وقت التشغيل",
  CE: "خطأ في الترجمة",
  OLE: "مخرج أكبر من المسموح",
};

interface PageProps {
  searchParams: Promise<{ verdict?: string }>;
}

const FILTERS = [
  { key: "", label: "الكل" },
  { key: "AC", label: "مقبول" },
  { key: "WA", label: "إجابة خطأ" },
  { key: "TLE", label: "تجاوز الوقت" },
  { key: "RTE", label: "خطأ تشغيل" },
  { key: "CE", label: "خطأ ترجمة" },
];

export default async function SubmissionsPage({ searchParams }: PageProps) {
  const { verdict } = await searchParams;
  const filter = verdict && VERDICT_LABEL[verdict] ? verdict : "";
  const viewer = await currentViewer();
  // Read by account, so the list is the same on every device the student signs
  // in from; a visitor sees the attempts made in this browser until they sign up.
  const rows = submissionsForOwner(viewer.owner, filter);
  // A problem can be solved on one attempt and wrong on another: the list says
  // which problems are already solved so a 2/5 row is not read as a failure of
  // the problem itself.
  const solved = solvedSlugsForOwner(viewer.owner);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">محاولاتي</h1>
        <span className="spacer" />
        <span className="chip tiny">{rows.length} محاولة</span>
      </div>
      <div className="filter-group">
        {FILTERS.map((item) => (
          <Link
            key={item.key || "all"}
            href={item.key ? `/submissions?verdict=${item.key}` : "/submissions"}
            className="filter-chip"
            data-on={filter === item.key}
          >
            {item.label}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="empty-card">
          <h2>مفيش محاولات لسه</h2>
          <p>أرسل حلًا لأي مسألة وسيظهر هنا حكمه وزمنه وعدد الاختبارات التي نجح فيها.</p>
          <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
            <Link href="/problems" className="btn btn-gold btn-sm">
              ابدأ بمسألة
            </Link>
          </div>
        </div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div className="problem-table">
            {rows.map((row) => (
              <div key={row.id} className="problem-row">
                <span className="problem-num">{row.language === "cpp" ? "C++" : "PY"}</span>
                <div>
                  <Link href={`/problems/${row.slug}`} className="problem-title">
                    {row.title_ar}
                  </Link>
                  <div className="problem-topics">
                    <span className="tiny muted">
                      {new Date(row.created_at).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}
                    </span>
                    <span className="tiny muted">
                      {row.verdict === "AC"
                        ? `نجح في كل الاختبارات (${row.total}/${row.total})`
                        : row.failed_idx === null
                          ? "التصحيح لم يبدأ"
                          : `وقف عند الاختبار ${row.failed_idx + 1} من ${row.total}`}{" "}
                      · {row.runtime_ms} م.ث
                    </span>
                    {solved.has(row.slug) ? <span className="chip tiny chip-easy">✓ محلولة</span> : null}
                  </div>
                </div>
                <span className={`chip ${row.verdict === "AC" ? "chip-easy" : row.verdict === "WA" ? "chip-hard" : "chip-medium"}`}>
                  {VERDICT_LABEL[row.verdict] ?? row.verdict}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
