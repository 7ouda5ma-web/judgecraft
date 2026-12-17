import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * There is no discoverable admin URL. Anything that guesses at the obvious
 * paths gets a real 404 instead of a redirect, so the panel cannot be probed.
 */
const HIDDEN = [/^\/admin(\/|$)/, /^\/login(\/|$)/, /^\/register(\/|$)/];

/**
 * Report-only CSP: the policy is sent with every response and violations are
 * reported to /api/csp-report, but nothing is blocked yet. Inline styles and
 * scripts are allowed because Next injects both.
 */
const CSP = [
  "default-src 'self'",
  "img-src 'self' data: https:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline'",
  "connect-src 'self'",
  "font-src 'self' data:",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (HIDDEN.some((pattern) => pattern.test(pathname))) {
    return NextResponse.rewrite(new URL("/_hidden-not-found", request.url));
  }
  const response = NextResponse.next();
  response.headers.set("content-security-policy-report-only", `${CSP}; report-uri /api/csp-report`);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|art/).*)"],
};
