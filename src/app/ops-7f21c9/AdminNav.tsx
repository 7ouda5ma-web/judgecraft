import Link from "next/link";

const TABS = [
  { href: "/ops-7f21c9", label: "نظرة عامة" },
  { href: "/ops-7f21c9/problems", label: "المسائل" },
  { href: "/ops-7f21c9/materials", label: "المواد" },
  { href: "/ops-7f21c9/boxes", label: "الصناديق" },
  { href: "/ops-7f21c9/users", label: "الحسابات" },
  { href: "/ops-7f21c9/admins", label: "المالكون" },
  { href: "/ops-7f21c9/security", label: "الأمان" },
  { href: "/ops-7f21c9/settings", label: "الإعدادات" },
];

export default function AdminNav({ active }: { active: string }) {
  return (
    <nav className="row" style={{ gap: 8, flexWrap: "wrap" }} aria-label="أقسام لوحة التحكم">
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={`btn btn-sm ${tab.href === active ? "btn-gold" : "btn-ghost"}`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
