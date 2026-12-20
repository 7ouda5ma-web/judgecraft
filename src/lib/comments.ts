import { getDb } from "./db";

/**
 * Comments live in their own table, next to nothing else.
 *
 * A problem or a lesson can carry a conversation under it, and the ideas page
 * reuses the same rows with `kind = "idea"` and the site as its target. Every
 * query here is parameterised, and the body is stored as plain text that is
 * escaped when it is rendered.
 */

export type CommentKind = "problem" | "material" | "idea";

export const COMMENT_KINDS: CommentKind[] = ["problem", "material", "idea"];
export const COMMENT_MAX = 600;
export const COMMENT_MIN = 2;

export interface CommentRow {
  id: number;
  kind: string;
  target: string;
  owner: string;
  author_name: string;
  body: string;
  created_at: number;
  hidden: number;
}

let ready = false;

/** Creates the table once per process; it never touches an existing table. */
export function ensureCommentsTable(): void {
  if (ready) return;
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      target TEXT NOT NULL,
      owner TEXT NOT NULL,
      author_name TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      hidden INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_comments_target ON comments (kind, target, created_at);
    CREATE INDEX IF NOT EXISTS idx_comments_owner ON comments (owner, created_at);
  `);
  ready = true;
}

const COLUMNS = "id, kind, target, owner, author_name, body, created_at, hidden";

/** Newest first, as the reader expects under a problem. */
export function listComments(kind: string, target: string, limit = 60): CommentRow[] {
  ensureCommentsTable();
  return getDb()
    .prepare(
      // Anything the owner wrote stays out of the public thread, the same way
      // the owner's account stays out of the lists.
      `SELECT ${COLUMNS} FROM comments c
       WHERE kind = ? AND target = ? AND hidden = 0
         AND NOT EXISTS (SELECT 1 FROM users u WHERE u.role = 'owner' AND c.owner = 'u:' || u.id)
       ORDER BY created_at DESC, id DESC LIMIT ?`,
    )
    .all(kind, target, limit) as CommentRow[];
}

export function countComments(kind: string, target: string): number {
  ensureCommentsTable();
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS n FROM comments c
       WHERE kind = ? AND target = ? AND hidden = 0
         AND NOT EXISTS (SELECT 1 FROM users u WHERE u.role = 'owner' AND c.owner = 'u:' || u.id)`,
    )
    .get(kind, target) as { n: number };
  return row.n;
}

/** Everything one person wrote, wherever it was written. */
export function commentsByOwner(owner: string, limit = 100): CommentRow[] {
  if (!owner) return [];
  ensureCommentsTable();
  return getDb()
    .prepare(
      `SELECT ${COLUMNS} FROM comments
       WHERE owner = ? AND hidden = 0
       ORDER BY created_at DESC, id DESC LIMIT ?`,
    )
    .all(owner, limit) as CommentRow[];
}

/** The owner's moderation list. */
export function recentComments(limit = 120): CommentRow[] {
  ensureCommentsTable();
  return getDb()
    .prepare(`SELECT ${COLUMNS} FROM comments ORDER BY created_at DESC, id DESC LIMIT ?`)
    .all(limit) as CommentRow[];
}

export interface NewComment {
  kind: CommentKind;
  target: string;
  owner: string;
  authorName: string;
  body: string;
}

/** Returns the stored row, or a reason the reader can act on. */
export function addComment(input: NewComment): { ok: true; id: number } | { ok: false; error: string } {
  ensureCommentsTable();
  // Nothing a reader types is markup: tags are dropped here, and the page
  // escapes what is left, so a comment can never carry a script.
  const body = input.body
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/<[^>]*>/g, "")
    .trim();
  if (body.length < COMMENT_MIN) return { ok: false, error: "اكتب كلام أكتر شوية." };
  if (body.length > COMMENT_MAX) return { ok: false, error: `أقصى طول للكومنت ${COMMENT_MAX} حرف.` };
  if (!input.owner) return { ok: false, error: "لازم تكون مسجّل دخول عشان تكتب." };
  const name = (input.authorName || "طالب").trim().slice(0, 40) || "طالب";
  const info = getDb()
    .prepare(
      "INSERT INTO comments (kind, target, owner, author_name, body, created_at, hidden) VALUES (?, ?, ?, ?, ?, ?, 0)",
    )
    .run(input.kind, input.target.slice(0, 120), input.owner, name, body, Math.floor(Date.now() / 1000));
  return { ok: true, id: Number(info.lastInsertRowid) };
}

/** A comment disappears for everyone; the row stays so an admin can audit it. */
export function hideComment(id: number): void {
  ensureCommentsTable();
  getDb().prepare("UPDATE comments SET hidden = 1 WHERE id = ?").run(id);
}

export function commentKindLabel(kind: string): string {
  if (kind === "problem") return "مسألة";
  if (kind === "material") return "درس";
  return "فكرة";
}

/** Where a comment points, as a link the reader can follow. */
export function commentHref(kind: string, target: string): string {
  if (kind === "problem") return `/problems/${target}`;
  if (kind === "material") return `/materials/${target}`;
  return "/ideas";
}
