/**
 * JudgeCraft problem bank.
 * Hand-written statements, starters and reference solutions. Expected outputs are
 * frozen into tests.generated.json by scripts/freeze-tests.mts and committed, so the
 * judge never derives a verdict from a solution computed at request time.
 */

export interface SeedProblem {
  slug: string;
  titleAr: string;
  titleEn: string;
  difficulty: "easy" | "medium" | "hard";
  topics: string[];
  statementMd: string;
  constraintsAr: string;
  timeLimitMs?: number;
  memoryLimitMb?: number;
  visibleTests?: number;
  starterPy: string;
  starterCpp: string;
  referencePy: string;
  referenceCpp: string;
  tests: string[];
}

/** Deterministic generator so the seeded inputs are identical on every boot. */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function ints(values: number[]): string {
  return values.join(" ");
}

const PY_HEAD = `import sys


def main() -> None:
    data = sys.stdin.read().split()
    if not data:
        return
`;

const CPP_HEAD = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
`;

/* ----------------------------- generated inputs ----------------------------- */

const randA = lcg(20261216);
const sumBig = Array.from({ length: 600 }, () => Math.floor(randA() * 2_000_001) - 1_000_000);
const sumBigInput = `600\n${ints(sumBig)}\n`;

const randB = lcg(777001);
const rangeArr = Array.from({ length: 300 }, () => Math.floor(randB() * 1001) - 500);
const rangeQueries: string[] = [];
for (let i = 0; i < 120; i += 1) {
  const l = 1 + Math.floor(randB() * 300);
  const r = l + Math.floor(randB() * (301 - l));
  rangeQueries.push(`${l} ${r}`);
}
const rangeBigInput = `300 120\n${ints(rangeArr)}\n${rangeQueries.join("\n")}\n`;

const randC = lcg(424242);
const sortedArr = Array.from({ length: 400 }, (_, i) => i * 3 - 200).sort((a, b) => a - b);
const targets = Array.from({ length: 40 }, () => {
  const pick = randC();
  if (pick < 0.5) return sortedArr[Math.floor(randC() * sortedArr.length)];
  return Math.floor(randC() * 1400) - 400;
});
const searchBigInput = `400\n${ints(sortedArr)}\n40\n${targets.join("\n")}\n`;

const randD = lcg(99991);
const dupArr = Array.from({ length: 999 }, (_, i) => Math.floor(i / 2) + 1);
for (let i = dupArr.length - 1; i > 0; i -= 1) {
  const j = Math.floor(randD() * (i + 1));
  [dupArr[i], dupArr[j]] = [dupArr[j], dupArr[i]];
}
dupArr.push(500000);
const singleBigInput = `1000\n${ints(dupArr)}\n`;

const randE = lcg(31337);
const kadaneArr = Array.from({ length: 800 }, () => Math.floor(randE() * 201) - 100);
const kadaneBigInput = `800\n${ints(kadaneArr)}\n`;

/* -------------------------------- problems -------------------------------- */

export const PROBLEMS: SeedProblem[] = [
  {
    slug: "sum-array",
    titleAr: "مجموع المصفوفة",
    titleEn: "Sum of an array",
    difficulty: "easy",
    topics: ["arrays", "basics"],
    timeLimitMs: 1000,
    statementMd: `اكتب برنامجًا يقرأ عددًا صحيحًا \`n\` ثم \`n\` عددًا صحيحًا، ويطبع مجموعها.

المجموع قد يكون كبيرًا، لذا استخدم نوعًا يتسع له (في C++ استخدم \`long long\`).`,
    constraintsAr: "1 ≤ n ≤ 2×10^5، وكل عنصر بين -10^9 و10^9",
    starterPy: `${PY_HEAD}    n = int(data[0])
    a = list(map(int, data[1:1 + n]))
    # اكتب الحل هنا
    print(0)


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    // اكتب الحل هنا
    cout << 0 << "\\n";
    return 0;
}
`,
    referencePy: `${PY_HEAD}    n = int(data[0])
    a = list(map(int, data[1:1 + n]))
    print(sum(a))


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    long long total = 0;
    for (int i = 0; i < n; i += 1) {
        long long x;
        cin >> x;
        total += x;
    }
    cout << total << "\\n";
    return 0;
}
`,
    tests: [
      `5\n1 2 3 4 5\n`,
      `1\n7\n`,
      `4\n-3 10 -7 0\n`,
      sumBigInput,
    ],
  },
  {
    slug: "max-element",
    titleAr: "أكبر عنصر",
    titleEn: "Maximum element",
    difficulty: "easy",
    topics: ["arrays", "basics"],
    timeLimitMs: 1000,
    statementMd: `اقرأ \`n\` ثم \`n\` عددًا صحيحًا، واطبع أكبر قيمة بينها.

كل العناصر قد تكون سالبة، فابدأ بأول عنصر لا بالصفر.`,
    constraintsAr: "1 ≤ n ≤ 2×10^5، وكل عنصر بين -10^9 و10^9",
    starterPy: `${PY_HEAD}    n = int(data[0])
    a = list(map(int, data[1:1 + n]))
    # اكتب الحل هنا
    print(0)


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    // اكتب الحل هنا
    cout << 0 << "\\n";
    return 0;
}
`,
    referencePy: `${PY_HEAD}    n = int(data[0])
    a = list(map(int, data[1:1 + n]))
    best = a[0]
    for x in a:
        if x > best:
            best = x
    print(best)


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    long long best;
    cin >> best;
    for (int i = 1; i < n; i += 1) {
        long long x;
        cin >> x;
        if (x > best) best = x;
    }
    cout << best << "\\n";
    return 0;
}
`,
    tests: [`5\n3 9 2 9 1\n`, `3\n-5 -2 -9\n`, `1\n-1000000000\n`, `6\n0 0 0 0 0 1\n`],
  },
  {
    slug: "range-sum",
    titleAr: "مجموع الفترة",
    titleEn: "Range sum queries",
    difficulty: "medium",
    topics: ["prefix-sums", "arrays"],
    timeLimitMs: 2000,
    statementMd: `لديك مصفوفة من \`n\` عدد، ثم \`q\` استعلامًا. كل استعلام يعطيك موضعين \`l\` و\`r\` (بترقيم يبدأ من 1) ويطلب مجموع العناصر من الموضع \`l\` إلى \`r\` شاملًا الطرفين.

عدد الاستعلامات كبير، لذا لا تجمع العناصر في كل استعلام من جديد. هيّئ مجموعًا تراكميًا مرة واحدة ثم أجب كل استعلام في زمن ثابت.`,
    constraintsAr: "1 ≤ n, q ≤ 2×10^5، و1 ≤ l ≤ r ≤ n، وكل عنصر بين -10^9 و10^9",
    starterPy: `${PY_HEAD}    n = int(data[0])
    q = int(data[1])
    a = list(map(int, data[2:2 + n]))
    idx = 2 + n
    out = []
    for _ in range(q):
        l = int(data[idx]); r = int(data[idx + 1]); idx += 2
        # اكتب الحل هنا
        out.append("0")
    sys.stdout.write("\\n".join(out) + "\\n")


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    int n, q;
    if (!(cin >> n >> q)) return 0;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    while (q--) {
        int l, r;
        cin >> l >> r;
        // اكتب الحل هنا
        cout << 0 << "\\n";
    }
    return 0;
}
`,
    referencePy: `${PY_HEAD}    n = int(data[0])
    q = int(data[1])
    a = list(map(int, data[2:2 + n]))
    pref = [0] * (n + 1)
    for i in range(n):
        pref[i + 1] = pref[i] + a[i]
    idx = 2 + n
    out = []
    for _ in range(q):
        l = int(data[idx]); r = int(data[idx + 1]); idx += 2
        out.append(str(pref[r] - pref[l - 1]))
    sys.stdout.write("\\n".join(out) + "\\n")


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    int n, q;
    if (!(cin >> n >> q)) return 0;
    vector<long long> pref(n + 1, 0);
    for (int i = 1; i <= n; i += 1) {
        long long x;
        cin >> x;
        pref[i] = pref[i - 1] + x;
    }
    while (q--) {
        int l, r;
        cin >> l >> r;
        cout << pref[r] - pref[l - 1] << "\\n";
    }
    return 0;
}
`,
    tests: [
      `5 3\n1 2 3 4 5\n1 5\n2 3\n4 4\n`,
      `1 1\n-7\n1 1\n`,
      `3 2\n-1 -2 -3\n1 2\n2 3\n`,
      rangeBigInput,
    ],
  },
  {
    slug: "binary-search",
    titleAr: "البحث الثنائي",
    titleEn: "Binary search",
    difficulty: "medium",
    topics: ["binary-search", "arrays"],
    timeLimitMs: 2000,
    statementMd: `لديك مصفوفة مرتبة تصاعديًا من \`n\` عنصر (قد تتكرر القيم)، ثم \`q\` استعلامًا، كل استعلام يعطيك قيمة \`x\`.

لكل استعلام اطبع **أول** موضع (بترقيم يبدأ من 0) تظهر فيه القيمة \`x\`، أو \`-1\` إن لم تكن موجودة.

الحل المباشر يمر على المصفوفة كاملة في كل استعلام، وهذا بطيء. استفد من أن المصفوفة مرتبة.`,
    constraintsAr: "1 ≤ n, q ≤ 2×10^5، والقيم بين -10^9 و10^9",
    starterPy: `${PY_HEAD}    n = int(data[0])
    a = list(map(int, data[1:1 + n]))
    q = int(data[1 + n])
    idx = 2 + n
    out = []
    for _ in range(q):
        x = int(data[idx]); idx += 1
        # اكتب الحل هنا
        out.append("-1")
    sys.stdout.write("\\n".join(out) + "\\n")


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    int q;
    cin >> q;
    while (q--) {
        long long x;
        cin >> x;
        // اكتب الحل هنا
        cout << -1 << "\\n";
    }
    return 0;
}
`,
    referencePy: `${PY_HEAD}    n = int(data[0])
    a = list(map(int, data[1:1 + n]))
    q = int(data[1 + n])
    idx = 2 + n
    out = []
    for _ in range(q):
        x = int(data[idx]); idx += 1
        lo, hi, ans = 0, n - 1, -1
        while lo <= hi:
            mid = (lo + hi) // 2
            if a[mid] == x:
                ans = mid
                hi = mid - 1
            elif a[mid] < x:
                lo = mid + 1
            else:
                hi = mid - 1
        out.append(str(ans))
    sys.stdout.write("\\n".join(out) + "\\n")


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    int q;
    cin >> q;
    while (q--) {
        long long x;
        cin >> x;
        int lo = 0, hi = n - 1, ans = -1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (a[mid] == x) {
                ans = mid;
                hi = mid - 1;
            } else if (a[mid] < x) {
                lo = mid + 1;
            } else {
                hi = mid - 1;
            }
        }
        cout << ans << "\\n";
    }
    return 0;
}
`,
    tests: [
      `6\n1 3 3 3 7 9\n4\n3\n1\n9\n4\n`,
      `1\n5\n2\n5\n6\n`,
      `5\n-9 -9 -2 0 0\n3\n-9\n0\n-2\n`,
      searchBigInput,
    ],
  },
  {
    slug: "reverse-word",
    titleAr: "عكس الكلمة",
    titleEn: "Reverse a word",
    difficulty: "easy",
    topics: ["strings", "basics"],
    timeLimitMs: 1000,
    statementMd: `اقرأ سطرًا واحدًا يحتوي كلمة من حروف إنجليزية صغيرة، واطبعها معكوسة.

مثال: \`code\` تصبح \`edoc\`.`,
    constraintsAr: "1 ≤ طول الكلمة ≤ 10^5",
    starterPy: `import sys


def main() -> None:
    s = sys.stdin.readline().strip()
    # اكتب الحل هنا
    print(s)


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    string s;
    if (!(cin >> s)) return 0;
    // اكتب الحل هنا
    cout << s << "\\n";
    return 0;
}
`,
    referencePy: `import sys


def main() -> None:
    s = sys.stdin.readline().strip()
    print(s[::-1])


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    string s;
    if (!(cin >> s)) return 0;
    reverse(s.begin(), s.end());
    cout << s << "\\n";
    return 0;
}
`,
    tests: [`code\n`, `a\n`, `icpc\n`, `ab\n`],
  },
  {
    slug: "fast-power",
    titleAr: "القوة السريعة",
    titleEn: "Modular exponentiation",
    difficulty: "medium",
    topics: ["math", "modular-arithmetic"],
    timeLimitMs: 1000,
    statementMd: `اقرأ عددين صحيحين \`a\` و\`b\`، واطبع \`a^b\` باقي القسمة على \`1 000 000 007\`.

الأس قد يكون كبيرًا جدًا، فلا يمكن ضرب \`a\` في نفسها \`b\` مرة. استخدم الرفع بالتربيع، وطبّق باقي القسمة في كل خطوة حتى لا تتجاوز حدود النوع.`,
    constraintsAr: "0 ≤ a ≤ 10^9، و0 ≤ b ≤ 10^18",
    starterPy: `${PY_HEAD}    a = int(data[0])
    b = int(data[1])
    MOD = 1_000_000_007
    # اكتب الحل هنا
    print(0)


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    long long a, b;
    if (!(cin >> a >> b)) return 0;
    const long long MOD = 1000000007LL;
    // اكتب الحل هنا
    cout << 0 << "\\n";
    return 0;
}
`,
    referencePy: `${PY_HEAD}    a = int(data[0])
    b = int(data[1])
    MOD = 1_000_000_007
    print(pow(a, b, MOD))


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    long long a, b;
    if (!(cin >> a >> b)) return 0;
    const long long MOD = 1000000007LL;
    long long result = 1 % MOD;
    long long base = a % MOD;
    while (b > 0) {
        if (b & 1LL) result = result * base % MOD;
        base = base * base % MOD;
        b >>= 1;
    }
    cout << result << "\\n";
    return 0;
}
`,
    tests: [`2 10\n`, `5 0\n`, `0 0\n`, `1000000000 1000000000000000000\n`],
  },
  {
    slug: "count-primes",
    titleAr: "عدّ الأعداد الأولية",
    titleEn: "Count primes up to n",
    difficulty: "medium",
    topics: ["math", "sieve"],
    timeLimitMs: 2000,
    statementMd: `اقرأ عددًا صحيحًا \`n\`، واطبع عدد الأعداد الأولية الأصغر من أو التي تساوي \`n\`.

اختبار كل عدد على حدة سيكون بطيئًا. استخدم غربال إراتوستينس: علّم مضاعفات كل عدد أولي مرة واحدة.`,
    constraintsAr: "0 ≤ n ≤ 5×10^6",
    starterPy: `${PY_HEAD}    n = int(data[0])
    # اكتب الحل هنا
    print(0)


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    // اكتب الحل هنا
    cout << 0 << "\\n";
    return 0;
}
`,
    referencePy: `${PY_HEAD}    n = int(data[0])
    if n < 2:
        print(0)
        return
    sieve = bytearray([1]) * (n + 1)
    sieve[0] = sieve[1] = 0
    p = 2
    while p * p <= n:
        if sieve[p]:
            sieve[p * p:n + 1:p] = bytearray(len(range(p * p, n + 1, p)))
        p += 1
    print(sum(sieve))


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    if (n < 2) { cout << 0 << "\\n"; return 0; }
    vector<char> sieve(n + 1, 1);
    sieve[0] = sieve[1] = 0;
    for (long long p = 2; p * p <= n; p += 1) {
        if (!sieve[p]) continue;
        for (long long m = p * p; m <= n; m += p) sieve[m] = 0;
    }
    long long count = 0;
    for (int i = 2; i <= n; i += 1) count += sieve[i];
    cout << count << "\\n";
    return 0;
}
`,
    tests: [`10\n`, `1\n`, `2\n`, `1000000\n`],
  },
  {
    slug: "palindrome",
    titleAr: "هل النص متماثل؟",
    titleEn: "Palindrome check",
    difficulty: "easy",
    topics: ["strings", "two-pointers"],
    timeLimitMs: 1000,
    statementMd: `اقرأ سطرًا يحتوي حروفًا إنجليزية صغيرة بدون مسافات، واطبع \`YES\` إن كان يُقرأ بنفس الشكل من الجهتين، وإلا اطبع \`NO\`.`,
    constraintsAr: "1 ≤ طول النص ≤ 10^5",
    starterPy: `import sys


def main() -> None:
    s = sys.stdin.readline().strip()
    # اكتب الحل هنا
    print("NO")


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    string s;
    if (!(cin >> s)) return 0;
    // اكتب الحل هنا
    cout << "NO" << "\\n";
    return 0;
}
`,
    referencePy: `import sys


def main() -> None:
    s = sys.stdin.readline().strip()
    print("YES" if s == s[::-1] else "NO")


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    string s;
    if (!(cin >> s)) return 0;
    bool ok = true;
    for (size_t i = 0, j = s.size() - 1; i < j; i += 1, j -= 1) {
        if (s[i] != s[j]) { ok = false; break; }
    }
    cout << (ok ? "YES" : "NO") << "\\n";
    return 0;
}
`,
    tests: [`level\n`, `ab\n`, `a\n`, `abcba\n`],
  },
  {
    slug: "single-number",
    titleAr: "الرقم الوحيد",
    titleEn: "The single number",
    difficulty: "medium",
    topics: ["bit-manipulation", "arrays"],
    timeLimitMs: 1500,
    statementMd: `لديك \`n\` عددًا صحيحًا، كل قيمة تظهر مرتين إلا قيمة واحدة تظهر مرة واحدة. اطبع تلك القيمة.

يُقبل أي حل صحيح، لكن هناك حلًا يمر على المصفوفة مرة واحدة دون ذاكرة إضافية تُذكر.`,
    constraintsAr: "1 ≤ n ≤ 2×10^5 وn عدد فردي، والقيم بين 1 و10^6",
    starterPy: `${PY_HEAD}    n = int(data[0])
    a = list(map(int, data[1:1 + n]))
    # اكتب الحل هنا
    print(0)


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    // اكتب الحل هنا
    cout << 0 << "\\n";
    return 0;
}
`,
    referencePy: `${PY_HEAD}    n = int(data[0])
    a = list(map(int, data[1:1 + n]))
    acc = 0
    for x in a:
        acc ^= x
    print(acc)


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    long long acc = 0;
    for (int i = 0; i < n; i += 1) {
        long long x;
        cin >> x;
        acc ^= x;
    }
    cout << acc << "\\n";
    return 0;
}
`,
    tests: [`3\n4 4 7\n`, `1\n42\n`, `7\n9 1 9 2 2 5 1\n`, singleBigInput],
  },
  {
    slug: "max-subarray",
    titleAr: "أكبر مجموع جزئي",
    titleEn: "Maximum subarray sum",
    difficulty: "medium",
    topics: ["dp", "arrays", "greedy"],
    timeLimitMs: 1500,
    statementMd: `لديك مصفوفة من \`n\` عدد صحيح. اطبع أكبر مجموع يمكن الحصول عليه من قطعة متصلة غير فارغة من المصفوفة.

القطعة يجب أن تكون غير فارغة، فقد تكون الإجابة سالبة إذا كانت كل الأعداد سالبة.`,
    constraintsAr: "1 ≤ n ≤ 2×10^5، وكل عنصر بين -10^4 و10^4",
    starterPy: `${PY_HEAD}    n = int(data[0])
    a = list(map(int, data[1:1 + n]))
    # اكتب الحل هنا
    print(0)


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    // اكتب الحل هنا
    cout << 0 << "\\n";
    return 0;
}
`,
    referencePy: `${PY_HEAD}    n = int(data[0])
    a = list(map(int, data[1:1 + n]))
    best = a[0]
    current = a[0]
    for x in a[1:]:
        current = x if current < 0 else current + x
        if current > best:
            best = current
    print(best)


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    long long best = a[0], current = a[0];
    for (int i = 1; i < n; i += 1) {
        current = max(a[i], current + a[i]);
        best = max(best, current);
    }
    cout << best << "\\n";
    return 0;
}
`,
    tests: [`5\n-2 1 -3 4 -1\n`, `1\n-7\n`, `3\n1 2 3\n`, kadaneBigInput],
  },
  {
    slug: "hanoi-moves",
    titleAr: "برج هانوي",
    titleEn: "Tower of Hanoi moves",
    difficulty: "easy",
    topics: ["math", "recursion"],
    timeLimitMs: 1000,
    statementMd: `عدد الحركات اللازمة لنقل \`n\` أقراص في برج هانوي يساوي \`2^n - 1\`.

اقرأ \`n\` واطبع هذا العدد باقي القسمة على \`1 000 000 007\`.`,
    constraintsAr: "0 ≤ n ≤ 10^7",
    starterPy: `${PY_HEAD}    n = int(data[0])
    MOD = 1_000_000_007
    # اكتب الحل هنا
    print(0)


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    long long n;
    if (!(cin >> n)) return 0;
    const long long MOD = 1000000007LL;
    // اكتب الحل هنا
    cout << 0 << "\\n";
    return 0;
}
`,
    referencePy: `${PY_HEAD}    n = int(data[0])
    MOD = 1_000_000_007
    print((pow(2, n, MOD) - 1) % MOD)


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    long long n;
    if (!(cin >> n)) return 0;
    const long long MOD = 1000000007LL;
    long long result = 1, base = 2;
    while (n > 0) {
        if (n & 1LL) result = result * base % MOD;
        base = base * base % MOD;
        n >>= 1;
    }
    cout << (result - 1 + MOD) % MOD << "\\n";
    return 0;
}
`,
    tests: [`0\n`, `1\n`, `3\n`, `10000000\n`],
  },
  {
    slug: "word-count",
    titleAr: "عدد الكلمات",
    titleEn: "Count the words",
    difficulty: "easy",
    topics: ["strings", "basics"],
    timeLimitMs: 1000,
    statementMd: `اقرأ سطرًا واحدًا قد يحتوي عدة كلمات يفصلها فراغ واحد أو أكثر، واطبع عدد الكلمات فيه.

قد توجد فراغات زائدة في البداية أو النهاية.`,
    constraintsAr: "1 ≤ طول السطر ≤ 10^5",
    starterPy: `import sys


def main() -> None:
    line = sys.stdin.readline()
    # اكتب الحل هنا
    print(0)


if __name__ == "__main__":
    main()
`,
    starterCpp: `${CPP_HEAD}    string line;
    if (!getline(cin, line)) return 0;
    // اكتب الحل هنا
    cout << 0 << "\\n";
    return 0;
}
`,
    referencePy: `import sys


def main() -> None:
    line = sys.stdin.readline()
    print(len(line.split()))


if __name__ == "__main__":
    main()
`,
    referenceCpp: `${CPP_HEAD}    string line;
    if (!getline(cin, line)) return 0;
    istringstream ss(line);
    string word;
    int count = 0;
    while (ss >> word) count += 1;
    cout << count << "\\n";
    return 0;
}
`,
    tests: [`hello world\n`, `   one\n`, `a b c d e\n`, `   spaced   out   words  \n`],
  },
];
