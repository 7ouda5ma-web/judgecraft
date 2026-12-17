"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Pose = { x: number; y: number; rx: number; ry: number; scale: number };

const START: Pose = { x: 0, y: 0, rx: 0, ry: 0, scale: 1 };
const MIN_SCALE = 0.8;
const MAX_SCALE = 1.4;
const MAX_SHIFT = 46;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * The laptop in the hero. You can drag it with a mouse or a finger, zoom it
 * with the wheel (once you have clicked it) or with two fingers, and it drifts
 * gently while idle. Nothing is stored: a refresh puts it back. Vertical
 * scrolling keeps working because the element never claims touch-action: none
 * and the wheel only zooms while the element is engaged.
 */
export default function InteractiveLaptop() {
  const [pose, setPose] = useState<Pose>(START);
  const [engaged, setEngaged] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [motion, setMotion] = useState(true);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ id: number; startX: number; startY: number; baseX: number; baseY: number; moved: boolean } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(media.matches);
    const onChange = () => setReduced(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const reset = useCallback(() => setPose(START), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPose(START);
        setEngaged(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Wheel zoom, only while the laptop is engaged, so the page still scrolls.
  useEffect(() => {
    const node = boxRef.current;
    if (!node || !engaged) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setPose((current) => ({
        ...current,
        scale: clamp(current.scale * Math.exp(-event.deltaY * 0.0012), MIN_SCALE, MAX_SCALE),
      }));
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [engaged]);

  // Two-finger pinch: the single-finger gesture stays with the page, so
  // scrolling on a phone is untouched.
  useEffect(() => {
    const node = boxRef.current;
    if (!node) return;
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length < 2) return;
      event.preventDefault();
      const [a, b] = [event.touches[0], event.touches[1]];
      const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (!pinch.current) {
        pinch.current = { distance, scale: pose.scale };
        return;
      }
      const ratio = distance / pinch.current.distance;
      setPose((current) => ({ ...current, scale: clamp(pinch.current!.scale * ratio, MIN_SCALE, MAX_SCALE) }));
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) pinch.current = null;
    };
    node.addEventListener("touchmove", onTouchMove, { passive: false });
    node.addEventListener("touchend", onTouchEnd);
    node.addEventListener("touchcancel", onTouchEnd);
    return () => {
      node.removeEventListener("touchmove", onTouchMove);
      node.removeEventListener("touchend", onTouchEnd);
      node.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [pose.scale]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setEngaged(true);
    if (pointers.current.size > 1) return;
    drag.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, baseX: pose.x, baseY: pose.y, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) current.moved = true;
    setPose((previous) => ({
      ...previous,
      x: clamp(current.baseX + dx, -MAX_SHIFT, MAX_SHIFT),
      y: clamp(current.baseY + dy, -MAX_SHIFT, MAX_SHIFT),
      ry: clamp(dx * 0.06, -9, 9),
      rx: clamp(-dy * 0.06, -9, 9),
    }));
  };

  const endPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (drag.current?.id === event.pointerId) {
      drag.current = null;
      setDragging(false);
    }
    if (pointers.current.size === 0) {
      setPose((previous) => ({ ...previous, rx: 0, ry: 0 }));
    }
  };

  const onMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (reduced || !motion || drag.current) return;
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return;
    const dx = (event.clientX - (box.left + box.width / 2)) / (box.width / 2);
    const dy = (event.clientY - (box.top + box.height / 2)) / (box.height / 2);
    setPose((previous) => ({ ...previous, ry: clamp(dx * 5, -6, 6), rx: clamp(-dy * 4, -5, 5) }));
  };

  const onMouseLeave = () => {
    if (drag.current) return;
    setEngaged(false);
    setPose((previous) => ({ ...previous, rx: 0, ry: 0, x: 0, y: 0 }));
  };

  const scaleLabel = `${Math.round(pose.scale * 100)}%`;
  const zoomBy = (step: number) =>
    setPose((current) => ({ ...current, scale: clamp(current.scale + step, MIN_SCALE, MAX_SCALE) }));

  return (
    <div className={`laptop-stage${motion && !reduced ? "" : " is-paused"}`}>
      <div
        ref={boxRef}
        className={`laptop-interactive${dragging ? " is-dragging" : ""}${reduced ? " is-still" : ""}`}
        role="img"
        aria-label="حاسوب محمول عليه لقطة من منصة JudgeCraft — اسحبه أو كبّره"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onMouseMove={onMouseMove}
        onMouseLeave={onMouseLeave}
        onDoubleClick={reset}
        style={{
          transform: `translate3d(${pose.x}px, ${pose.y}px, 0) rotateX(${pose.rx}deg) rotateY(${pose.ry}deg) scale(${pose.scale})`,
        }}
      >
        <img
          className="hero-laptop"
          src="/art/laptop.png"
          alt="لقطة من منصة JudgeCraft داخل حاسوب محمول"
          width={1302}
          height={660}
          loading="eager"
          decoding="async"
          draggable={false}
        />
      </div>
      <div className="laptop-controls">
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={() => setMotion((value) => !value)}
          aria-pressed={motion}
          title={motion ? "وقف الحركة" : "شغّل الحركة"}
        >
          {motion ? "⏸ الحركة" : "▶ الحركة"}
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={reset} title="إرجاع للحالة الأصلية">
          ↺ إرجاع
        </button>
        <button type="button" className="btn btn-sm" onClick={() => zoomBy(-0.1)} aria-label="تصغير">
          −
        </button>
        <span className="laptop-zoom" dir="ltr" aria-live="polite">
          {scaleLabel}
        </span>
        <button type="button" className="btn btn-sm" onClick={() => zoomBy(0.1)} aria-label="تكبير">
          +
        </button>
      </div>
      <p className="laptop-hint">
        اسحب اللابتوب · اضغط عليه وكبّر بعجلة الماوس أو بإصبعين · دبل كليك أو Esc يرجّعه
      </p>
    </div>
  );
}
