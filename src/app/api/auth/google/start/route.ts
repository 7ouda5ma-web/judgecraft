import { NextResponse } from "next/server";
import { randomBytes } from "crypto";

export const dynamic = "force-dynamic";

const STATE_COOKIE = "jc_oauth_state";

/**
 * Starts the Google sign-in. The client id and secret live in the environment
 * (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET), never in the repo; when they are
 * missing the visitor is sent back to the sign-in page with a clear message.
 */
export async function GET(request: Request) {
  const clientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
  const origin = new URL(request.url).origin;
  if (!clientId) {
    return NextResponse.redirect(`${origin}/ops-7f21c9/signin?google=missing`, { status: 302 });
  }

  const state = randomBytes(24).toString("base64url");
  const redirectUri = `${origin}/api/auth/google/callback`;
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(url.toString(), { status: 302 });
  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "1",
    path: "/",
    maxAge: 600,
  });
  return response;
}
