import Link from "next/link";
import { allTopics, curriculumStats, listBoxes, listProblems, platformStats } from "@/lib/db";
import { HeroEmblem, LaurelArc, SocratesBust } from "@/components/HeroArt";

export const dynamic = "force-dynamic";

const DIFFICULTY_LABEL: Record<string, string> = { easy: "سهل", medium: "متوسط", hard: "صعب" };

const ANNOS = [
  { ar: "التحكم الفوري", en: "Live Judge", cls: "anno-a" },
  { ar: "الذكاء الاصطناعي", en: "AI Coach", cls: "anno-b" },
  { ar: "خريطة نقاط الضعف", en: "Weakness Map", cls: "anno-c" },
  { ar: "المنصة الأصلية", en: "Live Demo", cls: "anno-d" },
];

const PILLS = [
  { ar: "التحكيم الفوري", en: "Live Judge" },
  { ar: "المدرب الذكي", en: "AI Coach" },
  { ar: "خريطة نقاط الضعف", en: "Weakness Map" },
  { ar: "المواد المنهجية", en: "Curriculum" },
];

const BOOKS = [
  { title: "أساسيات البرمجة التأسيسية", sub: "Basics & OOP · Big O · Data Types · Vectors · Sets · Maps" },
  { title: "الخوارزميات والمهارات البرمجية", sub: "Arrays & Prefix Sum · Two Pointers · Sliding Window" },
  { title: "هيكل البيانات المتقدم", sub: "Complexity · Binary Search · Recursion · Iterative" },
  { title: "الرياضيات والبرمجة", sub: "Number Theory · Primes · GCD · Combinatorics" },
  { title: "البرمجة الديناميكية والرسوم البيانية", sub: "Greedy · DP · Graph Algorithms · Dijkstra" },
];



export default function HomePage() {
  const stats = platformStats();
  const topics = allTopics().slice(0, 8);
  const featured = listProblems().slice(0, 6);
  const boxes = listBoxes();
  const curriculum = curriculumStats();

  return (
    <div className="stack" style={{ gap: 30 }}>
      <section className="poster">
        <span className="glyph glyph-1">a₁x + b₁y = c₁</span>
        <span className="glyph glyph-2">π ≈ 3.14159</span>
        <span className="glyph glyph-3">f(x) = ∫ x² dx</span>
        <span className="glyph glyph-4">O(n log n)</span>
        <span className="glyph glyph-5">{"{ }"}</span>
        <span className="glyph glyph-6">{"// graph"}</span>
        <span className="glyph glyph-7">{"</>"}</span>

        <div className="poster-inner">
          <div className="poster-brand">
            <HeroEmblem />
            <span className="poster-word">JudgeCraft</span>
          </div>
          <div className="poster-tag">
            <strong>BATU ICPC</strong>
            <span className="dot-sep" />
            <span>منصة تدريب سقراط الذكي للبرمجة التنافسية</span>
          </div>
          <h1 className="poster-pill">منظومة التدريب والتأهيل المتكاملة للمسابقات البرمجية</h1>

          <div className="poster-stage">
            <span className="poster-glow" aria-hidden="true" />
            <img
              className="poster-laptop"
              src="/art/laptop.png"
              alt="واجهة منصة JudgeCraft على حاسوب محمول"
              width={1302}
              height={660}
              decoding="async"
            />
            {ANNOS.map((anno) => (
              <div key={anno.cls} className={`hero-anno ${anno.cls}`}>
                <span className="anno-ar">{anno.ar}</span>
                <span className="anno-en">{anno.en}</span>
                <span className="anno-line" aria-hidden="true" />
              </div>
            ))}

            <div className="hero-bust-group">
              <LaurelArc />
              <SocratesBust />
            </div>
          </div>

          <div className="poster-anno-grid">
            {ANNOS.map((anno) => (
              <div key={anno.cls} className="hero-anno">
                <span className="anno-ar">{anno.ar}</span>
                <span className="anno-en">{anno.en}</span>
              </div>
            ))}
          </div>

          <div className="row" style={{ justifyContent: "center", marginTop: 10 }}>
            <Link href="/problems" className="btn btn-gold">
              ابدأ التدريب
            </Link>
            <Link href="/weakness" className="btn btn-ghost">
              خريطة أخطائي
            </Link>
          </div>
        </div>
      </section>


      

      <section className="stack" style={{ gap: 12 }}>
        <div className="section-head">
          <h2 className="h2">المواد والكتب المنهجية الخمسة</h2>
          <span className="spacer" />
          <span className="tiny muted">خمس مسارات مرتبة من الأساسيات إلى الرسوم البيانية</span>
        </div>
        <div className="shelf">
          {boxes.map((book, index) => (
            <article key={book.slug} className="book">
              <div className="book-cover">
                <img
                  src={`/art/book3d-${(index % 5) + 1}.png`}
                  alt=""
                  width={420}
                  height={534}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="book-body">
                <span className="book-tag">المادة {index + 1}</span>
                <span className="book-title">{book.title_ar}</span>
                <span className="book-sub">{book.subtitle_ar}</span>
                <span className="tiny muted">{book.material_count} مادة</span>
              </div>
              <Link href={`/boxes/${book.slug}`} className="book-link" aria-label={book.title_ar} />
            </article>
          ))}
        </div>
      </section>

      <p className="community-strip">BATU ICPC Community · جامعة برج العرب التكنولوجية · منصة JudgeCraft التعليمية</p>

      <p className="poster-footer">
        BATU ICPC Community
        <span className="dot-sep" />
        جامعة برج العرب التكنولوجية
        <span className="dot-sep" />
        منصة JudgeCraft
      </p>
    </div>
  );
}
