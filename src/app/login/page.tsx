import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { pageMeta } from "@/lib/seo";
import AuthForm from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: "تسجيل الدخول — JudgeCraft",
  description: "ادخل على حسابك في JudgeCraft وتابع تقدّمك ومحاولاتك وخريطة أخطائك.",
  path: "/login",
});

export default async function LoginPage() {
  const user = await currentUser();
  if (user) redirect("/problems");
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 460, margin: "0 auto" }}>
      <h1 className="h2" style={{ margin: 0 }}>تسجيل الدخول</h1>
      <p className="small muted" style={{ margin: 0 }}>
        معندكش حساب؟ <Link href="/register" className="gold">أنشئ حساب جديد</Link>. وتقدر تحل مسائل وتجرّب المنصة من غير تسجيل دخول.
      </p>
      <AuthForm mode="login" />
    </div>
  );
}
