/**
 * The artwork the original home page used, taken from the platform's own public
 * assets: the photographic bust of Socrates and the laptop render. Only the
 * layout is ours; the images are the owner's content.
 */

export function SocratesBust() {
  return (
    <img
      className="hero-bust"
      src="/art/statue-cut.png"
      alt="تمثال سقراط"
      width={232}
      height={200}
      loading="lazy"
      decoding="async"
    />
  );
}

export function HeroLaptop() {
  return (
    <img
      className="hero-laptop"
      src="/art/laptop.png"
      alt="لقطة من منصة JudgeCraft داخل حاسوب محمول"
      width={1302}
      height={660}
      loading="eager"
      decoding="async"
    />
  );
}

/** The laurel emblem beside the wordmark: two branches around a code glyph. */
export function HeroEmblem({ size = 62 }: { size?: number }) {
  const leaves = Array.from({ length: 9 });
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="شعار JudgeCraft" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="emblemGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f7e2a3" />
          <stop offset="50%" stopColor="#d9b45a" />
          <stop offset="100%" stopColor="#8a6a1e" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#emblemGold)" strokeWidth="2.6" strokeLinecap="round">
        <path d="M50 12 C26 18 14 36 16 58 C18 74 30 86 44 90" />
        <path d="M50 12 C74 18 86 36 84 58 C82 74 70 86 56 90" />
      </g>
      {leaves.map((_, index) => {
        const t = index / (leaves.length - 1);
        const y = 16 + t * 68;
        const spread = 30 * Math.sin(Math.PI * (0.25 + t * 0.6));
        return (
          <g key={index} fill="url(#emblemGold)">
            <ellipse cx={50 - spread - 4} cy={y} rx="6.4" ry="2.6" transform={`rotate(${-38 + t * 26} ${50 - spread - 4} ${y})`} />
            <ellipse cx={50 + spread + 4} cy={y} rx="6.4" ry="2.6" transform={`rotate(${38 - t * 26} ${50 + spread + 4} ${y})`} />
          </g>
        );
      })}
      <text
        x="50"
        y="60"
        textAnchor="middle"
        fontFamily="ui-monospace, Menlo, monospace"
        fontSize="26"
        fontWeight="700"
        fill="url(#emblemGold)"
      >
        {"</>"}
      </text>
    </svg>
  );
}

/** The gold laurel arc that sits over the bust, from the platform's own assets. */
export function LaurelArc({ className = "hero-laurel" }: { className?: string }) {
  return <img className={className} src="/art/laurel-arc.png" alt="" aria-hidden="true" width={900} height={900} />;
}
