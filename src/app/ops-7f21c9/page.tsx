import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { curriculumStats, getDb, peopleCounts, platformStats } from "@/lib/db";
import { judgeLoad, judgeReady, runnerMode } from "@/lib/judge";
import { providerChain } from "@/lib/socrates";
import AdminNav from "./AdminNav";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import { deleteAttempt, sendTestPush } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "لوحة المشرف",
  robots: { index: false, follow: false },
};

const VERDICT_AR: Record<string, string> = {
  AC: "مقبول",
  WA: "إجابة خطأ",
  TLE: "تجاوز الوقت",
  RTE: "خطأ وقت التشغيل",
  CE: "خطأ في الترجمة",
  OLE: "مخرج أكبر من المسموح",
};

/** The cards under the numbers: one per area of the panel, as the old panel had them. */
const ENTRIES = [
  {
    href: "/ops-7f21c9/settings",
    title: "الألوان والمظهر",
    desc: "ليلي أو نهاري، الألوان، والسطوع — وتشوف النتيجة قبل الحفظ.",
  },
  {
    href: "/ops-7f21c9/boxes",
    title: "الصناديق",
    desc: "أنشئ صندوق، اختار لونه وأيقونته، ورتّب الصناديق.",
  },
  {
    href: "/ops-7f21c9/materials",
    title: "المواد والصفحات",
    desc: "دروس، مسائل، صفحات نصية، وملفات جوّه كل صندوق.",
  },
  {
    href: "/ops-7f21c9/pages/new",
    title: "صفحة جديدة",
    desc: "اكتب نص وأرفق ملفات (PDF مثلًا) في دقيقة.",
  },
  {
    href: "/ops-7f21c9/uploads",
    title: "الملفات المرفوعة",
    desc: "ارفع PDF أو صور، وشوف كل الملفات المتاحة.",
  },
  {
    href: "/ops-7f21c9/settings",
    title: "الإعدادات",
    desc: "اسم المنصة، فتح التسجيل، وحد أسئلة سقراط.",
  },
];

function count(sql: string): number {
  return (getDb().prepare(sql).get() as { n: number }).n;
}

export default async function AdminDashboard() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const stats = platformStats();
  const curriculum = curriculumStats();
  const ready = await judgeReady();
  const runner = await runnerMode();
  const load = judgeLoad();
  const chain = providerChain();
  const provider = chain[0];

  // The same function the visitors tab reads, so the two pages always agree.
  const people = peopleCounts();
  const counts = {
    boxes: curriculum.boxes,
    materials: curriculum.materials,
    problems: stats.problems,
    students: people.students,
    visitors: people.visitors,
    guests: people.guests,
    accounts: people.accounts,
    submissions: stats.submissions,
    mistakes: count("SELECT COUNT(*) AS n FROM mistakes"),
    uploads: count("SELECT COUNT(*) AS n FROM uploads"),
    admins: count("SELECT COUNT(*) AS n FROM users WHERE role IN ('owner', 'admin')"),
  };

  const recent = getDb()
    .prepare(
      `SELECT s.id, s.verdict, s.created_at, p.title_ar,
              COALESCE(u.display_name,
                       (SELECT gn.name FROM guest_names gn
                         WHERE gn.guest_id = CASE WHEN s.owner LIKE 'g:%' THEN substr(s.owner, 3) ELSE '' END),
                       'زائر') AS display_name
       FROM submissions s JOIN problems p ON p.id = s.problem_id
       LEFT JOIN users u ON ('u:' || u.id) = s.owner
                         OR u.guest_id = CASE WHEN s.owner LIKE 'g:%' THEN substr(s.owner, 3) ELSE '' END
       ORDER BY s.created_at DESC LIMIT 20`,
    )
    .all() as { id: string; verdict: string; created_at: number; title_ar: string; display_name: string }[];

  // Every number that names a page is a door to that page: pressing it opens
  // the tab it counts, instead of answering with a bubble that says where the
  // details are.
  const cards: { label: string; value: number; href?: string }[] = [
    { label: "الصناديق", value: counts.boxes, href: "/ops-7f21c9/boxes" },
    { label: "المواد", value: counts.materials, href: "/ops-7f21c9/materials" },
    { label: "المسائل", value: counts.problems, href: "/ops-7f21c9/problems" },
    { label: "الزوار", value: counts.visitors, href: "/ops-7f21c9/visitors" },
    { label: "من غير حساب", value: counts.guests, href: "/ops-7f21c9/visitors" },
    { label: "الحسابات", value: counts.accounts, href: "/ops-7f21c9/users" },
    { label: "الطلاب", value: counts.students, href: "/ops-7f21c9/users?role=student" },
    { label: "المحاولات", value: counts.submissions },
    { label: "الأخطاء المصنّفة", value: counts.mistakes },
    { label: "الملفات", value: counts.uploads, href: "/ops-7f21c9/uploads" },
    { label: "المشرفون", value: counts.admins, href: "/ops-7f21c9/admins" },
  ];

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div>
        <h1 className="h2" style={{ margin: 0 }}>
          لوحة المشرف
        </h1>
        <form action={sendTestPush} className="card row" style={{ gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <strong className="small">إشعار تجربة</strong>
        <span className="tiny muted">بيتبعت إشعار نظام للحسابات اللي فعّلت الإشعارات على جهازها.</span>
        <span className="spacer" />
        <button type="submit" className="btn btn-sm btn-gold">ابعت إشعار تجربة</button>
      </form>

      <p className="tiny muted" style={{ margin: "6px 0 0" }}>
          كل حاجة من الواجهة: صناديق، مواد، صفحات، ملفات، وإعدادات — بدون كود.
        </p>
      </div>

      <AdminNav active="/ops-7f21c9" />

      <div className="admin-stats">
        {cards.map((card) =>
          card.href ? (
            <Link key={card.label} href={card.href} className="card admin-stat admin-stat-link">
              <div className="tiny muted">{card.label}</div>
              <div className="admin-stat-num">{card.value}</div>
            </Link>
          ) : (
            <div key={card.label} className="card admin-stat">
              <div className="tiny muted">{card.label}</div>
              <div className="admin-stat-num">{card.value}</div>
            </div>
          ),
        )}
      </div>

      <div className="admin-pairs">
        <div className="card stack" style={{ gap: 8 }}>
          <div className="row small" style={{ gap: 6 }}>
            <span aria-hidden="true">🛡</span>
            <strong>حالة الصندوق الرملي</strong>
          </div>
          <div className="tiny muted" style={{ lineHeight: 1.9 }}>
            المشغّل: <span className="admin-strong">{runner === "seccomp" ? "jcrun (seccomp)" : "rlimit"}</span>
            {" · "}
            {ready ? <span className="admin-ok">جاهز</span> : <span className="admin-bad">غير متاح — نصّب g++ وpython3</span>}
            <br />
            اللغات: <span className="admin-strong" dir="ltr">python, cpp</span>
            <br />
            مشغول الآن: <span className="admin-strong">{load.active}</span> من {load.max}
          </div>
        </div>

        <div className="card stack" style={{ gap: 8 }}>
          <div className="row small" style={{ gap: 6 }}>
            <span aria-hidden="true">⚡</span>
            <strong>حالة سقراط</strong>
          </div>
          <div className="tiny muted" style={{ lineHeight: 1.9 }}>
            {provider ? (
              <span className="admin-ok">
                موديل حقيقي: <span dir="ltr">{provider.model}</span>
              </span>
            ) : (
              <span className="admin-warn">وضع تجريبي (بدون مفتاح موديل)</span>
            )}
            <br />
            {chain.length > 1 ? (
              <>
                مزوّد احتياطي: <span dir="ltr">{chain[1].model}</span>
              </>
            ) : (
              <span className="admin-warn">مفيش مزوّد احتياطي متظبط: لو الأساسي وقع، سقراط بيرد بأسئلة جاهزة</span>
            )}
            <br />
            الحارس بيمنع أي رد فيه كود أو تصنيف أو رقم سطر أو مخرج متوقع.
          </div>
        </div>
      </div>

      <div className="admin-entries">
        {ENTRIES.map((entry) => (
          <Link key={entry.title} href={entry.href} className="card admin-entry">
            <div className="admin-entry-title">{entry.title}</div>
            <div className="tiny muted" style={{ lineHeight: 1.8 }}>
              {entry.desc}
            </div>
          </Link>
        ))}
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div className="admin-list-head">آخر المحاولات</div>
        {recent.length === 0 ? (
          <div className="tiny muted" style={{ padding: "18px", textAlign: "center" }}>
            مفيش محاولات لسه.
          </div>
        ) : (
          recent.map((row, index) => (
            <div key={`${row.created_at}-${index}`} className="admin-list-row">
              <span className="tiny">
                {row.display_name} · {row.title_ar} ·{" "}
                <span className="muted">
                  {new Date(row.created_at).toLocaleString("ar-EG", {
                    timeZone: "Africa/Cairo",
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </span>
              </span>
              <span className={`chip tiny${row.verdict === "AC" ? " chip-gold" : ""}`}>
                {VERDICT_AR[row.verdict] ?? row.verdict}
              </span>
              <span className="spacer" />
              <form action={deleteAttempt}>
                <input type="hidden" name="id" value={row.id} />
                <ConfirmSubmit message="هتتشال المحاولة دي من السجل، ومعاها أي أخطاء مصنّفة منها، والتقييم بيتشال لو مفيش حل مقبول فاضل لصاحبها.">
                  حذف المحاولة
                </ConfirmSubmit>
              </form>
            </div>
          ))
        )}
      </div>

    </div>
  );
}
