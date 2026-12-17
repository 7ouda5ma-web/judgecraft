import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { listNotifications, unreadCount } from "@/lib/notifications";

export const dynamic = "force-dynamic";

/**
 * The newest few notifications for the signed-in visitor, in the shape the
 * in-page voice reads out. Nothing private beyond what the feed page shows.
 */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ unread: 0, items: [] });
  const rows = listNotifications(user, 5).map((row) => ({
    id: row.id,
    title: row.title_en || row.title_ar,
    href: row.href,
    at: row.created_at,
  }));
  return NextResponse.json({ unread: unreadCount(user), items: rows });
}
