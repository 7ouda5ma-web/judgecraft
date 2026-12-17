import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { listBoxes } from "@/lib/db";
import AdminNav from "../../AdminNav";
import { saveMaterial } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "صفحة جديدة", robots: { index: false, follow: false } };

export default async function NewPage() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");

  const boxes = listBoxes();

  return (
    <div className="stack" style={{ gap: 16 }}>
      <h1 className="h2" style={{ margin: 0 }}>صفحة جديدة</h1>
      <AdminNav active="/ops-7f21c9/pages/new" />
      <p className="tiny muted" style={{ margin: 0 }}>
        اكتب نص الصفحة، وارفق ملف (PDF أو صورة) لو محتاج — بتنشر في الصندوق اللي تختاره.
      </p>

      <form action={saveMaterial} className="card stack" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <label className="stack small" style={{ gap: 4 }}>
            الصندوق
            <select className="input" name="box_id" required>
              {boxes.map((box) => (
                <option key={box.id} value={box.id}>{box.title_ar}</option>
              ))}
            </select>
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            النوع
            <select className="input" name="kind" defaultValue="page">
              <option value="page">صفحة نصية</option>
              <option value="lesson">درس</option>
              <option value="problem">مسألة</option>
            </select>
          </label>
          <label className="stack small" style={{ gap: 4 }}>
            العنوان
            <input className="input" name="title_ar" required />
          </label>
        </div>
        <textarea className="input" name="body_md" rows={10} placeholder="نص الصفحة (Markdown)" />
        <label className="stack small" style={{ gap: 4 }}>
          ملف مرفق (اختياري، حتى ٢٠ م.ب)
          <input className="input" type="file" name="file" />
        </label>
        <div className="row">
          <button type="submit" className="btn btn-gold btn-sm">نشر الصفحة</button>
        </div>
      </form>
    </div>
  );
}
