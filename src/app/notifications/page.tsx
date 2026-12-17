import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { listNotifications, markAllRead, unreadCount } from "@/lib/notifications";
import PushSetup from "@/components/PushSetup";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "الإشعارات", alternates: { canonical: "/notifications" } };

const KIND_LABEL: Record<string, string> = {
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
  return new Date(seconds * 1000).toLocaleDateString("ar-EG", { day: "numeric", month: "long" });
}

export default async function NotificationsPage() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");

  const rows = listNotifications(user);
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
