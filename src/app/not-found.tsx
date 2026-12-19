import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "الصفحة مش موجودة — JudgeCraft",
  robots: { index: false, follow: false },
};

/** A page that is not there still answers in the platform's own language. */
export default function NotFound() {
  return (
    <div className="container stack" style={{ gap: 14, padding: "56px 0", alignItems: "center", textAlign: "center" }}>
      <span className="chip chip-gold tiny">404</span>
      <h1 className="h2" style={{ margin: 0 }}>
        الصفحة دي مش موجودة
      </h1>
      <p className="small muted" style={{ margin: 0, maxWidth: 460 }}>
        يمكن اللينك قديم أو مكتوب غلط. تقدر ترجع من هنا وتكمل تدريبك عادي.
      </p>
      <div className="row" style={{ gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
        <Link href="/" className="btn btn-gold btn-sm">
          الرئيسية
        </Link>
        <Link href="/problems" className="btn btn-sm btn-ghost">
          المسائل
        </Link>
        <Link href="/boxes" className="btn btn-sm btn-ghost">
          المواد
        </Link>
      </div>
    </div>
  );
}
