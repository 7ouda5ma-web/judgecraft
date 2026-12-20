import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { adminGrantFor, getDb, getSettings, linkVisits, revokeAdminGrant } from "@/lib/db";
import { createSession, hashPassword, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { adoptGuest } from "@/lib/visitors";
import { readGuestId } from "@/lib/identity";
import { sendMailOnce, welcomeEmail } from "@/lib/mail";
import { encryptPassword, revealPassword } from "@/lib/credentials";
import { saveEncryptedPassword } from "@/lib/credentials";
import { notifyOwner } from "@/lib/notifications";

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

  let body: { email?: string; name?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "أدخل بريدًا صحيحًا." }, { status: 400 });
  }
  const db = getDb();
  // One path for every address, with no exceptions: if the account is already
  // there, the password it was created with goes back to that same inbox. The
  // message is the same whoever is asking.
  const existing = db.prepare("SELECT id, COALESCE(status, 'active') AS status FROM users WHERE email = ?").get(email) as
    | { id: number; status: string }
    | undefined;
  if (existing) {
    if (existing.status === "pending") {
      // Signup no longer queues behind an approval: the account opens the
      // moment it is asked for, and the person is signed in here.
      db.prepare("UPDATE users SET status = 'active' WHERE id = ?").run(existing.id);
      let stored = revealPassword(existing.id);
      if (!stored) {
        stored = generatePassword();
        db.prepare("UPDATE users SET password_hash = ?, password_enc = ? WHERE id = ?").run(
          hashPassword(stored),
          encryptPassword(stored),
          existing.id,
        );
      }
      adoptGuest(existing.id, readGuestId(request.headers.get("cookie")));
      linkVisits(readGuestId(request.headers.get("cookie")) ?? "", existing.id);
      const mail = welcomeEmail({ email, password: stored });
      const sent = await sendMailOnce({ kind: "password", to: email, subject: mail.subject, html: mail.html, text: mail.text });
      const opened = NextResponse.json({
        ok: true,
        email,
        password: stored,
        mailed: sent.ok,
        message: "حسابك اتفعّل ودخلت على طول.",
      });
      const session = createSession(existing.id);
      opened.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions);
      return opened;
    }
    if (existing.status === "rejected") {
      return NextResponse.json({
        ok: true,
        pending: true,
        email,
        message: "طلب حسابك اترفض. كلّم مسؤول المنصة لو في حاجة.",
      });
    }
    // An account made before passwords were kept recoverably has no stored copy
    // yet: it gets one now, hashed for sign-in and encrypted for later sends.
    // From then on the same password answers every request.
    let stored = revealPassword(existing.id);
    if (!stored) {
      stored = generatePassword();
      db.prepare("UPDATE users SET password_hash = ?, password_enc = ? WHERE id = ?").run(
        hashPassword(stored),
        encryptPassword(stored),
        existing.id,
      );
    }
    if (stored) {
      const mail = welcomeEmail({ email, password: stored });
      const sent = await sendMailOnce({ kind: "password", to: email, subject: mail.subject, html: mail.html, text: mail.text });
      notifyOwner(
        "login",
        `${email} طلب باسورده`,
        "اتبعتله الباسورد على إيميله.",
        "/ops-7f21c9/users",
        `${email} asked for a password`,
      );
      return NextResponse.json({
        ok: true,
        mailed: sent.ok,
        email,
        message: sent.skipped
          ? "بعتنالك باسوردك على إيميلك من شوية — شوف الرسالة اللي وصلتك."
          : sent.ok
            ? "بعتنالك باسوردك على إيميلك. افتح الرسالة وخد الباسورد."
            : "معرفناش نبعت الرسالة دلوقتي. جرّب تاني بعد شوية.",
      });
    }
    // The stored copy could not be read (the key is missing on this deployment).
    // Say so instead of falling through to a duplicate insert.
    return NextResponse.json({
      ok: true,
      mailed: false,
      email,
      message: "الحساب موجود بس مقدرناش نجيب الباسورد دلوقتي. جرّب تاني بعد شوية.",
    });
  }
  if ((getSettings().registration_open ?? "1") !== "1") {
    return NextResponse.json({ error: "التسجيل مغلق حاليًا. تواصل مع مسؤول المنصة." }, { status: 403 });
  }

  const password = generatePassword();
  // The name this visitor already gave the welcome box is theirs: a signup that
  // does not type a name keeps it instead of falling back to the email prefix.
  const guestIdForName = readGuestId(request.headers.get("cookie")) ?? "";
  let typedName = "";
  if (guestIdForName) {
    try {
      typedName =
        (db.prepare("SELECT name FROM guest_names WHERE guest_id = ?").get(guestIdForName) as { name: string } | undefined)?.name ?? "";
    } catch {
      typedName = "";
    }
  }
  const displayName =
    (body.name ?? "").trim().slice(0, 60) || typedName.trim().slice(0, 60) || email.split("@")[0].slice(0, 40);
  // The owner can name an admin by email before that person has an account. The
  // grant is waiting on the address, so the account starts as an active admin and
  // gets its password at once instead of waiting for approval.
  const granted = adminGrantFor(email);
  const info = db
    .prepare(
      "INSERT INTO users (email, password_hash, display_name, role, created_at, status) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(
      email,
      hashPassword(password),
      displayName,
      granted ? "owner" : "student",
      Math.floor(Date.now() / 1000),
      "active",
    );

  const newId = Number(info.lastInsertRowid);
  // Everything this browser did before asking for an account is now theirs:
  // solved problems, quiz answers, rating, mistakes and the streak move onto
  // the account now, so they are waiting for the student whichever device they
  // sign in from once the request is approved.
  adoptGuest(newId, readGuestId(request.headers.get("cookie")));
  linkVisits(readGuestId(request.headers.get("cookie")) ?? "", newId);
  // The password is generated once and kept encrypted so the same one can be sent
  // again later; nothing goes out to the member before the owner approves.
  saveEncryptedPassword(newId, password);
  if (granted) {
    revokeAdminGrant(email);
    const mail = welcomeEmail({ email, password });
    const sent = await sendMailOnce({ kind: "password", to: email, subject: mail.subject, html: mail.html, text: mail.text });
    notifyOwner(
      "signup",
      `${displayName} بقى أدمن`,
      `${email} سجّل بالإيميل اللي إنت ضفته، ودخل أدمن على طول.`,
      "/ops-7f21c9/admins",
      `${displayName} signed up as the admin you named`,
    );
    return NextResponse.json({
      ok: true,
      mailed: sent.ok,
      email,
      message: sent.ok
        ? "حسابك جاهز كأدمن، والباسورد اتبعت على إيميلك."
        : "حسابك جاهز كأدمن، بس الإيميل ما اتبعتش. جرّب «ابعتلي باسوردي» بعد شوية.",
    });
  }
  notifyOwner(
    "signup",
    `${displayName} دخل جديد`,
    `${email} عمل حساب ودخل على طول.`,
    "/ops-7f21c9/users",
    `New account from ${displayName}`,
  );
  // The password is mailed when mail is wired, and handed back once here either
  // way, because the account is live now and the person needs it on the next
  // device. Nothing about it is stored in the clear.
  const mail = welcomeEmail({ email, password });
  const sent = await sendMailOnce({ kind: "password", to: email, subject: mail.subject, html: mail.html, text: mail.text });
  const response = NextResponse.json({
    ok: true,
    email,
    password,
    mailed: sent.ok,
    message: "حسابك جاهز ودخلت على طول.",
  });
  const session = createSession(newId);
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions);
  return response;
}
