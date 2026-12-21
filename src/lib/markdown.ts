import { tidyText } from "@/lib/text";

/** Small, safe Markdown subset renderer for problem statements and lessons. */
function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** The 11-character id of a YouTube link, whichever shape it was pasted in. */
function youtubeId(url: string): string | null {
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

/** A playlist or a channel is a YouTube link too: it gets the same button. */
function isYouTube(url: string): boolean {
  return /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\//i.test(url);
}

/** A lesson's video is a button, not a long raw address on a phone screen. */
function linkHtml(url: string, label: string): string {
  const id = youtubeId(url);
  if (id || isYouTube(url)) {
    return `<a class="yt-link" href="${url}" target="_blank" rel="noreferrer"><span class="yt-play" aria-hidden="true">▶</span>${label}</a>`;
  }
  // A long address is not a label: the link reads as the site it opens.
  const shown = label === url ? hostOf(url) : label;
  return `<a href="${url}" target="_blank" rel="noreferrer">${shown}</a>`;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.length > 40 ? `${url.slice(0, 37)}…` : url;
  }
}

/** Arabic text takes the paragraph direction; anything else is read left to right. */
function dirAttr(text: string): string {
  return /[\u0600-\u06FF]/.test(text) ? ' dir="auto"' : ' dir="ltr"';
}

function inline(text: string): string {
  let out = escapeHtml(text);
  // Markdown links first, parked behind placeholders so the bare-URL pass below
  // cannot reach inside the href it just produced.
  const parked: string[] = [];
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label: string, url: string) => {
    parked.push(linkHtml(url, label));
    return `\u0000${parked.length - 1}\u0000`;
  });
  out = out.replace(/`([^`]+)`/g, (_m, code: string) => `<code dir="ltr">${code}</code>`);
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  out = out.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_m, before: string, url: string) => {
    const clean = url.replace(/[.,،؛]+$/, "");
    const tail = url.slice(clean.length);
    return before + linkHtml(clean, youtubeId(clean) ? "شاهد الفيديو على يوتيوب" : clean) + tail;
  });
  out = out.replace(/\u0000(\d+)\u0000/g, (_m, index: string) => parked[Number(index)] ?? "");
  return out;
}

export function renderMarkdown(rawSource: string): string {
  // The stored text is repaired on the way out, so a title typed "++C" reads
  // "C++" on the page without touching the row it came from.
  const source = tidyText(rawSource);
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let listType: "ul" | "ol" | null = null;
  let paragraph: string[] = [];
  let fence: { lang: string; lines: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const body = paragraph.join(" ");
    html.push(`<p${dirAttr(body)}>${inline(body)}</p>`);
    paragraph = [];
  };
  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/g, "");
    if (fence) {
      if (line.startsWith("```")) {
        html.push(`<pre><code dir="ltr">${escapeHtml(fence.lines.join("\n"))}</code></pre>`);
        fence = null;
      } else {
        fence.lines.push(raw);
      }
      continue;
    }
    if (line.startsWith("```")) {
      flushParagraph();
      closeList();
      fence = { lang: line.slice(3).trim(), lines: [] };
      continue;
    }
    if (line.trim() === "") {
      flushParagraph();
      closeList();
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      closeList();
      const level = Math.min(4, heading[1].length) + 1;
      html.push(`<h${level}${dirAttr(heading[2])}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    if (bullet) {
      flushParagraph();
      if (listType !== "ul") {
        closeList();
        html.push("<ul>");
        listType = "ul";
      }
      html.push(`<li${dirAttr(bullet[1])}>${inline(bullet[1])}</li>`);
      continue;
    }
    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (ordered) {
      flushParagraph();
      if (listType !== "ol") {
        closeList();
        html.push("<ol>");
        listType = "ol";
      }
      html.push(`<li${dirAttr(ordered[1])}>${inline(ordered[1])}</li>`);
      continue;
    }
    paragraph.push(line.trim());
  }
  if (fence) html.push(`<pre><code dir="ltr">${escapeHtml(fence.lines.join("\n"))}</code></pre>`);
  flushParagraph();
  closeList();
  return html.join("\n");
}
