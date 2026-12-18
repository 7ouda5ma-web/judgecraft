"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * A code box with syntax colouring and no dependency. The textarea keeps the
 * caret, selection and mobile keyboard; a mirror layer underneath paints the
 * same text with coloured tokens, so typing behaves exactly like a plain
 * textarea while the code reads like code.
 *
 * On top of that the box now carries the things a real editor has: line
 * numbers that scroll with the code, the matching bracket lit up, indentation
 * that survives a new line, Tab and Shift+Tab that indent whole selections,
 * and a drag handle that resizes the box with a finger as well as a mouse.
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

type Token = { text: string; cls: "com" | "str" | "num" | "kw" | "plain" };

/** Splits the code into coloured pieces. The pieces are the source of truth:
 *  the caret rules below read the same pieces to know what is inside a string. */
function tokenize(code: string, language: Lang): Token[] {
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
  const tokens: Token[] = [];
  let last = 0;
  for (const match of code.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) tokens.push({ text: code.slice(last, index), cls: "plain" });
    const [full, comment, text, number, keyword] = match;
    if (comment) tokens.push({ text: comment, cls: "com" });
    else if (text) tokens.push({ text, cls: "str" });
    else if (number) tokens.push({ text: number, cls: "num" });
    else if (keyword) tokens.push({ text: keyword, cls: "kw" });
    else tokens.push({ text: full, cls: "plain" });
    last = index + full.length;
  }
  if (last < code.length) tokens.push({ text: code.slice(last), cls: "plain" });
  return tokens;
}

const PAIRS: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
const CLOSERS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

/**
 * The bracket the caret is sitting on or right after, and the one that closes
 * it. Brackets inside a string or a comment are never matched, so a `)` in a
 * comment cannot light up a `(` in the code.
 */
function bracketPair(code: string, caret: number, language: Lang): number[] {
  const tokens = tokenize(code, language);
  const skip = new Set<number>();
  let offset = 0;
  for (const token of tokens) {
    if (token.cls === "com" || token.cls === "str") {
      for (let i = offset; i < offset + token.text.length; i += 1) skip.add(i);
    }
    offset += token.text.length;
  }
  const candidate = (index: number): number => {
    if (index < 0 || index >= code.length) return -1;
    if (skip.has(index)) return -1;
    const ch = code[index];
    return ch === "(" || ch === "[" || ch === "{" || ch === ")" || ch === "]" || ch === "}" ? index : -1;
  };
  const here = candidate(caret);
  const index = here >= 0 ? here : candidate(caret - 1);
  if (index < 0) return [];
  const ch = code[index];
  const forward = ch in PAIRS;
  const open = forward ? ch : CLOSERS[ch];
  const close = forward ? PAIRS[ch] : ch;
  let depth = 0;
  if (forward) {
    for (let i = index; i < code.length; i += 1) {
      if (skip.has(i)) continue;
      if (code[i] === open) depth += 1;
      else if (code[i] === close) {
        depth -= 1;
        if (depth === 0) return [index, i];
      }
    }
  } else {
    for (let i = index; i >= 0; i -= 1) {
      if (skip.has(i)) continue;
      if (code[i] === close) depth += 1;
      else if (code[i] === open) {
        depth -= 1;
        if (depth === 0) return [i, index];
      }
    }
  }
  return [];
}

/** Renders the tokens to HTML, lighting up the two bracket positions given. */
function renderHtml(tokens: Token[], marks: number[]): string {
  const wanted = new Set(marks);
  let out = "";
  let offset = 0;
  for (const token of tokens) {
    const cls = token.cls === "plain" ? "" : `tok-${token.cls}`;
    if (wanted.size === 0) {
      out += cls ? `<span class="${cls}">${escapeHtml(token.text)}</span>` : escapeHtml(token.text);
      offset += token.text.length;
      continue;
    }
    let piece = "";
    let run = "";
    let runCls = cls;
    for (let i = 0; i < token.text.length; i += 1) {
      const marked = wanted.has(offset + i);
      const nextCls = marked ? "tok-bracket" : cls;
      if (nextCls !== runCls) {
        if (run) piece += runCls ? `<span class="${runCls}">${escapeHtml(run)}</span>` : escapeHtml(run);
        run = "";
        runCls = nextCls;
      }
      run += token.text[i];
    }
    if (run) piece += runCls ? `<span class="${runCls}">${escapeHtml(run)}</span>` : escapeHtml(run);
    out += piece;
    offset += token.text.length;
  }
  return out;
}

const INDENT = 4;
const LINE_HEIGHT = 21.45; // 13px * 1.65, kept in step with the stylesheet
const PADDING_Y = 28;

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
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const [marks, setMarks] = useState<number[]>([]);
  const [height, setHeight] = useState<number | null>(null);
  const drag = useRef<{ y: number; height: number } | null>(null);

  const tokens = useMemo(() => tokenize(value, language), [value, language]);
  const html = useMemo(() => `${renderHtml(tokens, marks)}\n`, [tokens, marks]);
  const lineCount = useMemo(() => value.split("\n").length, [value]);

  const sync = useCallback(() => {
    const area = areaRef.current;
    const mirror = mirrorRef.current;
    if (!area || !mirror) return;
    mirror.scrollTop = area.scrollTop;
    mirror.scrollLeft = area.scrollLeft;
    if (gutterRef.current) gutterRef.current.style.transform = `translateY(${-area.scrollTop}px)`;
  }, []);

  useEffect(() => {
    sync();
  }, [html, sync]);

  /** Lights up the bracket pair around the caret. */
  const refreshMarks = useCallback(() => {
    const area = areaRef.current;
    if (!area) return;
    if (area.selectionStart !== area.selectionEnd) {
      setMarks((current) => (current.length ? [] : current));
      return;
    }
    const next = bracketPair(value, area.selectionStart, language);
    setMarks((current) => (current[0] === next[0] && current[1] === next[1] ? current : next));
  }, [value, language]);

  /** Puts the caret back after React has painted the new value. */
  const placeCaret = useCallback((start: number, end = start) => {
    window.requestAnimationFrame(() => {
      const area = areaRef.current;
      if (!area) return;
      area.selectionStart = start;
      area.selectionEnd = end;
      area.focus();
    });
  }, []);

  const indentOf = (line: string): string => (line.match(/^[ \t]*/) ?? [""])[0];

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const area = areaRef.current;
    if (!area) return;
    const start = area.selectionStart;
    const end = area.selectionEnd;

    if (event.key === "Tab") {
      event.preventDefault();
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const lineEnd = value.indexOf("\n", end);
      const blockEnd = lineEnd === -1 ? value.length : lineEnd;
      const block = value.slice(lineStart, blockEnd);
      if (!event.shiftKey && start === end) {
        // A plain Tab is the width the box shows: four spaces, never a tab
        // character that would land differently in every browser.
        const spaces = " ".repeat(INDENT);
        const next = value.slice(0, start) + spaces + value.slice(end);
        onChange(next);
        placeCaret(start + INDENT);
        return;
      }
      // Tab indents every line the selection touches, Shift+Tab takes it back.
      const lines = block.split("\n");
      const changed = lines
        .map((line) => (event.shiftKey ? line.replace(new RegExp(`^( {1,${INDENT}}|\\t)`), "") : `${" ".repeat(INDENT)}${line}`))
        .join("\n");
      const next = value.slice(0, lineStart) + changed + value.slice(blockEnd);
      onChange(next);
      placeCaret(lineStart, lineStart + changed.length);
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const line = value.slice(lineStart, start);
      const indent = indentOf(line);
      const before = value.slice(0, start).trimEnd();
      const opensBlock = /[{[(]$/.test(before) || /:$/.test(line.trimEnd());
      const nextChar = value.slice(end, end + 1);
      const closesHere = nextChar === "}" || nextChar === ")" || nextChar === "]";
      let insert = `\n${indent}${opensBlock ? " ".repeat(INDENT) : ""}`;
      if (opensBlock && closesHere) {
        // Enter between a fresh pair of braces keeps the closer on its own
        // line, already indented back to where the block started.
        insert = `\n${indent}${" ".repeat(INDENT)}\n${indent}`;
        onChange(value.slice(0, start) + insert + value.slice(end));
        placeCaret(start + 1 + indent.length + INDENT);
        return;
      }
      onChange(value.slice(0, start) + insert + value.slice(end));
      placeCaret(start + insert.length);
      return;
    }

    if (event.key === "Backspace" && start === end) {
      // Backspace over a full indent step takes the whole step, like an editor.
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const before = value.slice(lineStart, start);
      if (before.length > 0 && before.length % INDENT === 0 && /^ +$/.test(before)) {
        event.preventDefault();
        const next = value.slice(0, start - INDENT) + value.slice(start);
        onChange(next);
        placeCaret(start - INDENT);
      }
    }
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const area = areaRef.current;
    if (!area) return;
    event.preventDefault();
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    drag.current = { y: event.clientY, height: height ?? area.clientHeight };
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const next = drag.current.height + (event.clientY - drag.current.y);
    const max = typeof window === "undefined" ? 900 : Math.round(window.innerHeight * 0.75);
    setHeight(Math.max(140, Math.min(max, next)));
  };
  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    drag.current = null;
    (event.target as HTMLElement).releasePointerCapture?.(event.pointerId);
  };

  const minHeight = rows * LINE_HEIGHT + PADDING_Y;

  return (
    <div
      className="code-editor"
      data-lang={language}
      style={height ? { height } : { height: minHeight }}
    >
      <div className="code-gutter" aria-hidden="true">
        <div className="code-gutter-inner" ref={gutterRef}>
          {Array.from({ length: lineCount }, (_, index) => (
            <span key={index}>{index + 1}</span>
          ))}
        </div>
      </div>
      <div className="code-pane">
        <pre ref={mirrorRef} className="code-editor-mirror" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
        <textarea
          ref={areaRef}
          className="code-editor-input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          onKeyUp={refreshMarks}
          onClick={refreshMarks}
          onSelect={refreshMarks}
          onScroll={sync}
          aria-label={ariaLabel}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          wrap="off"
          dir="ltr"
        />
      </div>
      <div
        className="code-resize"
        role="separator"
        aria-orientation="horizontal"
        aria-label="تغيير حجم المحرر"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <span />
      </div>
    </div>
  );
}
