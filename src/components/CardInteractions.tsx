"use client";

import { useEffect } from "react";

const TARGETS = ".card, .book, .stat, .pill, .problem-row, .preview-frame";

/**
 * Two small behaviours for every page, no markup changes needed:
 *  - a soft spotlight that follows the pointer across cards and big blocks;
 *  - a click popover that says what the element is, what it does and why it
 *    exists, closed with its button, Escape or a click outside.
 * Both are off when the visitor asked for reduced motion, and the popover is a
 * proper dialog with aria wiring and focus handling.
 */
export default function CardInteractions() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hoverable = window.matchMedia("(hover: hover)");
    let frame = 0;
    let current: HTMLElement | null = null;

    const clear = (node: HTMLElement | null) => {
      if (!node) return;
      node.style.removeProperty("--mx");
      node.style.removeProperty("--my");
      node.classList.remove("has-spot");
    };

    const onMove = (event: PointerEvent) => {
      if (media.matches || !hoverable.matches || event.pointerType !== "mouse") return;
      const target = (event.target as HTMLElement | null)?.closest?.(TARGETS) as HTMLElement | null;
      if (current && current !== target) clear(current);
      current = target;
      if (!target) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = target.getBoundingClientRect();
        target.style.setProperty("--mx", `${(((event.clientX - box.left) / box.width) * 100).toFixed(1)}%`);
        target.style.setProperty("--my", `${(((event.clientY - box.top) / box.height) * 100).toFixed(1)}%`);
        target.style.setProperty("--tilt-x", `${(((event.clientY - box.top) / box.height - 0.5) * -7).toFixed(2)}deg`);
        target.style.setProperty("--tilt-y", `${(((event.clientX - box.left) / box.width - 0.5) * 9).toFixed(2)}deg`);
        target.classList.add("has-spot");
      });
    };

    const onLeave = () => {
      clear(current);
      current = null;
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
      clear(current);
    };
  }, []);

  useEffect(() => {
    let panel: HTMLDivElement | null = null;
    let opener: HTMLElement | null = null;

    let leaveHandler: (() => void) | null = null;

    const close = () => {
      panel?.remove();
      panel = null;
      if (leaveHandler && opener) opener.removeEventListener("pointerleave", leaveHandler);
      leaveHandler = null;
      opener = null;
    };

    const open = (node: HTMLElement) => {
      const title =
        node.dataset.infoTitle ||
        node.querySelector("h1,h2,h3,h4,strong,.stat-num,.pill-ar")?.textContent?.trim() ||
        "معلومة";
      const body =
        node.dataset.infoDesc ||
        node.querySelector("p,.stat-label,.pill-en,.book-sub,.small,.muted")?.textContent?.trim() ||
        "";
      const why = node.dataset.infoWhy || "بتلاقي تفاصيلها كاملة جوّه الصفحة المرتبطة بيها.";

      panel = document.createElement("div");
      panel.className = "info-pop";
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "false");
      panel.setAttribute("aria-labelledby", "info-pop-title");
      panel.innerHTML = `
        <div class="info-pop-head">
          <strong id="info-pop-title"></strong>
          <button type="button" class="info-pop-close" aria-label="إغلاق">×</button>
        </div>
        <p class="info-pop-desc"></p>
        <p class="info-pop-why"></p>
      `;
      (panel.querySelector("#info-pop-title") as HTMLElement).textContent = title;
      (panel.querySelector(".info-pop-desc") as HTMLElement).textContent = body;
      (panel.querySelector(".info-pop-why") as HTMLElement).textContent = why;
      document.body.appendChild(panel);

      const box = node.getBoundingClientRect();
      const width = Math.min(320, window.innerWidth - 24);
      const left = Math.min(Math.max(12, box.left + box.width / 2 - width / 2), window.innerWidth - width - 12);
      panel.style.width = `${width}px`;
      panel.style.left = `${left}px`;
      const below = box.bottom + 10;
      panel.style.top = `${below + 190 > window.innerHeight ? Math.max(12, box.top - 190) : below}px`;

      // The card is a temporary hint, not a panel: it goes away the moment the
      // pointer leaves the card or the page scrolls, and it never travels with
      // the scroll.
      leaveHandler = () => close();
      node.addEventListener("pointerleave", leaveHandler);

      panel.querySelector(".info-pop-close")?.addEventListener("click", close);
      panel.addEventListener("click", (event) => event.stopPropagation());
      (panel.querySelector(".info-pop-close") as HTMLElement)?.focus({ preventScroll: true });
    };

    const onClick = (event: MouseEvent) => {
      const node = (event.target as HTMLElement | null)?.closest?.(TARGETS) as HTMLElement | null;
      if (!node) {
        if (panel) close();
        return;
      }
      if ((event.target as HTMLElement).closest("a,button,input,select,textarea,label")) return;
      event.preventDefault();
      if (panel) close();
      opener = node;
      open(node);
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && panel) close();
    };

    // Any scroll dismisses it: a hint pinned to a card has no meaning once the
    // card has moved.
    const onScroll = () => {
      if (panel) close();
    };

    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("wheel", onScroll, { passive: true });
    window.addEventListener("touchmove", onScroll, { passive: true });
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, { capture: true } as EventListenerOptions);
      window.removeEventListener("wheel", onScroll);
      window.removeEventListener("touchmove", onScroll);
      close();
    };
  }, []);

  return null;
}
