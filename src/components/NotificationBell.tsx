import Link from "next/link";

/** The header bell: one icon, the unread count, and a link to the feed. */
export default function NotificationBell({ unread }: { unread: number }) {
  return (
    <Link
      href="/notifications"
      className="icon-btn bell-btn"
      aria-label={unread > 0 ? `الإشعارات، ${unread} غير مقروء` : "الإشعارات"}
      title="الإشعارات"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <path d="M6 9a6 6 0 1 1 12 0c0 4 1.4 5.4 2 6H4c.6-.6 2-2 2-6" />
        <path d="M10 20a2 2 0 0 0 4 0" />
      </svg>
      {unread > 0 ? <span className="bell-count">{unread > 99 ? "99+" : unread}</span> : null}
    </Link>
  );
}
