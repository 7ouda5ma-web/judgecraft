import { listProblems, type ProblemSummary } from "./db";
import { canonicalTopic } from "./topics-ar";

/**
 * Which problems belong to which lesson.
 *
 * The bank was written before the curriculum, so a problem has topics and a
 * lesson has a title. Each problem is placed by its topic: the topic names the
 * track it belongs to, and inside that track the lesson whose title names the
 * same topic takes it. A problem whose topic matches no lesson is spread over
 * the track's lessons so nothing is left out and no lesson carries everything.
 *
 * The result is computed once per track and cached: the mapping never depends
 * on who is reading, only on the content.
 */

/**
 * The topics each track teaches, most specific first: a graph problem belongs to
 * the graphs track even though it is also "implementation".
 */
const TRACK_ORDER: { slug: string; topics: string[] }[] = [
  {
    slug: "track-prefix-binary",
    topics: [
    "prefix-sums",
    "difference-array",
    "binary-search",
    "binary-search-on-answer",
    "number-theory",
    "sieve",
    "modular-arithmetic",
    "hashing",
    "hash-table",
      "intervals",
      "two-pointers",
    ],
  },
  {
    slug: "track-paths-exams",
    topics: [
    "graphs",
    "bfs",
    "dfs",
    "dp",
    "dynamic-programming",
    "greedy",
    "trees",
    "dsu",
    "dijkstra",
    "shortest-path",
    "topological-sort",
    "segment-tree",
    "fenwick-tree",
    "sparse-table",
    "range-queries",
    "stack",
    "monotonic-stack",
    "queue",
    "deque",
    "monotonic-queue",
    "heap",
    "priority-queue",
    "trie",
    "kmp",
    "string-matching",
    "geometry",
    "recursion",
    "backtracking",
    "bit-manipulation",
    "bitmask",
    "bitwise",
    "combinatorics",
    "counting",
    "grids",
    "simulation",
    "sliding-window",
    "knapsack",
    "set",
    "divide-and-conquer",
    "sweep-line",
    "inclusion-exclusion",
    "order-statistics",
    "patience-sorting",
    "binary-lifting",
    "assignment",
      "digit-manipulation",
    ],
  },
  { slug: "track-loops-arrays", topics: ["arrays", "matrices", "strings", "sorting"] },
  { slug: "track-basics-cpp", topics: ["basics", "conditionals", "loops", "implementation"] },
];

/** The track that takes anything the topic lists above do not claim. */
const CATCH_ALL = "track-basics-cpp";

/** A word in a lesson title that names a topic. */
const TITLE_TOPICS: { re: RegExp; topic: string }[] = [
  { re: /array|مصفوف/i, topic: "arrays" },
  { re: /loop|حلق/i, topic: "loops" },
  { re: /string|نص/i, topic: "strings" },
  { re: /sort|ترتيب/i, topic: "sorting" },
  { re: /prefix|بادئ/i, topic: "prefix-sums" },
  { re: /binary search|بحث ثنائي/i, topic: "binary-search" },
  { re: /graph|رسم بياني|رسوم/i, topic: "graphs" },
  { re: /bfs|breadth/i, topic: "bfs" },
  { re: /dfs|depth/i, topic: "dfs" },
  { re: /dynamic|dp\b|ديناميك/i, topic: "dp" },
  { re: /greedy|جشع/i, topic: "greedy" },
  { re: /tree|شجر/i, topic: "trees" },
  { re: /stack|مكدس/i, topic: "stack" },
  { re: /queue|طابور/i, topic: "queue" },
  { re: /hash|تجزئ/i, topic: "hashing" },
  { re: /two pointer|مؤشر/i, topic: "two-pointers" },
  { re: /function|دال/i, topic: "implementation" },
  { re: /condition|شرط|if/i, topic: "conditionals" },
  { re: /math|رياض/i, topic: "math" },
  { re: /number|أعداد/i, topic: "number-theory" },
  { re: /pointer|مؤشر/i, topic: "implementation" },
  { re: /class|object|كائ/i, topic: "implementation" },
  { re: /security|أمن|cyber/i, topic: "implementation" },
  { re: /bit|بت/i, topic: "bit-manipulation" },
  { re: /segment|مقاطع/i, topic: "segment-tree" },
  { re: /fenwick|فينويك/i, topic: "fenwick-tree" },
  { re: /dijkstra|ديكسترا/i, topic: "dijkstra" },
  { re: /dsu|union|اتحاد/i, topic: "dsu" },
  { re: /greedy|جشع/i, topic: "greedy" },
  { re: /interval|فتر/i, topic: "intervals" },
  { re: /grid|شبك/i, topic: "grids" },
  { re: /sliding|منزل/i, topic: "sliding-window" },
  { re: /trie|تري/i, topic: "trie" },
  { re: /geometry|هندس/i, topic: "geometry" },
  { re: /recursion|تكرار/i, topic: "recursion" },
  { re: /backtrack|تتبّع/i, topic: "backtracking" },
  { re: /knapsack|حقيب/i, topic: "knapsack" },
  { re: /heap|كومة/i, topic: "heap" },
];

/** A lesson's own topic, read from its title. */
export function lessonTopic(title: string): string | null {
  for (const entry of TITLE_TOPICS) if (entry.re.test(title)) return entry.topic;
  return null;
}

/**
 * Which track a problem belongs to: the first track (most specific first) whose
 * topics it carries. A problem whose topics no track claims goes to the catch-all
 * track, so no problem is left without a lesson.
 */
export function trackForProblem(problem: ProblemSummary): string {
  const topics = problem.topics.map((topic) => canonicalTopic(topic));
  for (const track of TRACK_ORDER) {
    if (topics.some((topic) => track.topics.includes(topic))) return track.slug;
  }
  return CATCH_ALL;
}

const cache = new Map<string, Map<number, ProblemSummary[]>>();

/**
 * Problems per material id for one track. Deterministic: the same content gives
 * the same answer, and every problem lands on exactly one lesson.
 */
export function problemsByMaterial(
  boxSlug: string,
  materials: { id: number; title_ar: string; kind: string }[],
): Map<number, ProblemSummary[]> {
  const cached = cache.get(boxSlug);
  if (cached) return cached;

  const lessons = materials.filter((material) => material.kind !== "quiz");
  const assignment = new Map<number, ProblemSummary[]>();
  for (const lesson of lessons) assignment.set(lesson.id, []);
  if (lessons.length === 0) {
    cache.set(boxSlug, assignment);
    return assignment;
  }

  const problems = listProblems().filter((problem) => trackForProblem(problem) === boxSlug);
  const byTopic = new Map<string, ProblemSummary[]>();
  for (const problem of problems) {
    const topic = lessonTopic(problem.topics.map((item) => canonicalTopic(item)).join(" ")) ?? "other";
    const list = byTopic.get(topic) ?? [];
    list.push(problem);
    byTopic.set(topic, list);
  }

  // Each lesson takes the problems whose topic its title names; what is left is
  // spread over the track's lessons in order, so no problem is dropped.
  const taken = new Set<number>();
  for (const lesson of lessons) {
    const topic = lessonTopic(lesson.title_ar);
    if (!topic) continue;
    const list = byTopic.get(topic);
    if (!list) continue;
    for (const problem of list) {
      if (taken.has(problem.id)) continue;
      taken.add(problem.id);
      assignment.get(lesson.id)!.push(problem);
    }
  }
  const leftovers = problems.filter((problem) => !taken.has(problem.id));
  leftovers.forEach((problem, index) => {
    const lesson = lessons[index % lessons.length];
    assignment.get(lesson.id)!.push(problem);
  });

  cache.set(boxSlug, assignment);
  return assignment;
}
