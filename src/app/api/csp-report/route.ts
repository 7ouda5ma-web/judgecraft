import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Collects report-only CSP violations. The body is a browser report, so it is
 * only summarised into the server log: it never reaches a page or a user.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      "csp-report"?: { "document-uri"?: string; "violated-directive"?: string; "blocked-uri"?: string };
    };
    const report = body["csp-report"];
    if (report) {
      console.warn("[csp]", report["violated-directive"] ?? "?", report["blocked-uri"] ?? "?", report["document-uri"] ?? "?");
    }
  } catch {
    /* a malformed report is not worth a response body */
  }
  return new NextResponse(null, { status: 204 });
}
