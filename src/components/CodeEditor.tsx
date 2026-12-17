"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";

/**
 * A code box with syntax colouring and no dependency. The textarea keeps the
 * caret, selection and mobile keyboard; a mirror layer underneath paints the
 * same text with coloured tokens, so typing behaves exactly like a plain
 * textarea while the code reads like code.
 */
type Lang = "python" | "cpp" | "c" | "java" | "js" | string;

const KEYWORDS: Record<string, string[]> = {
  python: ["def", "return", "if", "elif", "else", "for", "while", "in", "not", "and", "or", "import", "from", "as", "class", "try", "except", "finally", "with", "lambda", "yield", "pass", "break", "continue", "global", "None", "True", "False", "print", "range", "len", "int", "str", "list", "dict", "set", "sum", "map", "input"],
  cpp: ["int", "long", "double", "float", "char", "bool", "void", "return", "if", "else", "for", "while", "do", "switch", "case", "break", "continue", "struct", "class", "public", "private", "const", "static", "using", "namespace", "std", "vector", "string", "cin", "cout", "endl", "auto", "template", "typename", "include", "true", "false"],
  c: ["int", "long", "double", "float", "char", "void", "return", "if", "else", "for", "while", "do", "switch", "case", "break", "continue", "struct", "const", "static", "sizeof", "typedef", "unsigned", "printf", "scanf", "malloc", "free", "include", "define"],
  java: ["public", "private", "protected", "class", "static", "void", "int", "long", "double", "float", "char", "boolean", "String", "new", "return", "if", "else", "for", "while", "switch", "case", "break", "continue", "import", "package", "extends", "implements", "final", "try", "catch", "finally", "throw", "throws", "true", "false", "null", "System", "Scanner"],
  js: ["const", "let", "var", "function", "return", "if", "else", "for", "while", "of", "in", "class", "new", "import", "export", "from", "await", "async", "try", "catch", "finally", "throw", "typeof", "instanceof", "true", "false", "null", "undefined", "console", "require", "module", "process", "Math", "JSON", "Number", "String", "Array"],
};

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

function escapeHtml(text: string): string {
  return text.replace(/[&<>]/g, (ch) => ESCAPES[ch] ?? ch);
}

/** Colours comments, strings, numbers and keywords, leaving everything else alone. */
function highlight(code: string, language: Lang): string {
  const words = KEYWORDS[language] ?? KEYWORDS.python;
  const escapedWords = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const pattern = new RegExp(
    [
      "(#[^\\n]*|//[^\\n]*|/\\*[\\s\\S]*?\\*/)",
      "(\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*'|`(?:\\\\.|[^`\\\\])*`)",
      "(\\b\\d+(?:\\.\\d+)?\\b)",
      `\\b(${escapedWords})\\b`,
    ].join("|"),
    "g",
  );
  let out = "";
  let last = 0;
  for (const match of code.matchAll(pattern)) {
    const index = match.index ?? 0;
    out += escapeHtml(code.slice(last, index));
    const [full, comment, text, number, keyword] = match;
    if (comment) out += `<span class="tok-com">${escapeHtml(comment)}</span>`;
    else if (text) out += `<span class="tok-str">${escapeHtml(text)}</span>`;
    else if (number) out += `<span class="tok-num">${escapeHtml(number)}</span>`;
    else if (keyword) out += `<span class="tok-kw">${escapeHtml(keyword)}</span>`;
    else out += escapeHtml(full);
    last = index + full.length;
  }
  out += escapeHtml(code.slice(last));
  return out;
}

export default function CodeEditor({
  value,
  onChange,
  language,
  rows = 14,
  ariaLabel = "محرر الكود",
}: {
  value: string;
  onChange: (next: string) => void;
  language: Lang;
  rows?: number;
  ariaLabel?: string;
}) {
  const areaRef = useRef<HTMLTextAreaElement | null>(null);
  const mirrorRef = useRef<HTMLPreElement | null>(null);

  const html = useMemo(() => `${highlight(value, language)}\n`, [value, language]);

  const sync = useCallback(() => {
    const area = areaRef.current;
    const mirror = mirrorRef.current;
    if (!area || !mirror) return;
    mirror.scrollTop = area.scrollTop;
    mirror.scrollLeft = area.scrollLeft;
  }, []);

  useEffect(() => {
    sync();
  }, [html, sync]);

  return (
    <div className="code-editor" data-lang={language}>
      <pre ref={mirrorRef} className="code-editor-mirror" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
      <textarea
        ref={areaRef}
        className="code-editor-input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onScroll={sync}
        rows={rows}
        aria-label={ariaLabel}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        wrap="off"
        dir="ltr"
      />
    </div>
  );
}
