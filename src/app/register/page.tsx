import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { pageMeta } from "@/lib/seo";
import AuthForm from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: "إنشاء حساب — JudgeCraft",
  description: "أنشئ حسابك على JudgeCraft لمتابعة تقدّمك وتصنيف أخطائك والظهور في المتصدرين.",
  path: "/register",
});

export default async function RegisterPage() {
  const user = await currentUser();
  if (user) redirect("/problems");
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 460, margin: "0 auto" }}>
      <h1 className="h2" style={{ margin: 0 }}>إنشاء حساب</h1>
      <p className="small muted" style={{ margin: 0 }}>
        عندك حساب بالفعل؟ <Link href="/login" className="gold">ادخل من هنا</Link>.
      </p>
      <AuthForm mode="register" />
    </div>
  );
}
