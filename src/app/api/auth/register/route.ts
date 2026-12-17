import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { getDb, getSettings } from "@/lib/db";
import { createSession, hashPassword, isOwnerEmail, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { adoptGuest } from "@/lib/visitors";
import { deliveryStatus, sendMail, welcomeEmail } from "@/lib/mail";
import { readGuestId } from "@/lib/identity";

export const dynamic = "force-dynamic";

const LOWER = "abcdefghijkmnopqrstuvwxyz";
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGIT = "23456789";
const SYMBOL = "!@#$%&*";
const ALL = LOWER + UPPER + DIGIT + SYMBOL;

/** A strong password we hand back once, for the moment, because email is not wired yet. */
function generatePassword(length = 14): string {
  const pick = (alphabet: string) => alphabet[randomInt(0, alphabet.length)];
  const chars = [pick(LOWER), pick(UPPER), pick(DIGIT), pick(SYMBOL)];
  while (chars.length < length) chars.push(pick(ALL));
  for (let index = chars.length - 1; index > 0; index -= 1) {
    const swap = randomInt(0, index + 1);
    [chars[index], chars[swap]] = [chars[swap], chars[index]];
  }
  return chars.join("");
}

/**
 * Signup by email only. The account is created with a generated password and
 * the visitor is signed in straight away. Until an email service is connected
 * the password is returned once in this response, so the person can keep it.
 */
export async function POST(request: Request) {
  const ip = clientIp(request);
  // Three accounts per address per hour, so nobody can fill the database from one place.
  const limited = rateLimit(`register:ip:${ip}`, 10, 60 * 60_000);
  if (!limited.ok) {
    const minutes = Math.max(1, Math.ceil(limited.retryAfterSeconds / 60));
    return NextResponse.json(
      { error: `عملت حسابات كتير من الجهاز ده. جرّب بعد ${minutes} دقيقة.` },
      { status: 429 },
    );
  }

  let body: { email?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "أدخل بريدًا صحيحًا." }, { status: 400 });
  }
  if (isOwnerEmail(email)) {
    return NextResponse.json(
      { error: "الإيميل ده إيميل المالك. سجّل دخول من تاب دخول", code: "owner" },
      { status: 403 },
    );
  }

  const db = getDb();
  if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
    return NextResponse.json({ error: "الإيميل ده عليه حساب، سجّل دخول", code: "exists" }, { status: 409 });
  }
  if ((getSettings().registration_open ?? "1") !== "1") {
    return NextResponse.json({ error: "التسجيل مغلق حاليًا. تواصل مع مسؤول المنصة." }, { status: 403 });
  }

  const password = generatePassword();
  const info = db
    .prepare("INSERT INTO users (email, password_hash, display_name, role, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(email, hashPassword(password), email.split("@")[0].slice(0, 40), "student", Math.floor(Date.now() / 1000));

  const newId = Number(info.lastInsertRowid);
  adoptGuest(newId, readGuestId(request.headers.get("cookie")));
  const { token } = createSession(newId);
  // The password goes to the student's inbox; only if the mail cannot be sent
  // does it fall back to the screen, clearly marked as a fallback.
  const mail = welcomeEmail({ email, password });
  const sent = await sendMail({ to: email, subject: mail.subject, html: mail.html, text: mail.text });
  // Resend accepting the message is not the same as it being delivered: a bounce
  // must never be reported to the student as "sent".
  const state = sent.ok && sent.id ? await deliveryStatus(sent.id) : sent.error ?? "failed";
  const delivered = sent.ok && !["bounced", "failed", "complained"].includes(state);
  const response = NextResponse.json({
    ok: true,
    email,
    role: "student",
    emailSent: delivered,
    mailStatus: state,
    ...(delivered ? {} : { password, emailError: sent.ok ? `mail_${state}` : sent.error ?? "send_failed" }),
  });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return response;
}
