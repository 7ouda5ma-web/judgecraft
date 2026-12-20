"use client";

import { useEffect, useState } from "react";

/**
 * «لقطة من المنصة»: الإطار نفسه بيتقلب زي صفحة كتاب (الحركة على CSS في globals.css)،
 * والصورة اللي جواه بتتبدل في نفس لحظة اللفة. كل ٣ لفات بتبدّل لوحة ألوان المنصة:
 * كحلي/ذهبي → أبيض/أخضر → حبري/فيروزي → رملي/طيني → ملكي/أزرق → ورقي/ذهبي، وبعدين تبدأ من الأول.
 */
const PALETTES = ["navy-gold", "white-green", "ink-teal", "sand-terracotta", "royal-ice", "paper-gold"];

const SHOTS = [
  { key: "1", alt: "صفحة المسائل" },
  { key: "2", alt: "صفحة مسألة مع المحرر والتحكيم" },
  { key: "3", alt: "خريطة الأخطاء" },
];

/** مدة اللفة الواحدة على CSS، ولحظة وصول الإطار لأقصى زاوية فيها. */
const CYCLE_MS = 12000;
const SWAP_AT_MS = 9800;

export default function PreviewFlip() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    let frame = 0;
    const tick = () => {
      const elapsed = performance.now() - start;
      const next = Math.floor((elapsed + (CYCLE_MS - SWAP_AT_MS)) / CYCLE_MS);
      setStep((current) => (current === next ? current : next));
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const shot = SHOTS[step % SHOTS.length];
  const palette = PALETTES[Math.floor(step / SHOTS.length) % PALETTES.length];
  const current = `${palette}-${shot.key}`;

  return (
    <div className="preview-wrap">
      <div className="preview-turn-frame">
        <div className="preview-frame">
          <div className="preview-bar">
            <i />
            <i />
            <i />
          </div>
          <div className="preview-shots">
            <div className="preview-clip">
              {PALETTES.flatMap((entry) =>
                SHOTS.map((item) => {
                  const id = `${entry}-${item.key}`;
                  const active = id === current;
                  // Only the shot on screen and the two after it are fetched:
                  // the rest are a frame away and would otherwise cost a
                  // megabyte and a half of images on the first paint.
                  const order = PALETTES.flatMap((palette) => SHOTS.map((shot) => `${palette}-${shot.key}`));
                  const index = order.indexOf(id);
                  const here = order.indexOf(current);
                  const distance = (index - here + order.length) % order.length;
                  if (distance > 2) {
                    return <img key={id} alt="" aria-hidden className="is-off" width={1000} height={563} />;
                  }
                  return (
                    <img
                      key={id}
                      src={`/art/preview/${id}.jpg`}
                      alt={active ? item.alt : ""}
                      aria-hidden={active ? undefined : true}
                      width={1000}
                      height={563}
                      decoding="async"
                      className={active ? "is-on" : undefined}
                    />
                  );
                }),
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
