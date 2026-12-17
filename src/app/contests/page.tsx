import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "المسابقات",
  description: "مسابقات JudgeCraft بترتيب ICPC: نقاط، جزاء زمني، وترتيب مباشر.",
  alternates: { canonical: "/contests" },
};

export default function ContestsPage() {
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">المسابقات</h1>
        <span className="chip chip-gold">قريبًا</span>
      </div>
      <div className="empty-card">
        <h2>لا توجد مسابقة جارية الآن</h2>
        <p>
          المسابقات القادمة ستظهر هنا بترتيب ICPC: عدد المسائل المحلولة، والجزاء الزمني، وترتيب مباشر يتحدث مع
          كل إرسال. حتى ذلك الحين، تدرّب على بنك المسائل.
        </p>
        <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
          <Link href="/problems" className="btn btn-gold btn-sm">
            اذهب إلى المسائل
          </Link>
        </div>
      </div>
    </div>
  );
}
