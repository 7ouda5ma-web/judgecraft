import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { contestParticipantCount, contestProblems, contestSolvedSlugs, contestStandings, contestState, getContest, isContestParticipant } from "@/lib/db";
import { GUEST_COOKIE } from "@/lib/identity";
import Countdown from "@/components/Countdown";
import JoinContest from "@/components/JoinContest";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const contest = getContest(slug);
  if (!contest) return { title: "مسابقة غير موجودة" };
  return {
    title: contest.title_ar,
    description: contest.description_ar || `${contest.title_ar} — مسابقة على JudgeCraft.`,
    alternates: { canonical: `/contests/${contest.slug}` },
  };
}

const STATE_LABEL: Record<string, string> = {
  running: "جارية الآن",
  upcoming: "قادمة",
  ended: "منتهية",
};

function formatDate(seconds: number): string {
  return new Date(seconds * 1000).toLocaleString("ar-EG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
}

export default async function ContestPage({ params }: PageProps) {
  const { slug } = await params;
  const contest = getContest(slug);
  if (!contest) notFound();
  const state = contestState(contest);
  const problems = contestProblems(contest.id);
  const standings = contestStandings(contest);
  const guestId = (await cookies()).get(GUEST_COOKIE)?.value ?? "";
  const joined = isContestParticipant(contest.id, guestId);
  const solvedSlugs = contestSolvedSlugs(contest, guestId);
  const participants = contestParticipantCount(contest.id);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <nav className="row small muted" aria-label="مسار التنقل">
        <Link href="/contests">المسابقات</Link>
        <span>/</span>
        <span className="gold">{contest.title_ar}</span>
      </nav>

      <div className="section-head">
        <h1 className="h2" style={{ margin: 0 }}>
          {contest.title_ar}
        </h1>
        <span className={`chip tiny${state === "running" ? " chip-gold" : ""}`}>{STATE_LABEL[state]}</span>
        {state === "running" ? <Countdown target={contest.ends_at * 1000} label="باقي من الوقت" /> : null}
        {state === "upcoming" ? <Countdown target={contest.starts_at * 1000} label="بتفتح بعد" /> : null}
        <span className="chip tiny">{participants} مشارك</span>
        <span className="spacer" />
        <JoinContest slug={contest.slug} joined={joined} />
      </div>
      {contest.description_ar ? <p className="small muted" style={{ margin: 0 }}>{contest.description_ar}</p> : null}
      <p className="tiny muted mono" style={{ margin: 0 }}>
        من {formatDate(contest.starts_at)} إلى {formatDate(contest.ends_at)}
      </p>

      <section className="card stack" style={{ gap: 8 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          المسائل
        </h2>
        {problems.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>
            المسائل هتظهر هنا أول ما تتضاف للمسابقة.
          </p>
        ) : (
          <div className="stack" style={{ gap: 6 }}>
            {problems.map((problem, index) => (
              <div key={problem.slug} className="row" style={{ gap: 10 }}>
                <span className="problem-num">{String.fromCharCode(65 + index)}</span>
                {state === "upcoming" ? (
                  <span className="muted">{problem.title_ar}</span>
                ) : (
                  <Link href={`/problems/${problem.slug}`}>{problem.title_ar}</Link>
                )}
                <span className="spacer" />
                {solvedSlugs.includes(problem.slug) ? <span className="chip chip-gold tiny">محلولة ✓</span> : null}
                {state === "upcoming" ? <span className="chip tiny">بتفتح بعد</span> : null}
                <span className="chip tiny">{problem.points} نقطة</span>
                <span className="chip tiny">{problem.difficulty}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card stack" style={{ gap: 8 }}>
        <div className="row">
          <h2 className="h3" style={{ margin: 0 }}>
            الترتيب
          </h2>
          <span className="spacer" />
          <span className="chip tiny">{standings.length} متدرب</span>
        </div>
        <div className="problem-table">
            <div className="problem-row" style={{ fontSize: 12, color: "rgb(var(--muted-rgb))" }}>
              <span className="problem-num">#</span>
              <div>المتدرب</div>
              <span>حل</span>
              <span>نقاط</span>
              <span>جزاء</span>
              <span>آخر حل</span>
              <span>التقييم</span>
            </div>
            {standings.length === 0 ? (
              <div className="problem-row">
                <span className="tiny muted">لسه محدش حل مسألة في وقت المسابقة. أول حل مقبول بيظهر هنا على طول.</span>
              </div>
            ) : null}
            {standings.map((row, index) => (
              <div key={row.guest_id} className="problem-row">
                <span className="problem-num">{index + 1}</span>
                <div className="small">{row.name}</div>
                <span>{row.solved}</span>
                <span className="mono">{row.points}</span>
                <span>{row.penalty}</span>
                <span className="tiny muted">
                  {row.lastAcceptedAt ? new Date(row.lastAcceptedAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" }) : "—"}
                </span>
                <span className="mono">{row.rating}</span>
              </div>
            ))}
          </div>
      </section>
    </div>
  );
}
