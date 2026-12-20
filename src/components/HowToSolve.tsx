"use client";

import { useEffect, useState } from "react";

/**
 * A short guide for someone who has never used a judge: where the code goes,
 * how to try it on the sample, and how to submit. The pictures are real
 * screenshots of this site, not mockups.
 */
export default function HowToSolve() {
  const [english, setEnglish] = useState(false);

  useEffect(() => {
    try {
      setEnglish(window.localStorage.getItem("jc_lang") !== "ar");
    } catch {
      /* storage can be unavailable */
    }
  }, []);

  const steps = english
    ? [
        "Write your solution in the box on the left. Pick the language from the tabs above it; the starter code already reads the input the way the problem describes.",
        "The statement on the right has an example: the input and the output it should produce. Read both before you write anything.",
        "Press إرسال الحل (submit). The judge runs your code on every test, hidden ones included, and answers within a second: accepted, wrong answer, time limit, runtime error or a compile error.",
      ]
    : [
        "اكتب حلك في الصندوق اللي على الشمال. اختار اللغة من التابات اللي فوقه، والكود الجاهز بيقرأ المدخل بنفس الطريقة اللي المسألة بتقولها.",
        "في المسألة على اليمين فيه مثال: المدخل والمخرج اللي المفروض يطلع منه. اقرأ الاتنين قبل ما تكتب أي حاجة.",
        "دوس «إرسال الحل». المصحّح بيشغّل كودك على كل الاختبارات، وفيها المخفية، وبيرجع لك في أقل من ثانية: مقبول، إجابة خطأ، تجاوز وقت، خطأ تشغيل، أو خطأ ترجمة.",
      ];

  return (
    <details className="guide-box" data-no-translate>
      <summary>{english ? "How do I write a solution?" : "كيف تكتب حل؟"}</summary>
      <ol className="guide-steps">
        {steps.map((step, index) => (
          <li key={index}>
            <span>{step}</span>
            {index === 0 ? (
              <img src="/guide/editor.png" alt={english ? "The editor and the submit buttons" : "المحرر وأزرار التشغيل والإرسال"} loading="lazy" />
            ) : null}
            {index === 2 ? (
              <img src="/guide/verdict.png" alt={english ? "The verdict after submitting" : "النتيجة بعد الإرسال"} loading="lazy" />
            ) : null}
          </li>
        ))}
      </ol>
    </details>
  );
}
