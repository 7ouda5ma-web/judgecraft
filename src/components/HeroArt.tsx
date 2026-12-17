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
