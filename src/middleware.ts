import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * There is no discoverable admin URL. Anything that guesses at the obvious
 * paths gets a real 404 instead of a redirect, so the panel cannot be probed.
 */
const HIDDEN = [/^\/admin(\/|$)/, /^\/login(\/|$)/, /^\/register(\/|$)/];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (HIDDEN.some((pattern) => pattern.test(pathname))) {
    return NextResponse.rewrite(new URL("/_hidden-not-found", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/login", "/register"],
};
