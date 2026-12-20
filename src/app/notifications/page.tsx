import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { listNotifications, markAllRead, unreadCount } from "@/lib/notifications";
import PushSetup from "@/components/PushSetup";
import { listReleases } from "@/lib/releases";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "الإشعارات", alternates: { canonical: "/notifications" } };

const KIND_LABEL: Record<string, string> = {
  release: "الجديد في المنصة",
  signup: "حساب جديد",
  login: "دخول",
  submit: "تسليم",
  approve: "موافقة",
  reject: "رفض",
  system: "النظام",
};

function when(seconds: number): string {
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - seconds);
  if (diff < 60) return "دلوقتي";
  if (diff < 3600) return `من ${Math.floor(diff / 60)} دقيقة`;
  if (diff < 86_400) return `من ${Math.floor(diff / 3600)} ساعة`;
  if (diff < 604_800) return `من ${Math.floor(diff / 86_400)} يوم`;
  return new Date(seconds * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

export default async function NotificationsPage() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");

  const releases = listReleases(8);
  const rows = listNotifications(user).filter((row) => row.kind !== "release");
  const unread = unreadCount(user);

  async function markRead() {
    "use server";
    const who = await currentUser();
    markAllRead(who);
    redirect("/notifications");
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="section-head">
        <div>
          <h1 className="h2">الإشعارات</h1>
          <p className="small muted" style={{ margin: "4px 0 0" }}>
            كل اللي حصل على المنصة، وكل اللي يخصك.
          </p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="chip chip-gold">{unread} غير مقروء</span>
          {unread > 0 ? (
            <form action={markRead}>
              <button type="submit" className="btn btn-sm btn-ghost">
                علّم الكل كمقروء
              </button>
            </form>
          ) : null}
        </div>
      </div>

      {releases.length > 0 ? (
        <section className="card card-gold stack" style={{ gap: 10 }}>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <strong className="gold">الجديد في المنصة</strong>
            <span className="spacer" />
            <span className="chip tiny">{releases.length} تحديث</span>
          </div>
          <div className="stack" style={{ gap: 8 }}>
            {releases.map((release) => (
              <div key={release.id} className="notif-row">
                <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
                  <span className="notif-title">{release.title_ar}</span>
                  <span className="tiny muted">
                    {new Date(release.created_at * 1000).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "long",
                      timeZone: "Africa/Cairo",
                    })}
                  </span>
                </div>
                {release.body_ar ? (
                  <p className="small muted" style={{ margin: "4px 0 0" }}>
                    {release.body_ar}
                  </p>
                ) : null}
                {release.href ? (
                  <Link href={release.href} className="tiny gold" style={{ display: "inline-block", marginTop: 4 }}>
                    شوف التحديث
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="card stack" style={{ gap: 8 }}>
        <strong className="small">إشعارات النظام على الجهاز</strong>
        <PushSetup />
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <p className="small muted" style={{ margin: 0 }}>
            مفيش إشعارات لسه. أول ما يحصل حاجة على المنصة هتظهر هنا فورًا.
          </p>
        </div>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          {rows.map((row) => (
            <div key={row.id} className={`notif-row${row.read_at ? "" : " is-new"}`}>
              <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
                <span className="notif-title">{row.title_ar}</span>
                <span className="tiny muted">{when(row.created_at)}</span>
              </div>
              {row.body_ar ? (
                <p className="small muted" style={{ margin: "4px 0 0" }}>
                  {row.body_ar}
                </p>
              ) : null}
              <div className="row" style={{ gap: 8, marginTop: 6 }}>
                <span className="chip tiny">{KIND_LABEL[row.kind] ?? row.kind}</span>
                {row.href ? (
                  <Link href={row.href} className="tiny gold">
                    افتح
                  </Link>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
