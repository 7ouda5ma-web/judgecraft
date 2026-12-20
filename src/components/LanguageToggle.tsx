"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { localizeNumbers, translateUiText } from "@/lib/ui-en";

const FLAG = "jc_lang";
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA", "INPUT", "SELECT", "OPTION", "SVG", "PATH", "KBD", "SAMP"]);
const ARABIC = /[\u0600-\u06FF]/;
const SKIP_SELECTOR = "[data-no-translate], .code-area, .mono, [contenteditable='true'], .no-translate";

interface SavedText {
  node: Text;
  text: string;
}
interface SavedAttr {
  el: Element;
  name: string;
  value: string;
}

/** Everything inside a code block stays exactly as the author wrote it. */
function insideCode(node: Node): boolean {
  let parent: Node | null = node.parentNode;
  while (parent && parent !== document.body) {
    if (parent.nodeType === 1) {
      const el = parent as Element;
      if (SKIP_TAGS.has(el.tagName)) return true;
      if (el.matches?.(SKIP_SELECTOR)) return true;
    }
    parent = parent.parentNode;
  }
  return false;
}

/**
 * The whole-page language switch. Pressing «ترجم» turns the Arabic on the page
 * into English in place, without a reload: the visible strings are sent to the
 * site's own translate endpoint in one parallel batch, swapped into the same
 * nodes, and remembered so pressing «عربي» restores the original text from
 * memory with no request at all. Code blocks, inputs and anything marked
 * data-no-translate are never touched, and the choice is kept in localStorage.
 */
const COOKIE = "jc_lang";

function rememberLang(value: "en" | "ar") {
  try {
    window.localStorage.setItem(FLAG, value);
  } catch {
    /* a private window can refuse storage */
  }
  // The cookie is what the server reads on the next request, so the page comes
  // back in the chosen language and direction without a flash.
  document.cookie = `${COOKIE}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export default function LanguageToggle({ initialLang = "en" }: { initialLang?: "en" | "ar" }) {
  const [on, setOn] = useState(initialLang === "en");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const texts = useRef<SavedText[]>([]);
  const attrs = useRef<SavedAttr[]>([]);
  const running = useRef(false);

  const collect = useCallback(() => {
    const nodes: Text[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue ?? "";
      if (!text.trim() || !ARABIC.test(text)) continue;
      if (insideCode(node)) continue;
      nodes.push(node as Text);
    }
    const attributeNames = ["placeholder", "title", "aria-label", "alt"];
    const elements: SavedAttr[] = [];
    // Attributes are labels, not code: a mono textarea still has an Arabic
    // placeholder worth translating, so only the editor itself is skipped.
    const ATTR_SKIP = "[data-no-translate], .code-editor";
    document.body.querySelectorAll("*").forEach((el) => {
      if (el.closest(ATTR_SKIP)) return;
      if (SKIP_TAGS.has(el.tagName) && !["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
      for (const name of attributeNames) {
        const value = el.getAttribute(name);
        if (value && ARABIC.test(value)) elements.push({ el, name, value });
      }
    });
    return { nodes, elements };
  }, []);

  const translatePage = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const { nodes, elements } = collect();
      const unique = new Map<string, string>();
      for (const node of nodes) {
        const raw = node.nodeValue ?? "";
        const key = raw.trim();
        if (!unique.has(key)) unique.set(key, key);
      }
      for (const item of elements) {
        const key = item.value.trim();
        if (!unique.has(key)) unique.set(key, key);
      }
      const keys = [...unique.keys()];
      if (keys.length === 0) return;

      const translated = new Map<string, string>();
      // The interface is never machine translated: the hand-written dictionary
      // answers for labels, and only long prose is sent to a provider.
      const keysToAsk: string[] = [];
      for (const key of keys) {
        const written = translateUiText(key);
        if (written) translated.set(key, written);
        else keysToAsk.push(key);
      }
      // Everything the dictionary knows goes on screen before the network is
      // touched, so the switch feels instant even when the provider is slow.
      const applied = new Set<Text>();
      const savedNodes = new Map<Text, string>();
      const savedAttrs = new Map<Element, { name: string; value: string }[]>();
      const paint = () => {
        for (const node of nodes) {
          const raw = node.nodeValue ?? "";
          if (!ARABIC.test(raw)) continue;
          const key = raw.trim();
          const hit = translated.get(key);
          const next = hit ? hit : localizeNumbers(raw);
          if (!hit && next === raw) continue;
          if (!savedNodes.has(node)) savedNodes.set(node, raw);
          node.nodeValue = hit
            ? `${raw.match(/^\s*/)?.[0] ?? ""}${localizeNumbers(hit)}${raw.match(/\s*$/)?.[0] ?? ""}`
            : next;
          if (hit && !applied.has(node)) {
            applied.add(node);
            const parent = node.parentElement;
            if (parent && parent !== document.body && parent.childElementCount <= 2 && !parent.dataset.jcBidi) {
              // A chip like "Time limit 2000 ms" must read in that order even
              // inside the Arabic grid: isolate the element, not the page.
              parent.dataset.jcBidi = parent.getAttribute("style") ?? "";
              parent.style.direction = "ltr";
              parent.style.unicodeBidi = "isolate";
            }
          }
        }
        for (const item of elements) {
          const hit = translated.get(item.value.trim());
          if (!hit) continue;
          const list = savedAttrs.get(item.el) ?? [];
          if (!list.some((entry) => entry.name === item.name)) list.push({ name: item.name, value: item.value });
          savedAttrs.set(item.el, list);
          item.el.setAttribute(item.name, hit);
        }
      };

      paint();

      const chunkSize = 30;
      const chunks: string[][] = [];
      for (let i = 0; i < keysToAsk.length; i += chunkSize) chunks.push(keysToAsk.slice(i, i + chunkSize));
      // A slow provider must never leave the page half switched or the button
      // spinning forever: each chunk gives up after eight seconds and whatever
      // arrived is used.
      const askChunk = async (chunk: string[]) => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 5000);
        try {
          const response = await fetch("/api/translate/batch", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ texts: chunk, target: "en" }),
            signal: controller.signal,
          });
          if (!response.ok) return null;
          const data = (await response.json()) as { results?: { text?: string }[] };
          return { chunk, results: data.results ?? [] };
        } catch {
          return null;
        } finally {
          window.clearTimeout(timer);
        }
      };
      const responses = await Promise.all(chunks.map(askChunk));
      for (const answer of responses) {
        if (!answer) continue;
        answer.chunk.forEach((source, index) => {
          const text = answer.results[index]?.text;
          if (typeof text === "string" && text.trim()) translated.set(source, text);
        });
      }
      if (translated.size === 0) {
        setFailed(true);
        return;
      }
      paint();

      // One retry for the few strings the first round left in Arabic (a provider
      // that dropped a line, usually a long title). Bounded, and never blocking.
      const leftovers = [...new Set(
        nodes
          .map((node) => (node.nodeValue ?? "").trim())
          .filter((text) => text && ARABIC.test(text) && !translated.has(text)),
      )].slice(0, 20);
      if (leftovers.length > 0) {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 4000);
        try {
          const response = await fetch("/api/translate/batch", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ texts: leftovers, target: "en" }),
            signal: controller.signal,
          });
          if (response.ok) {
            const data = (await response.json()) as { results?: { text?: string }[] };
            (data.results ?? []).forEach((result, index) => {
              const source = leftovers[index];
              if (source && typeof result?.text === "string" && result.text.trim()) translated.set(source, result.text);
            });
            paint();
          }
        } catch {
          /* whatever is on screen stays */
        } finally {
          window.clearTimeout(timer);
        }
      }

      // Keep the original text of everything translated so far, not only of the
      // nodes this pass touched: a second pass (a client navigation, a late
      // render) used to overwrite the list with the few nodes that still held
      // Arabic, so pressing «عربي» could not put back what the first pass had
      // already turned into English.
      const keepText = new Map(texts.current.map((item) => [item.node, item.text] as const));
      for (const [node, text] of savedNodes) if (!keepText.has(node)) keepText.set(node, text);
      texts.current = [...keepText].map(([node, text]) => ({ node, text }));

      const keepAttr = new Set(attrs.current.map((item) => `${item.name}:${item.value}`));
      const mergedAttrs = [...attrs.current];
      for (const [el, list] of savedAttrs) {
        for (const entry of list) {
          if (keepAttr.has(`${entry.name}:${entry.value}`)) continue;
          mergedAttrs.push({ el, name: entry.name, value: entry.value });
        }
      }
      attrs.current = mergedAttrs;
      return;

    } catch {
      setFailed(true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [collect]);

  const restore = useCallback(() => {
    document.querySelectorAll<HTMLElement>("[data-jc-bidi]").forEach((el) => {
      const previous = el.dataset.jcBidi ?? "";
      if (previous) el.setAttribute("style", previous);
      else el.removeAttribute("style");
      delete el.dataset.jcBidi;
    });
    for (const item of texts.current) item.node.nodeValue = item.text;
    for (const item of attrs.current) item.el.setAttribute(item.name, item.value);
    texts.current = [];
    attrs.current = [];
  }, []);

  /**
   * The layout never flips. The translated sentence is wrapped in Unicode
   * isolates so it reads left-to-right inside the Arabic grid, while the page
   * keeps its direction and every element keeps its place.
   */
  const isolate = (text: string) => `\u2066${text}\u2069`;

  const setDirection = (value: "en" | "ar") => {
    const html = document.documentElement;
    html.lang = value;
    html.dir = value === "en" ? "ltr" : "rtl";
    html.dataset.lang = value;
  };

  const toggle = useCallback(() => {
    if (on) {
      restore();
      setDirection("ar");
      setOn(false);
      rememberLang("ar");
      return;
    }
    setOn(true);
    setDirection("en");
    rememberLang("en");
    void translatePage();
  }, [on, restore, translatePage]);

  // English is the default, so a page that arrived in English is translated
  // once on mount; the server already rendered it left to right.
  useEffect(() => {
    if (initialLang !== "en") return;
    const timer = window.setTimeout(() => void translatePage(), 250);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Content that arrives later (client navigation, a tab switch) is translated
  // too, so the page never ends up half English and half Arabic.
  useEffect(() => {
    if (!on) return;
    let timer: number | undefined;
    const observer = new MutationObserver(() => {
      if (running.current) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void translatePage(), 500);
    });
    // A rotating image swaps its alt text without touching the child list, so
    // attribute changes have to wake the switch too.
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["placeholder", "title", "aria-label", "alt"],
    });
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [on, translatePage]);

  return (
    <button
      type="button"
      className={`icon-btn lang-btn${on ? " is-on" : ""}`}
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "Switch back to Arabic" : "ترجم"}
      title={
        failed
          ? "الترجمة مش متاحة دلوقتي. جرّب تاني بعد لحظة."
          : on
            ? "Switch back to Arabic"
            : "Translate the page into English"
      }
      data-no-translate
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5S9.6 5.8 12 3.5z" />
      </svg>
      <span className="lang-label">{busy ? "…" : on ? "Arabic" : "ترجم"}</span>
      {failed ? <span className="lang-fail" aria-hidden="true" /> : null}
    </button>
  );
}
