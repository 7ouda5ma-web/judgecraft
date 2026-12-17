import Link from "next/link";

const TABS = [
  { href: "/ops-7f21c9", label: "لوحة التحكم" },
  { href: "/ops-7f21c9/boxes", label: "الصناديق" },
  { href: "/ops-7f21c9/contests", label: "المسابقات" },
  { href: "/ops-7f21c9/users", label: "المستخدمون" },
  { href: "/ops-7f21c9/admins", label: "الأدمن" },
  { href: "/ops-7f21c9/uploads", label: "الملفات" },
  { href: "/ops-7f21c9/settings", label: "الإعدادات" },
];

export default function AdminNav({ active }: { active: string }) {
  return (
    <nav className="admin-nav" aria-label="أقسام لوحة التحكم">
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={`admin-tab${tab.href === active ? " is-active" : ""}`}
          aria-current={tab.href === active ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
      <form action="/api/auth/logout" method="post" className="admin-logout">
        <button type="submit" className="admin-tab admin-tab-quit">
          تسجيل خروج
        </button>
      </form>
    </nav>
  );
}
