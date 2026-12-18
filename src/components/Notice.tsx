/**
 * The answer a panel action gave, shown on the page it landed on. A button that
 * quietly returns is indistinguishable from a button that is broken, so every
 * action comes back with a code and every panel page renders it.
 */
const MESSAGES: Record<string, { text: string; bad?: boolean }> = {
  deleted: { text: "اتمسح خلاص. الصفحة دي بتقرأ من الداتابيز مباشرة، فاللي شايفه دلوقتي هو الوضع الحالي." },
  added: { text: "اتضاف الحساب، والباسورد اتبعت على إيميله." },
  added_nomail: { text: "اتضاف الحساب، بس إيميل الباسورد ما اتبعتش. جرّب «ابعتله باسورده» من الكارت بتاعه.", bad: true },
  exists: { text: "الإيميل ده متسجل بالفعل. عدّل الحساب الموجود بدل ما تضيفه تاني.", bad: true },
  bad_email: { text: "الإيميل مش مكتوب صح. اكتبه بالشكل name@example.com.", bad: true },
  promoted: { text: "بقى أدمن فورًا، ودخل حسابه زي ما هو." },
  granted: { text: "الإيميل مش متسجل، فاتحفظ كطلب إدارة. أول ما صاحبه يعمل حساب هيدخل أدمن على طول." },
  grant_removed: { text: "الطلب اتشال. الإيميل ده مش هيدخل أدمن لما يسجل." },
  owner_only: { text: "الحساب ده صلاحيته أعلى من صلاحيتك، فمتغيّرش فيه.", bad: true },
  missing: { text: "مفيش حاجة محددة تتنفذ. جرّب تاني.", bad: true },
};

export default function Notice({ code }: { code?: string }) {
  if (!code) return null;
  const entry = MESSAGES[code];
  if (!entry) return null;
  return (
    <p
      className="card small"
      role="status"
      style={{
        margin: 0,
        borderColor: entry.bad ? "#a3443f" : "#3f7d58",
        color: entry.bad ? "#f2b8b3" : "#bfe6cd",
      }}
    >
      {entry.text}
    </p>
  );
}
