"use client";

import { useState } from "react";
import CodeEditor from "@/components/CodeEditor";

const STARTERS: Record<string, string> = {
  python: 'n = int(input())\nprint("المجموع:", sum(int(x) for x in input().split()))\n',
  cpp: '#include <bits/stdc++.h>\nusing namespace std;\nint main(){\n    int n; cin >> n;\n    long long s = 0, x;\n    for (int i = 0; i < n; i++) { cin >> x; s += x; }\n    cout << s << "\\n";\n    return 0;\n}\n',
  c: '#include <stdio.h>\nint main(void){\n    int n; if (scanf("%d", &n) != 1) return 0;\n    long long s = 0, x;\n    for (int i = 0; i < n; i++) { scanf("%lld", &x); s += x; }\n    printf("%lld\\n", s);\n    return 0;\n}\n',
  js: "const lines = require('node:fs').readFileSync(0, 'utf8').trim().split('\\n');\nconst nums = lines[1].split(' ').map(Number);\nconsole.log(nums.reduce((a, b) => a + b, 0));\n",
  java: 'import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        long s = 0;\n        for (int i = 0; i < n; i++) s += sc.nextLong();\n        System.out.println(s);\n    }\n}\n',
};

const LANG_LABEL: Record<string, string> = { python: "Python", cpp: "C++", c: "C", java: "Java", js: "JavaScript" };

type Result = {
  verdict: string;
  stdout: string;
  stderr: string;
  runtimeMs: number;
  compileOutput?: string;
  messageAr?: string;
  savedId?: number | null;
  signedIn?: boolean;
};

export default function PlaygroundEditor() {
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState(STARTERS.python);
  // Empty on purpose: the run uses what the student typed, nothing prefilled.
  const [input, setInput] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  const switchLanguage = (next: string) => {
    setLanguage(next);
    setCode(STARTERS[next]);
    setResult(null);
  };

  const run = async (save: boolean) => {
    // Nothing runs on an empty box: the input has to come from the student.
    if (!input.trim()) {
      setError("اكتب المدخل في خانة stdin الأول، وبعدها شغّل.");
      setResult(null);
      return;
    }
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const response = await fetch("/api/playground", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ language, code, input, save }),
      });
      const data = (await response.json()) as Result & { error?: string };
      if (!response.ok) {
        setError(data.error ?? "تعذّر التشغيل.");
        return;
      }
      setResult(data);
      if (save && data.savedId) setSaved("اتحفظت في سجل محاولات الكود.");
    } catch {
      setError("تعذّر الوصول إلى الخادم.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="card stack" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {Object.keys(STARTERS).map((key) => (
            <button
              key={key}
              type="button"
              className={`btn btn-sm${language === key ? " btn-gold" : " btn-ghost"}`}
              onClick={() => switchLanguage(key)}
            >
              {LANG_LABEL[key]}
            </button>
          ))}
          <span className="spacer" />
          <span className="chip tiny">حد ٢ ثانية · ٢٥٦ ميجا</span>
        </div>

        <CodeEditor value={code} onChange={setCode} language={language} rows={14} ariaLabel="الكود" />

        <label className="stack small" style={{ gap: 4 }}>
          الإدخال (stdin)
          <textarea
            className="input mono"
            dir="ltr"
            spellCheck={false}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={4}
            style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: 13, resize: "vertical" }}
          />
        </label>

        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-gold btn-sm" type="button" onClick={() => run(false)} disabled={busy}>
            {busy ? "بيشغّل…" : "شغّل الكود"}
          </button>
          <button className="btn btn-sm btn-ghost" type="button" onClick={() => run(true)} disabled={busy}>
            احفظ في السجل
          </button>
          {saved ? <span className="chip chip-gold tiny">{saved}</span> : null}
        </div>
        {error ? (
          <p className="small" style={{ margin: 0, color: "#ff9b9b" }}>
            {error}
          </p>
        ) : null}
      </div>

      <div className="result-slot">
      {result ? (
        <div className="card stack" style={{ gap: 8 }}>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <span className={`chip tiny ${result.verdict === "AC" ? "chip-gold" : ""}`} dir="ltr">
              {result.verdict}
            </span>
            <span className="chip tiny" dir="ltr">
              {Math.round(result.runtimeMs)} ms
            </span>
          </div>
          {result.messageAr ? <p className="small" style={{ margin: 0 }}>{result.messageAr}</p> : null}
          {result.compileOutput ? (
            <div className="stack" style={{ gap: 4 }}>
              <span className="small muted">تفاصيل المترجم</span>
              <pre className="code-block" dir="ltr" style={{ margin: 0, whiteSpace: "pre-wrap" }}>
                {result.compileOutput}
              </pre>
            </div>
          ) : null}
          <div className="stack" style={{ gap: 4 }}>
            <span className="small muted">المخرج (stdout)</span>
            <pre className="code-block" dir="ltr" style={{ margin: 0, whiteSpace: "pre-wrap" }}>
              {result.stdout || "—"}
            </pre>
          </div>
          {result.stderr ? (
            <div className="stack" style={{ gap: 4 }}>
              <span className="small muted">الخطأ (stderr)</span>
              <pre className="code-block" dir="ltr" style={{ margin: 0, whiteSpace: "pre-wrap", color: "#ff9b9b" }}>
                {result.stderr}
              </pre>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="result-hint">النتيجة هتظهر هنا بعد التشغيل.</div>
      )}
      </div>
    </div>
  );
}
