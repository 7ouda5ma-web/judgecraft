import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { listReleases } from "@/lib/releases";
import AdminNav from "../AdminNav";
import { publishReleaseNote } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "الجديد في المنصة — لوحة التحكم", robots: { index: false, follow: false } };

export default async function AdminReleases() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const releases = listReleases(30);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="section-head">
        <h1 className="h2">الجديد في المنصة</h1>
        <span className="chip chip-gold">{releases.length} تحديث منشور</span>
      </div>
      <AdminNav active="/ops-7f21c9/releases" />

      <form action={publishReleaseNote} className="card stack" style={{ gap: 10 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          انشر تحديث
        </h2>
        <p className="tiny muted" style={{ margin: 0 }}>
          بيتنشر لكل الحسابات على المنصة، وبيوصل كإشعار على الموبايل لكل واحد فعّل الإشعارات. مفيش إيميل.
        </p>
        <label className="stack small" style={{ gap: 4 }}>
          العنوان
          <input className="input" name="title" required maxLength={120} placeholder="مثال: صفحة الشارات بقت لايف" />
        </label>
        <label className="stack small" style={{ gap: 4 }}>
          سطر واحد بيشرح التغيير
          <textarea className="input" name="body" rows={3} maxLength={280} placeholder="إيه اللي اتغير وإيه اللي هيستفيد منه الطالب" />
        </label>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <label className="stack small" style={{ gap: 4 }}>
            العنوان بالإنجليزي (اختياري، للإشعار على الموبايل)
            <input className="input" name="title_en" dir="ltr" maxLength={120} />
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            لينك التحديث
            <input className="input" name="href" dir="ltr" defaultValue="/notifications" />
          </label>
        </div>
        <div className="row">
          <button type="submit" className="btn btn-gold">
            انشر لكل الحسابات
          </button>
        </div>
      </form>

      <section className="card stack" style={{ gap: 10 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          المنشور
        </h2>
        {releases.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>
            مفيش تحديثات منشورة بعد.
          </p>
        ) : (
          <div className="stack" style={{ gap: 8 }}>
            {releases.map((release) => (
              <div key={release.id} className="notif-row">
                <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
                  <span className="notif-title">{release.title_ar}</span>
                  <span className="tiny muted">
                    {new Date(release.created_at * 1000).toLocaleString("ar-EG", {
                      day: "numeric",
                      month: "long",
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Africa/Cairo",
                    })}
                  </span>
                </div>
                {release.body_ar ? (
                  <p className="small muted" style={{ margin: "4px 0 0" }}>
                    {release.body_ar}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
