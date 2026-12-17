/**
 * The hero carousel: three real screenshots of the platform itself, turning on
 * their own in a loop. Pure CSS so it starts before React hydrates and keeps
 * moving without any JavaScript.
 */
const SHOTS = [
  { src: "/art/hero-shot-1.png", alt: "صفحة المسائل في JudgeCraft" },
  { src: "/art/hero-shot-2.png", alt: "صفحة مسألة فيها المحرر بخمس لغات والتحكيم" },
  { src: "/art/hero-shot-3.png", alt: "خريطة الأخطاء في JudgeCraft" },
];

export default function HeroShots() {
  return (
    <div className="hero-shots" role="img" aria-label="لقطات حقيقية من منصة JudgeCraft بتتبدل لوحدها">
      {SHOTS.map((shot, index) => (
        <img
          key={shot.src}
          src={shot.src}
          alt={shot.alt}
          width={1280}
          height={720}
          loading={index === 0 ? "eager" : "lazy"}
          decoding="async"
          style={{ animationDelay: `${index * 6}s` }}
        />
      ))}
      <span className="hero-shots-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}
