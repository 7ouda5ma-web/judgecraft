import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "الامتحانات",
  description: "امتحانات قصيرة بعد كل درس، بدرجة نجاح وتصحيح فوري.",
  alternates: { canonical: "/exams" },
};

export default function ExamsPage() {
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">الامتحانات</h1>
        <span className="chip chip-gold">قريبًا</span>
      </div>
      <div className="empty-card">
        <h2>امتحان بعد كل درس</h2>
        <p>
          كل مادة في المنهج سيكون لها امتحان قصير بدرجة نجاح وتصحيح فوري وشرح لكل سؤال. تُفتح مع نقل المواد
          والكتب المنهجية إلى المنصة.
        </p>
        <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
          <Link href="/problems" className="btn btn-sm">
            تدرّب على المسائل الآن
          </Link>
        </div>
      </div>
    </div>
  );
}
