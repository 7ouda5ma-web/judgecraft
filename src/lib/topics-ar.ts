/**
 * The Arabic name of every topic the problem bank uses. The database keeps the
 * English slug as the key, so filtering and links never change; only what the
 * reader sees is Arabic. English mode turns these back into English through the
 * hand-written dictionary in ui-en.ts.
 */
export const TOPIC_AR: Record<string, string> = {
  arrays: "مصفوفات",
  basics: "أساسيات",
  assignment: "إسناد",
  backtracking: "تتبّع رجعي",
  bfs: "بحث بالعرض",
  "binary-lifting": "رفع ثنائي",
  "binary-search": "بحث ثنائي",
  "binary-search-on-answer": "بحث ثنائي على الإجابة",
  "bit-manipulation": "معالجة البتات",
  bitmask: "قناع بتات",
  bitwise: "عمليات بتية",
  combinatorics: "توافيق",
  conditionals: "شروط",
  counting: "عدّ",
  deque: "طابور مزدوج",
  dfs: "بحث بالعمق",
  "difference-array": "مصفوفة الفروق",
  "digit-manipulation": "تعامل مع الأرقام",
  dijkstra: "ديكسترا",
  "divide-and-conquer": "فرّق تسُد",
  dp: "برمجة ديناميكية",
  dsu: "اتحاد وبحث",
  "dynamic-programming": "برمجة ديناميكية",
  "fenwick-tree": "شجرة فينويك",
  geometry: "هندسة",
  graphs: "رسوم بيانية",
  greedy: "جشع",
  grids: "شبكات",
  "hash-table": "جدول تجزئة",
  hashing: "تجزئة",
  heap: "كومة",
  implementation: "تنفيذ",
  "inclusion-exclusion": "تضمين واستبعاد",
  intervals: "فترات",
  kmp: "خوارزمية KMP",
  knapsack: "حقيبة",
  loops: "حلقات",
  math: "رياضيات",
  matrices: "مصفوفات ثنائية",
  "modular-arithmetic": "حساب الباقي",
  "monotonic-queue": "طابور رتيب",
  "monotonic-stack": "مكدس رتيب",
  "number-theory": "نظرية الأعداد",
  "order-statistics": "إحصاءات الرتبة",
  "patience-sorting": "ترتيب بالصبر",
  "prefix-sums": "مجاميع بادئة",
  "priority-queue": "طابور أولوية",
  queue: "طابور",
  "range-queries": "استعلامات نطاق",
  recursion: "تكرار",
  "segment-tree": "شجرة المقاطع",
  set: "مجموعة",
  "shortest-path": "أقصر مسار",
  sieve: "غربال",
  simulation: "محاكاة",
  "sliding-window": "نافذة منزلقة",
  sorting: "ترتيب",
  "sparse-table": "جدول متفرق",
  stack: "مكدس",
  "string-matching": "مطابقة النصوص",
  strings: "نصوص",
  "sweep-line": "خط المسح",
  "topological-sort": "ترتيب طوبولوجي",
  trees: "أشجار",
  trie: "تري",
  "two-pointers": "مؤشران",
};

/**
 * Slugs that mean the same topic. The bank was written in two passes, so the
 * same subject arrives as `dp` and as `dynamic-programming`; one topic with one
 * number is what a reader expects in the filter.
 */
export const TOPIC_CANONICAL: Record<string, string> = {
  dp: "dynamic-programming",
};

export function canonicalTopic(slug: string): string {
  return TOPIC_CANONICAL[slug] ?? slug;
}

/** Every slug that should answer when this topic is chosen. */
export function topicSlugs(slug: string): string[] {
  const canonical = canonicalTopic(slug);
  return [canonical, ...Object.keys(TOPIC_CANONICAL).filter((key) => TOPIC_CANONICAL[key] === canonical)];
}

/** The topic as it should read on the page; an unknown slug is shown as it is. */
export function topicAr(slug: string): string {
  if (!slug || slug === "general") return "بدون موضوع";
  return TOPIC_AR[canonicalTopic(slug)] ?? slug;
}
