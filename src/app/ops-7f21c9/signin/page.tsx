import type { Metadata } from "next";
import SignInForm from "./SignInForm";

export const metadata: Metadata = {
  title: "دخول",
  robots: { index: false, follow: false },
};

export default function OwnerSignInPage() {
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 460, margin: "40px auto 0" }}>
      <div className="stack" style={{ gap: 4, textAlign: "center" }}>
        <h1 className="h2" style={{ margin: 0 }}>
          دخول
        </h1>
        <p className="small muted" style={{ margin: 0 }}>
          سجّل دخولك، أو اعمل حساب بإيميلك في ثانية.
        </p>
      </div>
      <SignInForm googleEnabled={Boolean((process.env.GOOGLE_CLIENT_ID || "").trim())} />
    </div>
  );
}
