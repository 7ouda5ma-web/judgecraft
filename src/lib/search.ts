/**
 * Problem search. The bank stores English topic slugs (math, arrays, dp…), while
 * a student searches in Arabic («ماث»، «مصفوفات»، «برمجة ديناميكية») or in
 * English, often with the definite article or a spelling variant. Everything is
 * normalised to one form and every topic carries its Arabic names, so a search
 * for a topic that exists can never come back empty.
 */

const ARABIC_DIACRITICS = /[\u064B-\u0652\u0670\u0640]/g;

/** One form for matching: no diacritics, unified alef/ya/ta, no definite article. */
export function normalizeSearch(input: string): string {
  let text = (input || "").toLowerCase().trim();
  text = text.replace(ARABIC_DIACRITICS, "");
  text = text
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
  text = text.replace(/[^\p{L}\p{N}\s+#]/gu, " ");
  // «المصفوفات» → «مصفوفات»: the article never decides a match.
  text = text.replace(/(^|\s)ال(?=[\p{L}]{2,})/gu, "$1");
  return text.replace(/\s+/g, " ").trim();
}

/** Every name a topic answers to: its slug plus Arabic and English synonyms. */
export const TOPIC_ALIASES: Record<string, string[]> = {
  math: ["رياضيات", "ماث", "رياضه", "حساب", "mathematics", "arithmetic"],
  arrays: ["مصفوفات", "مصفوفه", "اراي", "اررايز", "array"],
  strings: ["نصوص", "سلاسل", "سترينج", "string", "text"],
  "dynamic-programming": ["برمجه ديناميكيه", "دايناميك", "دي بي", "dp", "dynamic programming"],
  graphs: ["رسوم بيانيه", "جراف", "مخططات", "graph"],
  greedy: ["جشع", "طمع", "greedy"],
  sorting: ["ترتيب", "سورت", "فرز", "sort"],
  searching: ["بحث", "سيرش", "search"],
  implementation: ["تنفيذ", "امبلمنتيشن", "implementation"],
  "number-theory": ["نظريه الاعداد", "نظريه اعداد", "نمبر ثيوري", "number theory", "primes", "اولي"],
  geometry: ["هندسه", "جيومتري", "geometry"],
  combinatorics: ["توافيق", "تباديل", "كومبيناتوريكس", "combinatorics", "permutations", "combinations"],
  "bit-manipulation": ["بت", "بتماسك", "bit manipulation", "bitmask", "بتس"],
  stack: ["مكدس", "ستاك", "stack"],
  queue: ["طابور", "كيوه", "queue"],
  "priority-queue": ["طابور اولويه", "بريوريتي", "priority queue", "heap", "كومه"],
  trees: ["اشجار", "شجره", "تري", "tree"],
  "binary-search": ["بحث ثنائي", "بينري سيرش", "binary search", "binarysearch"],
  "binary-lifting": ["بينري ليفتينج", "binary lifting", "lca"],
  "prefix-sums": ["مجاميع بادئه", "بريفكس", "prefix sum", "prefix"],
  "difference-array": ["مصفوفه فروق", "فرق", "difference array"],
  "two-pointers": ["مؤشرين", "موشرين", "تو بوينترز", "two pointers"],
  "sliding-window": ["نافذه منزلقه", "سلايدنج", "sliding window"],
  dfs: ["عمق", "دي اف اس", "dfs", "depth first"],
  bfs: ["اتساع", "بي اف اس", "bfs", "breadth first"],
  dsu: ["اتحاد", "ديسو", "disjoint set", "union find", "dsu"],
  grids: ["شبكات", "شبكه", "جريد", "grid"],
  matrices: ["مصفوفات", "ماتريكس", "matrix"],
  "hash-table": ["هاش", "جدول تجزئه", "hash", "hashmap", "map"],
  set: ["مجموعه", "مجموعات", "set"],
  basics: ["اساسيات", "مبادئ", "basics", "beginner"],
  loops: ["حلقات", "لووب", "loops"],
  conditionals: ["شروط", "كوندشنز", "conditionals", "if"],
  functions: ["دوال", "فانكشن", "functions"],
  recursion: ["تكرار", "ريكيرجن", "recursion", "recursive"],
  "segment-tree": ["شجره مقاطع", "سيجمنت", "segment tree"],
  "fenwick-tree": ["فينوك", "fenwick", "bit tree"],
  "sparse-table": ["سبارص", "sparse table"],
  "range-queries": ["استعلامات نطاق", "رينج", "range query"],
  "shortest-path": ["اقصر مسار", "شورتست", "shortest path", "dijkstra", "ديكسترا"],
  dijkstra: ["ديكسترا", "dijkstra"],
  "topological-sort": ["ترتيب طوبولوجي", "توبولوجيكال", "topological"],
  intervals: ["فواصل", "انترفالز", "intervals"],
  simulation: ["محاكاه", "سيميوليشن", "simulation"],
  sieve: ["غربال", "سيف", "sieve"],
  "digit-manipulation": ["ارقام", "خانات", "digits"],
  counting: ["عد", "كونتنج", "counting"],
  "modular-arithmetic": ["باقي", "مود", "modular", "mod"],
  "divide-and-conquer": ["فرق تسد", "divide and conquer"],
  backtracking: ["تراجع", "باكتراكينج", "backtracking"],
  "sweep-line": ["خط المسح", "sweep line"],
  "string-matching": ["مطابقه نصوص", "سترينج ماتشينج", "string matching", "kmp"],
  kmp: ["كيه ام بي", "kmp"],
  trie: ["تري", "شجره بادئات", "trie"],
  "order-statistics": ["احصائيات ترتيب", "order statistics"],
  "meet-in-the-middle": ["ميت ان ذا ميدل", "meet in the middle"],
  knapsack: ["حقيبه", "كنابساك", "knapsack"],
  "patience-sorting": ["باتينس", "patience sorting"],
  "monotonic-queue": ["طابور رتيب", "monotonic queue"],
  deque: ["ديك", "deque"],
  "bitwise": ["بت وايز", "bitwise"],
  "binary-search-on-answer": ["بحث ثنائي علي الاجابه", "binary search on answer"],
  "union-find": ["اتحاد وبحث", "union find"],
  "matrix-exponentiation": ["اس مصفوفات", "matrix power"],
  "game-theory": ["نظريه الالعاب", "game theory"],
  "probability": ["احتمالات", "probability"],
  "suffix-array": ["سوفيكس", "suffix"],
  "heavy-light": ["هيفي لايت", "heavy light"],
};

/** Topic slugs that answer to the query, matched partially in either language. */
export function matchingTopics(query: string, topics: string[]): string[] {
  const q = normalizeSearch(query);
  if (!q) return [];
  const hits: string[] = [];
  for (const topic of topics) {
    const names = [topic, ...(TOPIC_ALIASES[topic] ?? [])];
    if (names.some((name) => normalizeSearch(name).includes(q) || q.includes(normalizeSearch(name)))) hits.push(topic);
  }
  return hits;
}

/** True when the problem's own text matches the query. */
export function textMatches(query: string, fields: string[]): boolean {
  const q = normalizeSearch(query);
  if (!q) return false;
  const words = q.split(" ").filter(Boolean);
  return fields.some((field) => {
    const haystack = normalizeSearch(field);
    return words.every((word) => haystack.includes(word));
  });
}
