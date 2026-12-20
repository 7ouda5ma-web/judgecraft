import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "شرح المنصة",
  description: "إيه اللي تعمله في JudgeCraft من أول ما تدخل لحد ما تسلّم أول حل.",
  alternates: { canonical: "/guide" },
};

const STEPS = [
  {
    title: "١. ابدأ بمسألة سهلة",
    body: "من صفحة المسائل، اختار «سهل» وجرّب أول مسألة. كل مسألة فيها الشرح والقيود والأمثلة وكود بداية جاهز.",
    href: "/problems?difficulty=easy",
    cta: "المسائل السهلة",
  },
  {
    title: "٢. اكتب حلك وأرسله",
    body: "المحرر جوّه صفحة المسألة. اضغط «إرسال الحل» فيشتغل كودك على كل اختبارات المسألة، وترجع لك النتيجة: مقبول، إجابة غلط، تجاوز وقت، خطأ تشغيل، أو خطأ ترجمة — وكلها مشروحة بالعربي.",
    href: "/problems",
    cta: "افتح مسألة",
  },
  {
    title: "٣. لو وقفت، اسأل سقراط",
    body: "سقراط مدرّب بيقرأ آخر إرسال ليك ويسألك سؤالًا يوصّلك للخطأ بنفسك، من غير ما يديك الحل. ولو محتاج شرح فكرة عامة، افتح «المساعد» تحت في الجناب.",
    href: "/problems",
    cta: "جرّب سقراط",
  },
  {
    title: "٤. اتعلم بالترتيب",
    body: "المواد المنهجية خمس مسارات مرتبة من الأساسيات للرسوم البيانية، وكل درس معاه امتحان قصير بتصحيح فوري.",
    href: "/boxes",
    cta: "المواد",
  },
  {
    title: "٥. شوف غلطاتك المتكررة",
    body: "«خريطة أخطائي» بتجمع أخطاءك حسب الموضوع ونوع الخطأ، فتعرف إيه اللي محتاج ترجع له.",
    href: "/weakness",
    cta: "خريطة أخطائي",
  },
];

export default function GuidePage() {
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <h1 className="h2">شرح المنصة</h1>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        JudgeCraft منصة تدريب عربية للبرمجة التنافسية: مسائل بمصحّح آلي بخمس لغات، ومدرب ذكي اسمه سقراط
        بيوصّلك للخطأ من غير ما يديك الحل.
      </p>

      <div className="stack" style={{ gap: 12 }}>
        {STEPS.map((step) => (
          <section key={step.title} className="card stack" style={{ gap: 8 }}>
            <h2 className="h3" style={{ margin: 0 }}>
              {step.title}
            </h2>
            <p className="small muted" style={{ margin: 0 }}>
              {step.body}
            </p>
            <div className="row">
              <Link href={step.href} className="btn btn-sm btn-gold">
                {step.cta}
              </Link>
            </div>
          </section>
        ))}
      </div>

      <section className="card stack" style={{ gap: 8 }}>
        <h2 className="h3" style={{ margin: 0 }}>
          محتاج حساب؟
        </h2>
        <p className="small muted" style={{ margin: 0 }}>
          تقدر تحل وتتدرّب من غير حساب، وتقدمك بيتحفظ على المتصفح. الحساب بيخلّي تقدمك وكومنتاتك معاك على أي
          جهاز، والحساب الجديد بيستنى موافقة فريق المنصة.
        </p>
        <div className="row" style={{ gap: 8 }}>
          <Link href="/ops-7f21c9/signin" className="btn btn-sm">
            تسجيل الدخول
          </Link>
          <Link href="/ideas" className="btn btn-sm btn-ghost">
            اقترح فكرة
          </Link>
        </div>
      </section>
    </div>
  );
}
