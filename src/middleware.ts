import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * There is no discoverable admin URL. Anything that guesses at the obvious
 * paths gets a real 404 instead of a redirect, so the panel cannot be probed.
 */
const HIDDEN = [/^\/admin(\/|$)/, /^\/login(\/|$)/, /^\/register(\/|$)/];

/**
 * Enforced CSP. Scripts are allowed by nonce only (Next reads the nonce out of
 * this header and stamps its own script tags with it), so an injected inline
 * script has nothing to run under. Styles stay inline-allowed because the app
 * ships its styling that way. Violations still report to /api/csp-report, which
 * only writes a summary line to the server log.
 */
const csp = (nonce: string) =>
  [
    "default-src 'self'",
    "img-src 'self' data: https:",
    "style-src 'self' 'unsafe-inline'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "connect-src 'self'",
    // The push service worker is a same-origin file; naming it keeps it out of
    // the script-src nonce rule, which only governs page scripts.
    "worker-src 'self'",
    "manifest-src 'self'",
    "font-src 'self' data:",
    "frame-src https://www.youtube-nocookie.com https://www.youtube.com https://accounts.google.com",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "report-uri /api/csp-report",
  ].join("; ");

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (HIDDEN.some((pattern) => pattern.test(pathname))) {
    return NextResponse.rewrite(new URL("/_hidden-not-found", request.url));
  }
  // Every visitor gets a stable id, so the platform keeps one row per person
  // from the very first page view without asking them for anything.
  const cookieHeader = request.headers.get("cookie") || "";
  const existingGuest = /(?:^|;\s*)jc_guest=([A-Za-z0-9_-]{16,64})/.exec(cookieHeader)?.[1];
  const guestId = existingGuest ?? crypto.randomUUID().replace(/-/g, "").slice(0, 24);
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const policy = csp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-jc-guest", guestId);
  // The layout records the page view in the Node runtime, where the database
  // lives; the edge only passes the path along.
  requestHeaders.set("x-jc-path", pathname + (request.nextUrl.search || ""));
  requestHeaders.set("content-security-policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("content-security-policy", policy);
  if (!existingGuest) {
    response.cookies.set("jc_guest", guestId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.COOKIE_SECURE === "1",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  // Crawlers and link previews must be able to read the HTML: never no-store, and
  // always revalidate, so a cached copy can never carry a stale nonce.
  if (request.method === "GET" && !pathname.startsWith("/ops-") && !request.headers.get("cookie")?.includes("jc_session")) {
    response.headers.set("cache-control", "public, max-age=0, must-revalidate");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|art/).*)"],
};
