import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { GUEST_COOKIE } from "@/lib/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "محاولاتي",
  description: "كل إرسالاتك على JudgeCraft مع الحكم والزمن.",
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

interface Row {
  id: string;
  verdict: string;
  language: string;
  passed: number;
  total: number;
  runtime_ms: number;
  created_at: number;
  title_ar: string;
  slug: string;
}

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
  const cookieStore = await cookies();
  const guestId = cookieStore.get(GUEST_COOKIE)?.value ?? "";
  const rows = guestId
    ? (getDb()
        .prepare(
          `SELECT s.id, s.verdict, s.language, s.passed, s.total, s.runtime_ms, s.created_at,
                  p.title_ar, p.slug
           FROM submissions s JOIN problems p ON p.id = s.problem_id
           WHERE s.guest_id = ? AND (? = '' OR s.verdict = ?) ORDER BY s.created_at DESC LIMIT 100`,
        )
        .all(guestId, filter, filter) as Row[])
    : [];

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">محاولاتي</h1>
        <span className="spacer" />
        <span className="chip tiny">{rows.length} إرسالًا</span>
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
          <h2>لا توجد محاولات بعد</h2>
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
                      {new Date(row.created_at).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" })}
                    </span>
                    <span className="tiny muted">
                      {row.passed}/{row.total} اختبار · {row.runtime_ms} م.ث
                    </span>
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
