/**
 * Hand-written English for the interface. Nothing here is machine translated:
 * the site's own labels are written once, correctly, and the language switch
 * reads them before it ever asks a translation service. Long prose (a problem
 * statement) is the only thing that goes out for translation.
 */
export const UI_EN: Record<string, string> = {
  "الرئيسية": "Home",
  "المسائل": "Problems",
  "المسابقات": "Contests",
  "محاولاتي": "My attempts",
  "المتصدرين": "Leaderboards",
  "الامتحانات": "Exams",
  "خريطة أخطائي": "My mistakes map",
  "ابدأ التدريب": "Start training",
  "التفاصيل": "The details",
  "ترجم": "Translate",
  "عربي": "Arabic",
  "مساعدة": "Help",
  "المساعد": "Assistant",
  "لوحة التحكم": "Admin panel",
  "تسجيل خروج": "Sign out",
  "الإشعارات": "Notifications",
  "لغة البرمجة": "Language",
  "إرسال الحل": "Submit solution",
  "استرجاع الكود الأصلي": "Restore original code",
  "مدخل مخصص": "Custom input",
  "تشغيل بمدخل خاص": "Run with custom input",
  "حد الوقت": "Time limit",
  "الذاكرة": "Memory",
  "القيود": "Constraints",
  "المطلوب": "What is required",
  "مثال": "Example",
  "المدخل": "Input",
  "المخرجات": "Output",
  "المخرج": "Output",
  "الإدخال": "Sample input",
  "إخراج": "Sample output",
  "الإجابة": "Answer",
  "الحل": "Solution",
  "الشرح": "Explanation",
  "سقراط": "Socrates",
  "لا يعطيك الحل": "It never hands you the answer",
  "جارٍ التصحيح…": "Judging…",
  "جارٍ التصحيح": "Judging",
  "مقبول": "Accepted",
  "إجابة خطأ": "Wrong answer",
  "تجاوز الوقت": "Time limit exceeded",
  "خطأ وقت التشغيل": "Runtime error",
  "خطأ في الترجمة": "Compile error",
  "مخرج أكبر من المسموح": "Output limit exceeded",
  "خطأ داخلي": "Internal error",
  "تعذّر إرسال الحل.": "Could not submit the solution.",
  "تعذّر تشغيل الكود.": "Could not run the code.",
  "اكتب سطرين عن اللي حصل في محاولتك.": "Write a couple of lines about what happened in your attempt.",
  "اشرح خطأك": "Explain your mistake",
  "حالة حدّية": "Edge case",
  "تجاوز سعة الأعداد": "Integer overflow",
  "تعقيد الوقت": "Time complexity",
  "شكل المخرج": "Output format",
  "حدود وفهارس": "Bounds and indices",
  "غير مصنّف": "Unclassified",
  "الكل": "All",
  "سهل": "Easy",
  "متوسط": "Medium",
  "صعب": "Hard",
  "الصعوبة": "Difficulty",
  "الموضوع": "Topic",
  "بحث": "Search",
  "إزالة الفلاتر": "Clear filters",
  "اعرض كل المسائل": "Show every problem",
  "مسألة": "problem",
  "اختبار": "test",
  "اختبارات": "tests",
  "ميجابايت": "MB",
  "م.ث": "ms",
  "الملفات": "Files",
  "المستخدمون": "Users",
  "الإعدادات": "Settings",
  "الأدمن": "Admins",
  "الصناديق": "Boxes",
  "الزوار": "Visitors",
  "الحسابات": "Accounts",
  "إشعار تجربة": "Test notification",
  "ابعت إشعار تجربة": "Send a test notification",
  "مفيش إشعارات لسه.": "No notifications yet.",
  "علّم الكل كمقروء": "Mark all as read",
  "غير مقروء": "unread",
  "شغّل إشعارات النظام": "Turn on system notifications",
  "الإشعارات شغالة ✓": "Notifications are on ✓",
};

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function latinDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

/** Exact label, or a counter like "٥ اختبار" → "5 tests" and "٢٥٦ ميجابايت" → "256 MB". */
export function translateUiText(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  const exact = UI_EN[text];
  if (exact) return exact;
  const counter = text.match(/^([٠-٩0-9]+)\s*(اختبار|اختبارات|مسألة|مادة|مواد|ميجابايت|م\.ث)$/);
  if (counter) {
    const count = Number(latinDigits(counter[1]));
    const unit = counter[2];
    if (unit === "ميجابايت") return `${count} MB`;
    if (unit === "م.ث") return `${count} ms`;
    if (unit === "اختبار" || unit === "اختبارات") return `${count} ${count === 1 ? "test" : "tests"}`;
    return `${count} ${count === 1 ? "problem" : "problems"}`;
  }
  return null;
}
