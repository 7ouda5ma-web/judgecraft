import type { Metadata } from "next";
import SignInForm from "./SignInForm";

export const metadata: Metadata = {
  title: "دخول المالك",
  robots: { index: false, follow: false },
};

export default function OwnerSignInPage() {
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 460, margin: "40px auto 0" }}>
      <div className="stack" style={{ gap: 4, textAlign: "center" }}>
        <h1 className="h2" style={{ margin: 0 }}>
          دخول المالك
        </h1>
        <p className="small muted" style={{ margin: 0 }}>
          هذه الصفحة ليست جزءًا من الموقع العام.
        </p>
      </div>
      <SignInForm />
    </div>
  );
}
