"use server";

import { revalidatePath } from "next/cache";
import { sendMailOnce, welcomeEmail } from "@/lib/mail";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { audit, blockVisitor, deleteSubmission, deleteVisitor, getDb, grantAdmin, recordVisit, revokeAdminGrant, saveUpload } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { encryptPassword, revealPassword, setStatus } from "@/lib/credentials";
import { notifyOwner, notifyUser } from "@/lib/notifications";
import { pushReady } from "@/lib/push";
import { publishRelease } from "@/lib/releases";

/** A strong, readable password for an account the owner adds by hand. */
function generatePassword(length = 14): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

/** Only the configured primary owner may act on other owner accounts. */
async function requirePrimaryOwner() {
  const owner = await currentUser();
  const configured = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  return Boolean(owner && configured && owner.email.toLowerCase() === configured);
}

async function requireOwner() {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");
  return user;
}

/** Records who changed what. Every mutation below calls this before it returns. */
function log(actor: string, action: string, target: string, detail = "") {
  audit(actor, action, target, detail);
}

/** Publishes a release note to every account and pushes it to their phones. */
export async function publishReleaseNote(form: FormData) {
  const user = await requireOwner();
  const title = text(form, "title");
  const body = text(form, "body");
  const titleEn = text(form, "title_en");
  const href = text(form, "href") || "/notifications";
  if (!title) return;
  publishRelease({ title, titleEn, body, href });
  log(user.email, "release_publish", title);
  revalidatePath("/notifications");
  revalidatePath("/ops-7f21c9/releases");
}

function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function number(form: FormData, key: string, fallback: number): number {
  const value = Number(text(form, key));
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

/** Server actions answer on the page they land on, so a silent return is never
 * mistaken for a button that does nothing. */
function back(path: string, msg: string): never {
  redirect(`${path}?msg=${encodeURIComponent(msg)}`);
}

function refreshAll() {
  revalidatePath("/ops-7f21c9");
  revalidatePath("/problems");
  revalidatePath("/boxes");
  revalidatePath("/materials");
  revalidatePath("/exams");
  revalidatePath("/contests");
}

/* ------------------------------- problems ------------------------------- */

export async function saveProblem(form: FormData) {
  const owner = await requireOwner();
  const db = getDb();
  const id = Number(text(form, "id"));
  const slug = text(form, "slug").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  const titleAr = text(form, "title_ar");
  if (!slug || !titleAr) return;
  const fields = {
    slug,
    title_ar: titleAr,
    title_en: text(form, "title_en") || slug,
    difficulty: ["easy", "medium", "hard"].includes(text(form, "difficulty")) ? text(form, "difficulty") : "easy",
    statement_md: text(form, "statement_md"),
    constraints_ar: text(form, "constraints_ar"),
    time_limit_ms: number(form, "time_limit_ms", 2000),
    memory_limit_mb: number(form, "memory_limit_mb", 256),
    starter_py: text(form, "starter_py"),
    starter_cpp: text(form, "starter_cpp"),
    topics: JSON.stringify(
      text(form, "topics")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  };
  log(owner.email, id > 0 ? "problem.update" : "problem.create", slug, titleAr);
  if (id > 0) {
    db.prepare(
      `UPDATE problems SET slug = @slug, title_ar = @title_ar, title_en = @title_en, difficulty = @difficulty,
        statement_md = @statement_md, constraints_ar = @constraints_ar, time_limit_ms = @time_limit_ms,
        memory_limit_mb = @memory_limit_mb, starter_py = @starter_py, starter_cpp = @starter_cpp, topics = @topics
       WHERE id = @id`,
    ).run({ ...fields, id });
  } else {
    const position = (db.prepare("SELECT COALESCE(MAX(position), 0) + 1 AS n FROM problems").get() as { n: number }).n;
    db.prepare(
      `INSERT INTO problems (slug, title_ar, title_en, difficulty, topics, statement_md, statement_en,
        constraints_ar, constraints_en, editorial_ar, editorial_en, time_limit_ms, memory_limit_mb,
        starter_py, starter_cpp, reference_py, reference_cpp, position)
       VALUES (@slug, @title_ar, @title_en, @difficulty, @topics, @statement_md, '', @constraints_ar, '', '', '',
        @time_limit_ms, @memory_limit_mb, @starter_py, @starter_cpp, '', '', @position)`,
    ).run({ ...fields, position });
  }
  refreshAll();
  redirect("/ops-7f21c9/problems");
}

export async function deleteProblem(form: FormData) {
  const owner = await requireOwner();
  const id = Number(text(form, "id"));
  log(owner.email, "problem.delete", String(id));
  if (id > 0) getDb().prepare("DELETE FROM problems WHERE id = ?").run(id);
  refreshAll();
  redirect("/ops-7f21c9/problems");
}

/* --------------------------------- boxes -------------------------------- */

export async function saveBox(form: FormData) {
  const owner = await requireOwner();
  const db = getDb();
  const id = Number(text(form, "id"));
  const slug = text(form, "slug").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  const titleAr = text(form, "title_ar");
  if (!slug || !titleAr) return;
  const fields = {
    slug,
    title_ar: titleAr,
    subtitle_ar: text(form, "subtitle_ar"),
    description_ar: text(form, "description_ar"),
    color: text(form, "color") || "#4f7cff",
    icon: text(form, "icon") || "book",
  };
  log(owner.email, id > 0 ? "box.update" : "box.create", slug, titleAr);
  if (id > 0) {
    db.prepare(
      `UPDATE boxes SET slug = @slug, title_ar = @title_ar, subtitle_ar = @subtitle_ar,
        description_ar = @description_ar, color = @color, icon = @icon WHERE id = @id`,
    ).run({ ...fields, id });
  } else {
    const position = (db.prepare("SELECT COALESCE(MAX(position), 0) + 1 AS n FROM boxes").get() as { n: number }).n;
    db.prepare(
      `INSERT INTO boxes (slug, title_ar, subtitle_ar, description_ar, color, icon, position)
       VALUES (@slug, @title_ar, @subtitle_ar, @description_ar, @color, @icon, @position)`,
    ).run({ ...fields, position });
  }
  refreshAll();
  redirect("/ops-7f21c9/boxes");
}

/* ------------------------------- materials ------------------------------ */

export async function saveMaterial(form: FormData) {
  const owner = await requireOwner();
  const ownerEmailForUpload = owner.email;
  const db = getDb();
  const id = Number(text(form, "id"));
  const boxId = Number(text(form, "box_id"));
  const titleAr = text(form, "title_ar");
  if (!boxId || !titleAr) return;
  const file = form.get("file");
  let uploadId: number | null = Number(text(form, "upload_id")) || null;
  if (file instanceof File && file.size > 0 && file.size <= 20 * 1024 * 1024) {
    const upload = saveUpload({
      filename: file.name || "file",
      mimeType: file.type || "application/octet-stream",
      bytes: Buffer.from(await file.arrayBuffer()),
      uploadedBy: ownerEmailForUpload,
    });
    uploadId = upload.id;
  }
  const fields = {
    box_id: boxId,
    kind: text(form, "kind") || "lesson",
    title_ar: titleAr,
    body_md: text(form, "body_md"),
    problem_slug: text(form, "problem_slug") || null,
    upload_id: uploadId,
  };
  log(ownerEmailForUpload, id > 0 ? "material.update" : "material.create", String(id || boxId), titleAr);
  if (id > 0) {
    db.prepare(
      `UPDATE materials SET box_id = @box_id, kind = @kind, title_ar = @title_ar, body_md = @body_md,
        problem_slug = @problem_slug, upload_id = @upload_id WHERE id = @id`,
    ).run({ ...fields, id });
  } else {
    const position = (
      db.prepare("SELECT COALESCE(MAX(position), 0) + 1 AS n FROM materials WHERE box_id = ?").get(boxId) as {
        n: number;
      }
    ).n;
    db.prepare(
      `INSERT INTO materials (box_id, kind, title_ar, body_md, problem_slug, upload_id, position)
       VALUES (@box_id, @kind, @title_ar, @body_md, @problem_slug, @upload_id, @position)`,
    ).run({ ...fields, position });
  }
  refreshAll();
  redirect("/ops-7f21c9/materials");
}

export async function deleteMaterial(form: FormData) {
  const owner = await requireOwner();
  const id = Number(text(form, "id"));
  log(owner.email, "material.delete", String(id));
  if (id > 0) getDb().prepare("DELETE FROM materials WHERE id = ?").run(id);
  refreshAll();
  redirect("/ops-7f21c9/materials");
}

/* --------------------------------- users -------------------------------- */

export async function saveUserRole(form: FormData) {
  const owner = await requireOwner();
  const targetId = Number(text(form, "id"));
  const target = getDb().prepare("SELECT role FROM users WHERE id = ?").get(targetId) as { role: string } | undefined;
  if (target?.role === "owner" && !(await requirePrimaryOwner())) return;
  const id = Number(text(form, "id"));
  const role = text(form, "role") === "owner" ? "owner" : "student";
  log(owner.email, "user.role", String(id), role);
  if (id > 0 && id !== owner.id) getDb().prepare("UPDATE users SET role = ? WHERE id = ?").run(role, id);
  revalidatePath("/ops-7f21c9/users");
}

export async function deleteUser(form: FormData) {
  const owner = await requireOwner();
  const targetId = Number(text(form, "id"));
  const target = getDb().prepare("SELECT role, guest_id FROM users WHERE id = ?").get(targetId) as
    | { role: string; guest_id: string | null }
    | undefined;
  if (target?.role === "owner") {
    const owners = (getDb().prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'owner'").get() as { n: number }).n;
    if (owners <= 1 || !(await requirePrimaryOwner())) back("/ops-7f21c9/users", "owner_only");
  }
  const id = Number(text(form, "id"));
  log(owner.email, "user.delete", String(id));
  if (id > 0 && id !== owner.id) {
    getDb().prepare("DELETE FROM users WHERE id = ?").run(id);
    // A visitor row deleted by hand must not be written again by the next page
    // view from the same browser.
    if (target?.guest_id) {
      getDb().prepare("DELETE FROM visits WHERE visitor = ?").run(target.guest_id);
      blockVisitor(target.guest_id, owner.email);
    }
  }
  revalidatePath("/ops-7f21c9/users");
  revalidatePath("/ops-7f21c9/visitors");
  revalidatePath("/ops-7f21c9");
  back("/ops-7f21c9/users", "deleted");
}

/* -------------------------------- settings ------------------------------ */

export async function saveSettings(form: FormData) {
  const owner = await requireOwner();
  log(owner.email, "settings.update", "site", settingsSummary(form));
  const db = getDb();
  const pairs: [string, string][] = [
    ["site_name", text(form, "site_name")],
    ["tagline", text(form, "tagline")],
    ["accent", text(form, "accent")],
    ["announcement", text(form, "announcement")],
    ["announcement_url", text(form, "announcement_url")],
    ["registration_open", form.get("registration_open") ? "1" : "0"],
    ["socrates_limit", String(Math.min(500, Math.max(1, Number(text(form, "socrates_limit")) || 12)))],
  ];
  const statement = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  );
  for (const [key, value] of pairs) {
    // The accent is owned by the theme editor now; an empty field must not wipe it.
    if (key === "accent" && !/^#[0-9a-f]{6}$/i.test(value)) continue;
    statement.run(key, value);
  }
  revalidatePath("/", "layout");
  revalidatePath("/ops-7f21c9/settings");
}

/** Sends one real email to the owner's address so the mail setup can be proven. */
export async function sendTestMail() {
  const owner = await requireOwner();
  const to = (process.env.ADMIN_EMAIL || owner.email).trim();
  const result = await sendMailOnce({
    kind: "mail_test",
    to,
    subject: "تجربة إرسال من JudgeCraft",
    html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif"><h2 style="color:#b8860b">الإرسال شغال ✅</h2><p>دي رسالة تجريبية من منصة JudgeCraft إلى ${to}.</p><p style="color:#666;font-size:12px">لو وصلتك، فإعدادات البريد مضبوطة.</p></div>`,
    text: `الإرسال شغال. رسالة تجريبية من JudgeCraft إلى ${to}.`,
  });
  log(owner.email, "settings.mail_test", to, result.ok ? "sent" : result.error ?? "failed");
  revalidatePath("/ops-7f21c9/settings");
}

/* -------------------------------- contests ------------------------------ */

export async function saveContestProblems(form: FormData) {
  const owner = await requireOwner();
  log(owner.email, "contest.problems", text(form, "contest_slug"), text(form, "order").slice(0, 200));
  const db = getDb();
  const slug = text(form, "contest_slug");
  const contest = db.prepare("SELECT id FROM contests WHERE slug = ?").get(slug) as { id: number } | undefined;
  if (!contest) return;
  const order = text(form, "order").split(",").map((item) => item.trim()).filter(Boolean);
  const points = text(form, "points").split(",").map((item) => Number(item.trim()) || 100);
  const update = db.prepare(
    "UPDATE contest_problems SET position = ?, points = ? WHERE contest_id = ? AND problem_slug = ?",
  );
  const run = db.transaction(() => {
    order.forEach((problemSlug, index) => update.run(index, Math.max(1, points[index] ?? 100), contest.id, problemSlug));
  });
  run();
  revalidatePath("/contests");
  revalidatePath("/ops-7f21c9/settings");
}

function settingsSummary(form: FormData): string {
  return ["site_name", "accent", "registration_open"]
    .map((key) => `${key}=${text(form, key) || (form.get(key) ? "on" : "off")}`)
    .join("; ");
}

export async function createContest(form: FormData) {
  const owner = await requireOwner();
  log(owner.email, "contest.create", text(form, "slug"), text(form, "title_ar"));
  const db = getDb();
  const slug = text(form, "slug").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  const titleAr = text(form, "title_ar");
  const startsAt = Date.parse(text(form, "starts_at"));
  const endsAt = Date.parse(text(form, "ends_at"));
  if (!slug || !titleAr || Number.isNaN(startsAt) || Number.isNaN(endsAt) || endsAt <= startsAt) return;
  const now = Math.floor(Date.now() / 1000);
  db.prepare(
    `INSERT INTO contests (slug, title_ar, description_ar, starts_at, ends_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(slug, titleAr, text(form, "description_ar"), Math.floor(startsAt / 1000), Math.floor(endsAt / 1000), now);
  const contestId = (
    db.prepare("SELECT id FROM contests WHERE slug = ?").get(slug) as { id: number }
  ).id;
  const slugs = text(form, "problems")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const insert = db.prepare("INSERT OR REPLACE INTO contest_problems (contest_id, problem_slug, position) VALUES (?, ?, ?)");
  slugs.forEach((problemSlug, index) => insert.run(contestId, problemSlug, index));
  revalidatePath("/contests");
  redirect("/contests");
}

export async function deleteContest(form: FormData) {
  const owner = await requireOwner();
  const slug = text(form, "slug");
  log(owner.email, "contest.delete", slug, "");
  getDb().prepare("DELETE FROM contests WHERE slug = ?").run(slug);
  revalidatePath("/contests");
  revalidatePath("/ops-7f21c9/contests");
}

export async function deleteUpload(form: FormData) {
  const owner = await requireOwner();
  const id = Number(text(form, "id"));
  log(owner.email, "upload.delete", String(id), "");
  getDb().prepare("DELETE FROM uploads WHERE id = ?").run(id);
  revalidatePath("/ops-7f21c9/uploads");
}

/** The theme form saves the accent alone, so a preview can be committed on its own. */
const HEX = /^#[0-9a-f]{6}$/i;

/** Saves the palette the theme editor is previewing: accent plus the rest of the tokens. */
export async function saveAccent(form: FormData) {
  const owner = await requireOwner();
  const accent = text(form, "accent");
  if (!HEX.test(accent)) return;
  const entries: [string, string][] = [["accent", accent]];
  const mode = text(form, "theme_mode") === "light" ? "light" : "dark";
  entries.push(["theme_mode", mode]);
  for (const key of ["theme_bg", "theme_surface", "theme_text", "theme_primary"]) {
    const value = text(form, key);
    if (HEX.test(value)) entries.push([key, value]);
  }
  const statement = getDb().prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );
  for (const [key, value] of entries) statement.run(key, value);
  log(owner.email, "settings.theme", `${accent} / ${mode}`, "");
  revalidatePath("/", "layout");
  revalidatePath("/ops-7f21c9/settings");
}

/** Uploads land on the files tab itself, not only through the material editor. */
export async function uploadFile(form: FormData) {
  const owner = await requireOwner();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0 || file.size > 20 * 1024 * 1024) return;
  log(owner.email, "upload.create", file.name, String(file.size));
  saveUpload({
    filename: file.name || "file",
    mimeType: file.type || "application/octet-stream",
    bytes: Buffer.from(await file.arrayBuffer()),
    uploadedBy: owner.email,
  });
  revalidatePath("/ops-7f21c9/uploads");
}

/** Adds a user from the panel, with a temporary password the owner types once. */
export async function addUser(form: FormData) {
  const owner = await requireOwner();
  const email = text(form, "email").trim().toLowerCase();
  const name = text(form, "display_name").trim().slice(0, 60);
  const role = text(form, "role") === "owner" ? "owner" : "student";
  const active = form.get("active") ? 1 : 0;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) back("/ops-7f21c9/users", "bad_email");
  const db = getDb();
  if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) back("/ops-7f21c9/users", "exists");
  // The password is made here and mailed, so the owner types a name and an
  // address and nothing else.
  const password = generatePassword();
  const info = db
    .prepare(
      "INSERT INTO users (email, password_hash, display_name, role, created_at, active, status) VALUES (?, ?, ?, ?, ?, ?, 'active')",
    )
    .run(email, hashPassword(password), name || email.split("@")[0], role, Math.floor(Date.now() / 1000), active);
  const newId = Number(info.lastInsertRowid);
  try {
    db.prepare("UPDATE users SET password_enc = ? WHERE id = ?").run(encryptPassword(password), newId);
  } catch {
    /* the account works; the panel can resend a password later */
  }
  const mail = welcomeEmail({ email, password });
  const sent = await sendMailOnce({ kind: "password", to: email, subject: mail.subject, html: mail.html, text: mail.text });
  log(owner.email, "user.create", email, role);
  revalidatePath("/ops-7f21c9/users");
  revalidatePath("/ops-7f21c9");
  back("/ops-7f21c9/users", sent.ok ? "added" : "added_nomail");
}

/** Sets a new password for a user without touching anything else. */
export async function setUserPassword(form: FormData) {
  const owner = await requireOwner();
  const targetId = Number(text(form, "id"));
  const target = getDb().prepare("SELECT role FROM users WHERE id = ?").get(targetId) as { role: string } | undefined;
  if (target?.role === "owner" && !(await requirePrimaryOwner())) return;
  const id = Number(text(form, "id"));
  const password = text(form, "password");
  if (!id || password.length < 8) return;
  getDb().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(password), id);
  log(owner.email, "user.password", String(id), "");
  revalidatePath("/ops-7f21c9/users");
}

/** Enables or disables an account; a disabled account cannot sign in. */
export async function setUserActive(form: FormData) {
  const owner = await requireOwner();
  const id = Number(text(form, "id"));
  const active = text(form, "active") === "1" ? 1 : 0;
  const target = getDb().prepare("SELECT email FROM users WHERE id = ?").get(id) as { email: string } | undefined;
  if (!target) return;
  if (target.email.toLowerCase() === owner.email.toLowerCase()) return;
  getDb().prepare("UPDATE users SET active = ? WHERE id = ?").run(active, id);
  log(owner.email, active ? "user.enable" : "user.disable", target.email, "");
  revalidatePath("/ops-7f21c9/users");
}

/** Edits an existing contest: title, description and the window. */
export async function updateContest(form: FormData) {
  const owner = await requireOwner();
  const slug = text(form, "slug");
  const db = getDb();
  const contest = db.prepare("SELECT id FROM contests WHERE slug = ?").get(slug) as { id: number } | undefined;
  if (!contest) return;
  const titleAr = text(form, "title_ar");
  const startsAt = Date.parse(text(form, "starts_at"));
  const endsAt = Date.parse(text(form, "ends_at"));
  if (!titleAr || Number.isNaN(startsAt) || Number.isNaN(endsAt) || endsAt <= startsAt) return;
  db.prepare("UPDATE contests SET title_ar = ?, description_ar = ?, starts_at = ?, ends_at = ? WHERE id = ?").run(
    titleAr,
    text(form, "description_ar"),
    Math.floor(startsAt / 1000),
    Math.floor(endsAt / 1000),
    contest.id,
  );
  log(owner.email, "contest.update", slug, titleAr);
  revalidatePath("/contests");
  revalidatePath("/ops-7f21c9/contests");
}

/**
 * Makes someone an admin by email. An account that already exists is promoted on
 * the spot; an address with no account yet gets a grant that applies the moment
 * that person signs up. No password, no waiting.
 */
export async function promoteAdmin(form: FormData) {
  const owner = await requireOwner();
  if (!(await requirePrimaryOwner())) back("/ops-7f21c9/admins", "owner_only");
  const email = text(form, "email").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) back("/ops-7f21c9/admins", "bad_email");
  const db = getDb();
  const row = db.prepare("SELECT id, role FROM users WHERE email = ?").get(email) as
    | { id: number; role: string }
    | undefined;
  if (row) {
    if (row.role !== "owner") db.prepare("UPDATE users SET role = 'owner' WHERE id = ?").run(row.id);
    log(owner.email, "admin.promote", email, "");
    revalidatePath("/ops-7f21c9/admins");
    revalidatePath("/ops-7f21c9/users");
    revalidatePath("/ops-7f21c9");
    back("/ops-7f21c9/admins", "promoted");
  }
  grantAdmin(email, owner.email);
  log(owner.email, "admin.grant", email, "");
  revalidatePath("/ops-7f21c9/admins");
  back("/ops-7f21c9/admins", "granted");
}

/** Takes back an admin grant that has not been used yet. */
export async function removeAdminGrant(form: FormData) {
  const owner = await requireOwner();
  const email = text(form, "email").trim().toLowerCase();
  if (!email) back("/ops-7f21c9/admins", "missing");
  revokeAdminGrant(email);
  log(owner.email, "admin.grant.remove", email, "");
  revalidatePath("/ops-7f21c9/admins");
  back("/ops-7f21c9/admins", "grant_removed");
}

/** Saves the dragged order of the boxes. */
export async function reorderBoxes(form: FormData) {
  const owner = await requireOwner();
  const ids = text(form, "order").split(",").map((value) => Number(value)).filter((value) => Number.isFinite(value) && value > 0);
  const db = getDb();
  const update = db.prepare("UPDATE boxes SET position = ? WHERE id = ?");
  db.transaction(() => ids.forEach((id, index) => update.run(index, id)))();
  log(owner.email, "boxes.reorder", ids.join(","), "");
  revalidatePath("/boxes");
  revalidatePath("/ops-7f21c9/boxes");
}

/** Saves the dragged order of one box's materials. */
export async function reorderMaterials(form: FormData) {
  const owner = await requireOwner();
  const ids = text(form, "order").split(",").map((value) => Number(value)).filter((value) => Number.isFinite(value) && value > 0);
  const db = getDb();
  const update = db.prepare("UPDATE materials SET position = ? WHERE id = ?");
  db.transaction(() => ids.forEach((id, index) => update.run(index, id)))();
  log(owner.email, "materials.reorder", ids.join(","), "");
  revalidatePath("/boxes");
  revalidatePath("/ops-7f21c9/materials");
}


/* --------------------------- account approvals --------------------------- */

/**
 * Approving a request turns the account on and mails the member the password it
 * was created with (never a fresh one, so a second approval cannot lock them
 * out of a password they already saved).
 */
export async function approveUser(form: FormData) {
  const owner = await requireOwner();
  const id = Number(text(form, "id"));
  if (!id) return;
  const db = getDb();
  const row = db.prepare("SELECT email, display_name FROM users WHERE id = ?").get(id) as
    | { email: string; display_name: string }
    | undefined;
  if (!row) return;
  setStatus(id, "active");
  db.prepare("UPDATE users SET active = 1 WHERE id = ?").run(id);
  const password = revealPassword(id);
  if (password) {
    const mail = welcomeEmail({ email: row.email, password });
    await sendMailOnce({ kind: "password", to: row.email, subject: mail.subject, html: mail.html, text: mail.text });
  }
  notifyUser(id, "approve", "تمت الموافقة على حسابك", "الباسورد اتبعت على إيميلك، تقدر تدخل دلوقتي.", "/ops-7f21c9/signin");
  log(owner.email, "user.approve", row.email);
  refreshAll();
  revalidatePath("/ops-7f21c9/users");
}

/** A rejected request is told so, and gets no password. */
export async function rejectUser(form: FormData) {
  const owner = await requireOwner();
  const id = Number(text(form, "id"));
  if (!id) return;
  const db = getDb();
  const row = db.prepare("SELECT email FROM users WHERE id = ?").get(id) as { email: string } | undefined;
  if (!row) return;
  setStatus(id, "rejected");
  db.prepare("UPDATE users SET active = 0 WHERE id = ?").run(id);
  await sendMailOnce({
    kind: "reject",
    to: row.email,
    subject: "طلب حسابك على JudgeCraft",
    text: "طلب إنشاء حسابك على JudgeCraft اترفض. لو في حاجة، كلّم مسؤول المنصة.",
    html: "<p style=\"font-family:system-ui,sans-serif\">طلب إنشاء حسابك على JudgeCraft اترفض. لو في حاجة، كلّم مسؤول المنصة.</p>",
  });
  notifyUser(id, "reject", "طلب حسابك اترفض", "كلّم مسؤول المنصة لو في حاجة.");
  log(owner.email, "user.reject", row.email);
  refreshAll();
  revalidatePath("/ops-7f21c9/users");
}

/** Sends the member the same password again, never a new one. */
export async function resendPassword(form: FormData) {
  const owner = await requireOwner();
  const id = Number(text(form, "id"));
  if (!id) return;
  const row = getDb().prepare("SELECT email FROM users WHERE id = ?").get(id) as { email: string } | undefined;
  if (!row) return;
  const password = revealPassword(id);
  if (password) {
    const mail = welcomeEmail({ email: row.email, password });
    await sendMailOnce({ kind: "password", to: row.email, subject: "باسوردك على JudgeCraft", html: mail.html, text: mail.text });
  }
  log(owner.email, "user.resend_password", row.email);
  revalidatePath("/ops-7f21c9/users");
}


/* ------------------------------- push test ------------------------------- */

/** One press proves the phone can receive a system notification. */
export async function sendTestPush() {
  const owner = await requireOwner();
  if (!pushReady()) return;
  notifyOwner(
    "system",
    "إشعار تجربة من JudgeCraft",
    "لو وصلتك الرسالة دي، إشعارات النظام شغالة.",
    "/notifications",
    "Test notification from JudgeCraft",
  );
  log(owner.email, "push.test", owner.email);
  revalidatePath("/notifications");
}

/* --------------------------- students and visitors --------------------------- */

/** Removes a person's visit history. Their account, if they have one, stays. */
export async function removeVisitor(form: FormData) {
  const owner = await requireOwner();
  const visitor = text(form, "visitor");
  if (!visitor) back("/ops-7f21c9/visitors", "missing");
  deleteVisitor(visitor, owner.email);
  log(owner.email, "visitor.delete", visitor);
  revalidatePath("/ops-7f21c9/visitors");
  revalidatePath("/ops-7f21c9/users");
  revalidatePath("/ops-7f21c9");
  back("/ops-7f21c9/visitors", "deleted");
}

/**
 * Removes one attempt from the panel's attempts list. The attempt's flags and
 * classified mistakes go with it, and a guest or student left with nothing
 * accepted loses their rating row, so a deleted attempt cannot linger on the
 * leaderboard. Owner-only, and every deletion is written to the audit log.
 */
export async function deleteAttempt(form: FormData) {
  const owner = await requireOwner();
  const id = text(form, "id");
  if (!id) back("/ops-7f21c9", "missing");
  const gone = deleteSubmission(id);
  if (!gone) back("/ops-7f21c9", "missing");
  log(owner.email, "attempt.delete", id, gone.owner);
  revalidatePath("/ops-7f21c9");
  revalidatePath("/leaderboard");
  revalidatePath("/submissions");
  back("/ops-7f21c9", "deleted");
}

/** Adds someone by hand: with an email it makes a student account and mails the password. */
export async function addPerson(form: FormData) {
  const owner = await requireOwner();
  const name = text(form, "name").trim().slice(0, 60);
  const email = text(form, "email").trim().toLowerCase();
  const db = getDb();
  if (!name && !email) return;

  if (!email) {
    // No address, so this stays a visitor record the owner can keep an eye on.
    recordVisit({ visitor: `manual-${Date.now().toString(36)}`, path: "—", ip: "", ua: name || "manual", userId: null });
    log(owner.email, "visitor.add", name);
    revalidatePath("/ops-7f21c9/visitors");
    return;
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return;
  if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) return;

  const password = generatePassword();
  const info = db
    .prepare("INSERT INTO users (email, password_hash, display_name, role, created_at, active) VALUES (?, ?, ?, ?, ?, ?)")
    .run(email, hashPassword(password), name || email.split("@")[0], "student", Math.floor(Date.now() / 1000), 1);
  const newId = Number(info.lastInsertRowid);
  try {
    db.prepare("UPDATE users SET password_enc = ? WHERE id = ?").run(encryptPassword(password), newId);
  } catch {
    /* the account still works; the panel can resend a password later */
  }
  const mail = welcomeEmail({ email, password });
  await sendMailOnce({ kind: "password", to: email, subject: mail.subject, html: mail.html, text: mail.text });
  log(owner.email, "visitor.add", email);
  revalidatePath("/ops-7f21c9/visitors");
}

/** Sends one message to a person from the panel, through the same Resend setup. */
export async function emailPerson(form: FormData) {
  const owner = await requireOwner();
  const to = text(form, "to").trim().toLowerCase();
  const subject = text(form, "subject").trim().slice(0, 160);
  const body = text(form, "body").trim().slice(0, 4000);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to) || !subject || !body) return;
  const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const html = `<div dir="rtl" style="font-family:system-ui,Segoe UI,Tahoma,sans-serif;line-height:1.9">${escape(body).replace(/\n/g, "<br />")}</div>`;
  await sendMailOnce({ kind: "admin", to, subject, html, text: body });
  log(owner.email, "visitor.email", to, subject);
  revalidatePath("/ops-7f21c9/visitors");
}
