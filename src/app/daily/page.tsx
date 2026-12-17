import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { pageMeta } from "@/lib/seo";
import { currentUser } from "@/lib/auth";
import { GUEST_COOKIE } from "@/lib/identity";
import { cairoDay, dailyQuestions, problemOfDay, streakFor } from "@/lib/daily";
import DailyQuiz from "@/components/DailyQuiz";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: "تحدي اليوم — JudgeCraft",
  description: "مسألة اليوم وكويز قصير من المواضيع اللي خلصتها، مع عدّاد أيام متواصلة.",
  path: "/daily",
});

const DIFFICULTY: Record<string, string> = { easy: "سهل", medium: "متوسط", hard: "صعب" };

export default async function DailyPage() {
  const day = cairoDay();
  const user = await currentUser();
  const guestId = (await cookies()).get(GUEST_COOKIE)?.value ?? null;
  const problem = problemOfDay(day);
  const questions = dailyQuestions(guestId, day);
  const streak = streakFor(user?.id ?? null, day);
  const prettyDay = new Intl.DateTimeFormat("ar-EG", { timeZone: "Africa/Cairo", dateStyle: "full" }).format(new Date());

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">تحدي اليوم</h1>
        <span className="chip chip-gold">{prettyDay}</span>
      </div>

      <section className="card stack" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <h2 className="h3" style={{ margin: 0 }}>
            مسألة اليوم
          </h2>
          <span className="spacer" />
          <span className="chip tiny">🔥 {streak} يوم متواصل</span>
        </div>
        {problem ? (
          <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            <Link href={`/problems/${problem.slug}`} className="gold" style={{ fontWeight: 800 }}>
              {problem.title_ar}
            </Link>
            <span className="chip tiny">{DIFFICULTY[problem.difficulty] ?? problem.difficulty}</span>
            <span className="chip tiny">{problem.points} نقطة</span>
            <span className="spacer" />
            <Link href={`/problems/${problem.slug}`} className="btn btn-gold btn-sm">
              ابدأ الحل
            </Link>
          </div>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            مفيش مسائل في البنك بعد.
          </p>
        )}
        <p className="tiny muted" style={{ margin: 0 }}>
          المسألة بتتغير كل يوم عند منتصف الليل بتوقيت القاهرة، وهي نفسها لكل الزوار في نفس اليوم.
        </p>
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          كويز سريع
        </h2>
        <DailyQuiz questions={questions} signedIn={Boolean(user)} />
      </section>
    </div>
  );
}
