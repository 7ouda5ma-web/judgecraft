#!/usr/bin/env python3
"""Build the Codeforces practice list that sits under every lesson.

Each lesson gets real problems from Codeforces, matched to the lesson's own
topic, and written to src/lib/content/lesson-cf-problems.json. The page reads
that file, so nothing here runs in production: the list is content, not code.

Run it from the repository root:

    curl -s https://codeforces.com/api/problemset.problems -o /tmp/cf.json
    python3 scripts/build-lesson-cf.py /tmp/cf.json data/judgecraft.db

A problem is used at most once across the whole site, so no lesson repeats
another lesson's practice.
"""

import json
import re
import sqlite3
import sys
from datetime import datetime, timezone

# (pattern, site topic slug, Codeforces tags, rating band)
# The first pattern that matches a lesson title decides its problems.
RULES = [
    # Competitive-programming topics, matched by the lesson's own subject.
    (r"binary exp|exponent|modint|modular", "modular-arithmetic", ["math", "number theory"], (900, 1400)),
    (r"sieve|prime|قواسم|divisor", "sieve", ["number theory", "math"], (900, 1400)),
    (r"euclid|gcd", "number-theory", ["math", "number theory"], (900, 1300)),
    (r"binary search|بحث ثنائي", "binary-search", ["binary search"], (900, 1400)),
    # Codeforces carries no tag named "bfs": a breadth-first lesson draws on the
    # graph problems it is built for.
    (r"\bbfs\b|breadth", "bfs", ["graphs", "shortest paths"], (1000, 1500)),
    (r"\bdfs\b|depth", "dfs", ["dfs and similar"], (1000, 1500)),
    (r"dijkstra|shortest path", "dijkstra", ["shortest paths", "graphs"], (1200, 1700)),
    (r"disjoint set|union find|\bdsu\b", "dsu", ["dsu"], (1100, 1600)),
    (r"fenwick", "fenwick-tree", ["data structures"], (1400, 1800)),
    (r"segment tree|segtree|segment", "segment-tree", ["data structures"], (1400, 1800)),
    (r"two pointer", "two-pointers", ["two pointers"], (900, 1400)),
    (r"sliding window", "sliding-window", ["two pointers"], (900, 1400)),
    (r"bitwise|bits:|bitmask|bit manipulation", "bitwise", ["bitmasks"], (900, 1400)),
    (r"recursion|backtrack", "recursion", ["brute force", "dfs and similar"], (900, 1400)),
    (r"convolution|\bfft\b", "divide-and-conquer", ["fft"], (1600, 2100)),
    (r"z_algorithm|z-algorithm|suffix", "string-matching", ["string suffix structures", "strings"], (1400, 1900)),
    (r"stl|containers|fast input", "implementation", ["implementation"], (800, 1200)),
    (r"prefix sums", "prefix-sums", ["implementation", "data structures"], (900, 1300)),
    (r"complexity|10\^8", "implementation", ["implementation"], (800, 1100)),
    (r"complete search|brute", "implementation", ["brute force"], (800, 1100)),
    # Language and first-steps lessons: the practice is plain implementation.
    (r"sort", "sorting", ["sortings"], (800, 1200)),
    (r"array|list|tuple|مصفوف", "arrays", ["sortings", "implementation"], (800, 1200)),
    (r"string|نص", "strings", ["strings", "implementation"], (800, 1200)),
    (r"loop|حلق", "loops", ["implementation", "brute force"], (800, 1100)),
    (r"condition|شرط", "conditionals", ["implementation"], (800, 1000)),
    (r"function|دال", "implementation", ["implementation"], (800, 1100)),
    (r"pointer|مؤشر|reference", "implementation", ["implementation"], (800, 1100)),
    (r"class|object|كائ|oop|inheritance|polymorph|encapsul|struct|union", "implementation", ["implementation"], (800, 1100)),
    (r"variable|data type|input|output|operator", "implementation", ["implementation"], (800, 1000)),
    (r"dict|set|hash|map", "hash-table", ["data structures", "hashing"], (800, 1200)),
    (r"module|file|exception|advanced|project", "implementation", ["implementation"], (800, 1100)),
    (r"crypto|تشفير", "hashing", ["hashing", "number theory"], (900, 1400)),
    (r"\bgraph|رسوم بيانية|رسم بياني", "graphs", ["graphs"], (1000, 1500)),
    (r"tree|شجر", "trees", ["trees"], (1100, 1600)),
    (r"greedy|جشع", "greedy", ["greedy"], (900, 1400)),
    (r"dynamic programming|\bdp\b|ديناميك", "dp", ["dp"], (1000, 1500)),
    (r"math|رياض", "math", ["math"], (800, 1200)),
    (r"geometry|هندس", "geometry", ["geometry"], (900, 1400)),
]

# Anything no rule claims still gets practice, chosen by the track it sits in.
TRACK_FALLBACK = {
    "track-basics-cpp": ("implementation", ["implementation"], (800, 1000), True),
    "track-loops-arrays": ("implementation", ["implementation", "sortings"], (800, 1100), True),
    "track-prefix-binary": ("implementation", ["implementation"], (900, 1200), True),
    "track-cyber-practice": ("implementation", ["implementation", "math"], (800, 1000), True),
    "track-paths-exams": ("implementation", ["implementation"], (800, 1000), True),
}

# Codeforces tags, as the site spells them.
TAG_TO_TOPIC = {
    "implementation": "implementation",
    "math": "math",
    "greedy": "greedy",
    "sortings": "sorting",
    "strings": "strings",
    "binary search": "binary-search",
    "dfs and similar": "dfs",
    "bfs": "graphs",
    "graphs": "graphs",
    "trees": "trees",
    "dsu": "dsu",
    "shortest paths": "shortest-path",
    "two pointers": "two-pointers",
    "dp": "dp",
    "bitmasks": "bitmask",
    "brute force": "implementation",
    "data structures": "range-queries",
    "number theory": "number-theory",
    "combinatorics": "combinatorics",
    "geometry": "geometry",
    "hashing": "hashing",
    "matrices": "matrices",
    "fft": "divide-and-conquer",
    "string suffix structures": "string-matching",
}

# The Codeforces tag a lesson's topic must carry for a problem to count as an
# exact match. A topic with no tag of its own (a segment tree, prefix sums)
# only ever gets general practice, and the page says so.
TOPIC_TAG = {
    "bfs": "graphs",
    "dfs": "dfs and similar",
    "dsu": "dsu",
    "graphs": "graphs",
    "dp": "dp",
    "greedy": "greedy",
    "sorting": "sortings",
    "strings": "strings",
    "binary-search": "binary search",
    "two-pointers": "two pointers",
    "bitwise": "bitmasks",
    "number-theory": "number theory",
    "sieve": "number theory",
    "math": "math",
    "implementation": "implementation",
    "geometry": "geometry",
    "hashing": "hashing",
    "modular-arithmetic": "math",
    "recursion": "dfs and similar",
    "sliding-window": "two pointers",
    "string-matching": "strings",
    "arrays": "sortings",
    "loops": "implementation",
    "conditionals": "implementation",
    "prefix-sums": None,
    "segment-tree": None,
    "fenwick-tree": None,
    "divide-and-conquer": None,
    "range-queries": None,
    "hash-table": None,
}

FIRST_LESSONS_BONUS = 5  # the first five lessons of a track carry one more
PER_LESSON = 2
PER_FIRST_LESSON = 3


def rule_for(title, track):
    for pattern, topic, tags, band in RULES:
        if re.search(pattern, title, re.I):
            return topic, tags, band, False
    return TRACK_FALLBACK[track]


def difficulty_of(rating):
    if rating <= 1000:
        return "easy"
    if rating <= 1400:
        return "medium"
    return "hard"


def main():
    source, db_path = sys.argv[1], sys.argv[2]
    problems = json.load(open(source))["result"]["problems"]
    solved = {
        (row["contestId"], row["index"]): row.get("solvedCount", 0)
        for row in json.load(open(source))["result"]["problemStatistics"]
    }
    pool = []
    for problem in problems:
        contest = problem.get("contestId")
        rating = problem.get("rating")
        if not contest or not rating:
            continue
        if problem.get("type") != "PROGRAMMING":
            continue
        count = solved.get((contest, problem["index"]), 0)
        if count < 400:
            continue
        pool.append(
            {
                "contestId": contest,
                "index": problem["index"],
                "title": problem["name"],
                "rating": rating,
                "tags": problem["tags"],
                "solved": count,
            }
        )

    db = sqlite3.connect(db_path)
    db.row_factory = sqlite3.Row
    boxes = {row["id"]: row["slug"] for row in db.execute("SELECT id, slug FROM boxes")}
    lessons = db.execute(
        "SELECT box_id, title_ar, position FROM materials WHERE kind = 'lesson' ORDER BY box_id, position"
    ).fetchall()

    used = set()
    out = {}
    seen_per_track = {}
    for lesson in lessons:
        track = boxes[lesson["box_id"]]
        title = lesson["title_ar"]
        topic, tags, (low, high), generic = rule_for(title, track)
        index_in_track = seen_per_track.get(track, 0)
        seen_per_track[track] = index_in_track + 1
        want = PER_FIRST_LESSON if index_in_track < FIRST_LESSONS_BONUS else PER_LESSON

        candidates = [
            problem
            for problem in pool
            if problem["rating"] >= low
            and problem["rating"] <= high
            and any(tag in tags for tag in problem["tags"])
            and (problem["contestId"], problem["index"]) not in used
        ]
        # Popular problems first: they are the ones with a clear statement and
        # plenty of accepted solutions, which is what a learner needs.
        candidates.sort(key=lambda problem: (-problem["solved"], problem["rating"]))
        chosen, contests = [], set()
        for problem in candidates:
            if problem["contestId"] in contests:
                continue
            contests.add(problem["contestId"])
            chosen.append(problem)
            if len(chosen) == want:
                break
        for problem in chosen:
            used.add((problem["contestId"], problem["index"]))

        # The chip names the lesson's own topic, not whichever tag the first
        # problem happens to carry: a BFS lesson stays "BFS" even when the
        # problem it links to is also tagged DFS.
        out[f"{track}|{title}"] = {
            "generic": generic,
            "items": [
                {
                    "contestId": problem["contestId"],
                    "index": problem["index"],
                    "title": problem["title"],
                    "rating": problem["rating"],
                    "difficulty": difficulty_of(problem["rating"]),
                    "topic": topic,
                    "exact": TOPIC_TAG.get(topic) in problem["tags"],
                    "url": f"https://codeforces.com/problemset/problem/{problem['contestId']}/{problem['index']}",
                }
                for problem in chosen
            ],
        }

    payload = {
        "source": "Codeforces problemset API",
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "lessons": out,
    }
    target = "src/lib/content/lesson-cf-problems.json"
    with open(target, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=1, sort_keys=True)
        handle.write("\n")

    total = sum(len(entry["items"]) for entry in out.values())
    empty = [key for key, entry in out.items() if not entry["items"]]
    print(f"lessons={len(out)} problems={total} empty={len(empty)}")
    for key in empty:
        print("  EMPTY", key)


if __name__ == "__main__":
    main()
