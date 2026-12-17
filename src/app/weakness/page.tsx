import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "خريطة أخطائي",
  description: "تصنيف أخطائك حسب نوع الخطأ حتى تعرف ما تكرره.",
  alternates: { canonical: "/weakness" },
};

export default function WeaknessPage() {
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">خريطة أخطائي</h1>
        <span className="chip chip-gold">قريبًا</span>
      </div>
      <div className="empty-card">
        <h2>اعرف نوع خطئك المتكرر</h2>
        <p>
          بعد كل إرسال فاشل، يشرح المتدرب سبب الفشل بكلماته، فيصنّف سقراط الخطأ: حدّ خاطئ، فائض، تعقيد، حالة
          صفرية، أو غيرها. تظهر هنا خريطة بما تكرره أكثر.
        </p>
        <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
          <Link href="/problems" className="btn btn-gold btn-sm">
            ابدأ التدريب
          </Link>
        </div>
      </div>
    </div>
  );
}
