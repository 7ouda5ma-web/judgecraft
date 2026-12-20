import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";

const TABS = [
  { href: "/ops-7f21c9", label: "لوحة التحكم" },
  { href: "/ops-7f21c9/boxes", label: "الصناديق" },
  { href: "/ops-7f21c9/contests", label: "المسابقات" },
  { href: "/ops-7f21c9/users", label: "المستخدمون" },
  { href: "/ops-7f21c9/visitors", label: "الطلاب والزائرين" },
  { href: "/ops-7f21c9/comments", label: "الكومنتات" },
  { href: "/ops-7f21c9/admins", label: "الأدمن" },
  { href: "/ops-7f21c9/uploads", label: "الملفات" },
  { href: "/ops-7f21c9/releases", label: "الجديد في المنصة" },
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
      <span className="admin-logout">
        <LogoutButton />
      </span>
    </nav>
  );
}
