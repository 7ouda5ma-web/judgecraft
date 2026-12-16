import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "JudgeCraft — منصة سقراط الذكي للبرمجة التنافسية",
    template: "%s | JudgeCraft",
  },
  description:
    "منصة تدريب عربية للبرمجة التنافسية: مسائل مصحّحة آليًا بلغتي بايثون وC++، ومدرب ذكي اسمه سقراط يرشدك إلى خطئك دون أن يعطيك الحل.",
  applicationName: "JudgeCraft",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ar_EG",
    siteName: "JudgeCraft",
    title: "JudgeCraft — منصة سقراط الذكي للبرمجة التنافسية",
    description: "تدرّب على مسائل ICPC بالعربية، مع مصحّح آلي حقيقي ومدرب لا يعطيك الحل.",
    url: SITE_URL,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#060b13",
  width: "device-width",
  initialScale: 1,
};

function LaurelMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <g fill="none" stroke="#d9b45a" strokeWidth="2" strokeLinecap="round">
        <path d="M17 39c-6-4-9-10-9-17" />
        <path d="M31 39c6-4 9-10 9-17" />
      </g>
      <g fill="#f0d491" opacity="0.9">
        <ellipse cx="11" cy="29" rx="3.1" ry="1.7" transform="rotate(-38 11 29)" />
        <ellipse cx="9.6" cy="23" rx="3.1" ry="1.7" transform="rotate(-16 9.6 23)" />
        <ellipse cx="10.6" cy="17" rx="3.1" ry="1.7" transform="rotate(6 10.6 17)" />
        <ellipse cx="37" cy="29" rx="3.1" ry="1.7" transform="rotate(38 37 29)" />
        <ellipse cx="38.4" cy="23" rx="3.1" ry="1.7" transform="rotate(16 38.4 23)" />
        <ellipse cx="37.4" cy="17" rx="3.1" ry="1.7" transform="rotate(-6 37.4 17)" />
      </g>
      <circle cx="24" cy="20" r="7.4" fill="none" stroke="#d9b45a" strokeWidth="2" />
      <path d="M24 16.4v7.2M20.4 20h7.2" stroke="#f0d491" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const NAV = [
  { href: "/", label: "الرئيسية" },
  { href: "/problems", label: "المسائل" },
  { href: "/problems?difficulty=medium", label: "تدريب" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <div className="shell">
          <header className="header">
            <div className="container header-inner">
              <Link href="/" className="brand" aria-label="JudgeCraft — الصفحة الرئيسية">
                <LaurelMark />
                <span className="brand-text">
                  <span className="brand-name">JudgeCraft</span>
                  <span className="brand-sub">منصة سقراط الذكي</span>
                </span>
              </Link>
              <nav className="nav" aria-label="التنقل الرئيسي">
                {NAV.map((item) => (
                  <Link key={item.href + item.label} href={item.href}>
                    {item.label}
                  </Link>
                ))}
              </nav>
              <span className="spacer" />
              <Link href="/problems" className="btn btn-gold btn-sm">
                ابدأ التدريب
              </Link>
            </div>
          </header>
          <main className="main">
            <div className="container">{children}</div>
          </main>
          <footer className="footer">
            <div className="container row" style={{ justifyContent: "space-between" }}>
              <span>JudgeCraft | منصة تدريب للمسابقات البرمجية</span>
              <span>BATU ICPC Community · جامعة برج العرب التكنولوجية</span>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
