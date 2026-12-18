"use client";

import { useEffect } from "react";

const TARGETS = ".card, .book, .stat, .pill, .problem-row, .preview-frame";

/**
 * A soft spotlight that follows the pointer across cards and big blocks.
 *
 * It is decoration only. It never listens for a click, never covers the element
 * and never swallows a press meant for a link or a button inside it: the old
 * click popover sat on top of every card and answered a click with an info
 * bubble instead of letting the control underneath do its job.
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

  return null;
}
