import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { contestProblems, getSettings, listContests } from "@/lib/db";
import ContestProblemEditor from "@/components/ContestProblemEditor";
import ThemeEditor from "@/components/ThemeEditor";
import AdminNav from "../AdminNav";
import { createContest, saveContestProblems, saveSettings, sendTestMail } from "../actions";
import { pushReminderCommand, pushSendKey } from "@/lib/push-key";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "الإعدادات — لوحة التحكم", robots: { index: false, follow: false } };

export default async function AdminSettings() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const settings = getSettings();
  const contests = listContests();
  // The secret the daily reminder is called with, and the exact command to run.
  const sendKey = pushSendKey();
  const reminderCommand = pushReminderCommand(sendKey);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="section-head">
        <h1 className="h2">الإعدادات</h1>
      </div>
      <AdminNav active="/ops-7f21c9/settings" />

      <ThemeEditor settings={settings} />

      <form action={saveSettings} className="card stack" style={{ gap: 10 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          إعدادات الموقع
        </h2>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <label className="stack small" style={{ gap: 4 }}>
            اسم الموقع
            <input className="input" name="site_name" defaultValue={settings.site_name ?? "JudgeCraft"} />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            حد أسئلة سقراط لكل محاولة
            <input
              className="input"
              name="socrates_limit"
              type="number"
              min={1}
              max={500}
              defaultValue={settings.socrates_limit ?? "12"}
              dir="ltr"
            />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            السطر التعريفي
            <input className="input" name="tagline" defaultValue={settings.tagline ?? ""} />
          </label>
        </div>
        <label className="stack small" style={{ gap: 4 }}>
          إعلان يظهر للزوار
          <textarea className="input" name="announcement" rows={2} defaultValue={settings.announcement ?? ""} />
          <input className="input" name="announcement_url" dir="ltr" placeholder="/contests/batu-icpc-week-1" defaultValue={settings.announcement_url ?? ""} />
        </label>
        <label className="row small" style={{ gap: 8 }}>
          <input type="checkbox" name="registration_open" defaultChecked={(settings.registration_open ?? "1") === "1"} />
          <span>التسجيل مفتوح للطلاب الجدد</span>
        </label>
        <div className="row">
          <button className="btn btn-gold btn-sm" type="submit">
            حفظ الإعدادات
          </button>
        </div>
      </form>

      <form action={sendTestMail} className="card stack" style={{ gap: 8 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          البريد
        </h2>
        <p className="tiny muted" style={{ margin: 0 }}>
          رسايل الحسابات بتمشي على Resend. الزرار ده بيبعت رسالة تجريبية على إيميل المنصة ويتأكد إن الإعدادات شغالة.
        </p>
        <div className="row">
          <button className="btn btn-sm btn-gold" type="submit">
            ابعت رسالة تجريبية
          </button>
          <span className="tiny muted">{process.env.RESEND_API_KEY ? "المفتاح متسجّل" : "المفتاح مش متسجّل"}</span>
        </div>
      </form>

      <form action={createContest} className="card stack" style={{ gap: 10 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          مسابقة جديدة
        </h2>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <label className="stack small" style={{ gap: 4 }}>
            المعرّف
            <input className="input" name="slug" dir="ltr" required />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            العنوان
            <input className="input" name="title_ar" required />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            البداية
            <input className="input" name="starts_at" type="datetime-local" required />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            النهاية
            <input className="input" name="ends_at" type="datetime-local" required />
          </label>
        </div>
        <label className="stack small" style={{ gap: 4 }}>
          الوصف
          <textarea className="input" name="description_ar" rows={2} />
        </label>
        <label className="stack small" style={{ gap: 4 }}>
          مسائل المسابقة (slug مفصولة بفاصلة)
          <input className="input" name="problems" dir="ltr" placeholder="sum-numbers, count-evens" />
        </label>
        <div className="row">
          <button className="btn btn-gold btn-sm" type="submit">
            أنشئ المسابقة
          </button>
        </div>
      </form>

      <section className="card stack" style={{ gap: 12 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          المسابقات الحالية
        </h2>
        {contests.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>
            لا توجد مسابقات بعد.
          </p>
        ) : (
          contests.map((contest) => {
            const rows = contestProblems(contest.id).map((problem) => ({
              slug: problem.slug,
              title_ar: problem.title_ar,
              points: problem.points,
            }));
            return (
              <div key={contest.id} className="stack" style={{ gap: 8 }}>
                <div className="row small">
                  <span>{contest.title_ar}</span>
                  <span className="spacer" />
                  <span className="tiny muted mono">{contest.problem_count} مسألة</span>
                </div>
                {rows.length > 0 ? (
                  <ContestProblemEditor contestSlug={contest.slug} initial={rows} action={saveContestProblems} />
                ) : null}
              </div>
            );
          })
        )}
      </section>

      <section className="card stack" style={{ gap: 10 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          إشعارات الويب — الأمر اليومي
        </h2>
        <p className="small muted" style={{ margin: 0 }}>
          الأمر ده بيبعت تذكير قصير للمشتركين اللي عدّى عليهم ٢٤ ساعة من غير نشاط. حطه في أي مجدول خارجي
          (Railway cron أو أي pinger) مرة واحدة كل يوم. المفتاح سر: متحطّهوش في الريبو ولا في الكود.
        </p>
        <textarea className="input mono tiny" dir="ltr" readOnly rows={3} defaultValue={reminderCommand} />
        <p className="tiny muted" style={{ margin: 0 }}>
          عايز تشوف بس هيتبعت لكام واحد من غير ما يبعت؟ زوّد <span className="mono">?dry=1</span> على اللينك.
        </p>
      </section>
    </div>
  );
}
