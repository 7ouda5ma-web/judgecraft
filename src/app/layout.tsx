import type { Metadata, Viewport } from "next";
import Link from "next/link";
import ViewControls from "@/components/ViewControls";
import HeaderMenu from "@/components/HeaderMenu";
import JsonLd from "@/components/JsonLd";
import AssistantDock from "@/components/AssistantDock";
import "./globals.css";
import { headers } from "next/headers";
import CardInteractions from "@/components/CardInteractions";
import { trackVisitor } from "@/lib/visitors";
import GoogleOneTap from "@/components/GoogleOneTap";
import Greeting from "@/components/Greeting";
import NotificationBell from "@/components/NotificationBell";
import NotificationVoice from "@/components/NotificationVoice";
import LanguageToggle from "@/components/LanguageToggle";
import { unreadCount } from "@/lib/notifications";
import { MODE_PALETTES, MODE_TOKENS, themeCss, tokensFromSettings } from "@/lib/theme";
import { recordVisit } from "@/lib/db";
import { getDb, getSettings } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { cookies } from "next/headers";
import { lastActivity } from "@/lib/progress";


/**
 * Every page is rendered per request. The nonce in the Content-Security-Policy
 * has to match the script tags Next writes, and a prerendered page would ship a
 * nonce baked at build time, so the shell is dynamic on purpose.
 */
export const dynamic = "force-dynamic";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "JudgeCraft — منصة سقراط الذكي للبرمجة التنافسية",
    template: "%s | JudgeCraft",
  },
  description:
    "منصة تدريب عربية للبرمجة التنافسية: مسائل مصحّحة آليًا بخمس لغات: بايثون وC++ وC وجافا وجافاسكريبت، ومدرب ذكي اسمه سقراط يرشدك إلى خطئك دون أن يعطيك الحل.",
  applicationName: "JudgeCraft",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ar_EG",
    siteName: "JudgeCraft",
    title: "JudgeCraft — منصة سقراط الذكي للبرمجة التنافسية",
    description: "تدرّب على مسائل ICPC بالعربية، مع مصحّح آلي حقيقي ومدرب لا يعطيك الحل.",
    url: SITE_URL,
    images: [
      {
        url: "/og-v2.png",
        secureUrl: "/og-v2.png",
        type: "image/png",
        width: 1200,
        height: 630,
        alt: "JudgeCraft — منصة تدريب للمسابقات البرمجية",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "JudgeCraft — منصة سقراط الذكي للبرمجة التنافسية",
    description: "تدرّب على مسائل ICPC بالعربية، مع مصحّح آلي حقيقي ومدرب لا يعطيك الحل.",
    images: ["/og-v2.png"],
  },
  robots: { index: true, follow: true },
  // Mahmoud's own Google Search Console URL-prefix verification. It stays in
  // the markup permanently, including after Google finishes verifying.
  verification: { google: "v8uVQCaKqXchgxwIuBmAtjQ27G6xlIWnZD8BUzgK06A" },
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

const ICON = {
  gear: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 14.1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 7a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 3h.1A2 2 0 1 1 13 3v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 9v.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1.9z",
  home: "M3 11l9-8 9 8v9a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z",
  problems: "M4 5h16M4 12h10M4 19h7",
  contests: "M8 3h8v5a4 4 0 0 1-8 0zM5 4H3v2a3 3 0 0 0 3 3M19 4h2v2a3 3 0 0 1-3 3M9 21h6M12 12v9",
  attempts: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5",
  board: "M4 20h16M7 20V10M12 20V4M17 20v-7",
  exams: "M6 3h9l3 3v15H6zM9 12h6M9 16h6",
  weakness: "M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2",
  badges: "M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.2l5.9-.9z",
};

const NAV = [
  { href: "/", label: "الرئيسية", icon: "home" },
  { href: "/problems", label: "المسائل", icon: "problems" },
  { href: "/contests", label: "المسابقات", icon: "contests" },
  { href: "/submissions", label: "محاولاتي", icon: "attempts" },
  { href: "/leaderboard", label: "المتصدرين", icon: "board" },
  { href: "/exams", label: "الامتحانات", icon: "exams" },
  { href: "/weakness", label: "خريطة أخطائي", icon: "weakness" },
  { href: "/badges", label: "شاراتي", icon: "badges" },
] as const;

function NavIcon({ name }: { name: keyof typeof ICON }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      <path d={ICON[name]} />
    </svg>
  );
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The owner's accent colour is applied as the site-wide CSS variable, so one
  // setting changes the whole palette instead of a preview that goes nowhere.
  const settings = getSettings();
  const tokens = tokensFromSettings(settings);
  const head = await headers();
  const guestId = head.get("x-jc-guest");
  if (guestId) {
    try {
      trackVisitor({
        guestId,
        ip: (head.get("x-forwarded-for") || "").split(",").pop()?.trim() || head.get("x-real-ip") || "",
        userAgent: head.get("user-agent") || "",
      });
    } catch {
      /* tracking must never break a page */
    }
  }
  // A stored announcement link can point at a contest slug that no longer
  // exists (that is where the 404 came from): fall back to the live contest.
  let announcementHref = "";
  if (settings.announcement_url) {
    const stored = settings.announcement_url;
    if (stored.startsWith("/contests/")) {
      const slug = stored.slice("/contests/".length);
      try {
        announcementHref = getDb().prepare("SELECT slug FROM contests WHERE slug = ?").get(slug) ? stored : "";
      } catch {
        announcementHref = "";
      }
      if (!announcementHref) {
        try {
          const first = getDb().prepare("SELECT slug FROM contests ORDER BY starts_at DESC LIMIT 1").get() as { slug?: string } | undefined;
          if (first?.slug) announcementHref = `/contests/${first.slug}`;
        } catch {
          announcementHref = "";
        }
      }
    } else {
      announcementHref = stored;
    }
  }

  const user = await currentUser();
  // Every real page view is written down for the «الطلاب والزائرين» tab: the
  // middleware hands the path over, and the visit is linked to the account when
  // the visitor has one. Failures never affect the page.
  try {
    const head = await headers();
    const path = head.get("x-jc-path") || "";
    const visitor = head.get("x-jc-guest") || "";
    if (path && visitor && !path.startsWith("/ops-") && !path.startsWith("/api/")) {
      const forwarded = (head.get("x-forwarded-for") || "").split(",")[0]?.trim() || "";
      recordVisit({
        visitor,
        path,
        ip: forwarded,
        ua: head.get("user-agent") || "",
        userId: user?.id ?? null,
      });
    }
  } catch {
    /* a visit that cannot be logged must never break the page */
  }
  // A guest has no account, so the name they typed on their first visit is kept
  // in a cookie and used to greet them by name, the same way a member is greeted.
  const guestNameRaw = user ? "" : ((await cookies()).get("jc_guest_name")?.value ?? "");
  let guestName: string | undefined;
  try {
    guestName = guestNameRaw ? decodeURIComponent(guestNameRaw) : undefined;
  } catch {
    guestName = undefined;
  }
  // The visitor's own choice wins over the site default: an account keeps its
  // mode on every device, a guest keeps it in a cookie.
  let accountMode: string | undefined;
  let accountPalette: string | undefined;
  if (user) {
    try {
      const row = getDb().prepare("SELECT theme_mode, theme_palette FROM users WHERE id = ?").get(user.id) as
        | { theme_mode?: string; theme_palette?: string }
        | undefined;
      accountMode = row?.theme_mode || undefined;
      accountPalette = row?.theme_palette || undefined;
    } catch {
      accountMode = undefined;
    }
  }
  const cookieMode = (await cookies()).get("jc_theme")?.value;
  const chosenMode = accountMode === "light" || accountMode === "dark" ? accountMode : cookieMode === "light" || cookieMode === "dark" ? cookieMode : tokens.mode;
  const cookiePalette = (await cookies()).get("jc_palette")?.value;
  const wantedPalette = accountPalette || cookiePalette || "";
  const chosenPalette = MODE_PALETTES[chosenMode].find((entry) => entry.id === wantedPalette)?.tokens;
  const palette = chosenPalette ?? (chosenMode === tokens.mode ? tokens : MODE_TOKENS[chosenMode]);
  return (
    <html lang="ar" dir="rtl" data-theme={chosenMode} style={{ colorScheme: chosenMode }}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss(palette) }} />
      </head>
      <body>
        <Greeting
          role={user?.role}
          name={user?.display_name || undefined}
          guestName={guestName}
          resume={user ? lastActivity(user.id) : null}
        />
        <CardInteractions />
        {user ? null : (
          <GoogleOneTap clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ""} nonce={head.get("x-nonce") || ""} />
        )}
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "WebSite",
                name: "JudgeCraft",
                url: "https://thejudgecraft.xyz",
                inLanguage: "ar",
                description: "منصة تدريب عربية للبرمجة التنافسية مع مصحّح آلي بأربع لغات ومدرب ذكي.",
                potentialAction: {
                  "@type": "SearchAction",
                  target: "https://thejudgecraft.xyz/problems?q={search_term_string}",
                  "query-input": "required name=search_term_string",
                },
              },
              {
                "@type": "Organization",
                name: "JudgeCraft",
                url: "https://thejudgecraft.xyz",
                logo: "https://thejudgecraft.xyz/og-v2.png",
                sameAs: ["https://github.com/7ouda5ma-web/judgecraft"],
              },
            ],
          }}
        />
        <div className="shell">
          <header className="header">
            <div className="container header-inner">
              <Link href="/" className="brand" aria-label="JudgeCraft — الصفحة الرئيسية">
                <span className="brand-mark-wrap">
                  <LaurelMark />
                  <Link href="/ops-7f21c9/signin" className="plus-hit" aria-label="" tabIndex={0} />
                </span>
                <span className="brand-text">
                  <span className="brand-name">JudgeCraft</span>
                  <span className="brand-sub">منصة سقراط الذكي</span>
                </span>
              </Link>
              <nav className="nav" aria-label="التنقل الرئيسي">
                {NAV.map((item) => (
                  <Link key={item.href} href={item.href}>
                    <NavIcon name={item.icon} />
                    {item.label}
                  </Link>
                ))}
              </nav>
              <span className="spacer" />
              <Link href="/problems" className="btn btn-gold btn-sm header-cta">
                ابدأ التدريب
              </Link>
              <div className="header-icons">
                {user ? <NotificationBell unread={unreadCount(user)} /> : null}
                {user ? <NotificationVoice /> : null}
                <HeaderMenu items={NAV.map((item) => ({ href: item.href, label: item.label }))} />
                <ViewControls />
                {user && user.role === "owner" ? (
                  <Link href="/ops-7f21c9" className="icon-btn" aria-label="لوحة التحكم" title="لوحة التحكم">
                    <NavIcon name="gear" />
                  </Link>
                ) : null}
              </div>
            </div>
          </header>
          {settings.announcement ? (
            <div className="announce">
              <div className="container announce-inner">
                <span>{settings.announcement}</span>
                {announcementHref ? (
                  <Link href={announcementHref} className="gold tiny">التفاصيل</Link>
                ) : null}
              </div>
            </div>
          ) : null}
          <main className="main">
            <div className="container">{children}</div>
          </main>
          <footer className="footer">
            <div className="container row" style={{ justifyContent: "space-between" }}>
              <span>JudgeCraft | منصة تدريب للمسابقات البرمجية</span>
              <span>BATU ICPC Community · جامعة برج العرب التكنولوجية</span>
            </div>
          </footer>
          <LanguageToggle />
          <AssistantDock />
        </div>
      </body>
    </html>
  );
}
