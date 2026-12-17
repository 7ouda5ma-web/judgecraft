import Link from "next/link";
import { allTopics, curriculumStats, listBoxes, listProblems, platformStats } from "@/lib/db";
import { SocratesBust } from "@/components/HeroArt";
import InteractiveLaptop from "@/components/InteractiveLaptop";
import { currentUser } from "@/lib/auth";
import { lastActivity, progressOverview } from "@/lib/progress";

export const dynamic = "force-dynamic";

const DIFFICULTY_LABEL: Record<string, string> = { easy: "سهل", medium: "متوسط", hard: "صعب" };

const PILLS = [
  {
    ar: "التحكيم الفوري",
    en: "Live Judge",
    desc: "بتكتب الحل وتشغّله على اختبارات المسألة في نفس الصفحة، والنتيجة بترجع لك فورًا.",
    why: "بتستخدمه عشان تتأكد إن كودك صح قبل ما تدخل مسابقة أو امتحان.",
  },
  {
    ar: "المدرب الذكي",
    en: "AI Coach",
    desc: "مساعد اسمه سقراط بيشرح الفكرة ويوجّهك من غير ما يديك الحل جاهز.",
    why: "بتستخدمه لما تقف في مسألة وعايز تفهم الغلط بدل ما تدوّر على حل.",
  },
  {
    ar: "خريطة نقاط الضعف",
    en: "Weakness Map",
    desc: "بتجمع أخطاءك على كل موضوع وتوريك أنهي نوع مسائل محتاج ترجع له.",
    why: "بتستخدمها عشان تعرف تذاكر إيه بالظبط بدل ما تراجع كل حاجة.",
  },
  {
    ar: "المواد المنهجية",
    en: "Curriculum",
    desc: "دروس ومسائل مرتبة في مسارات من الأساسيات لحد الخوارزميات المتقدمة.",
    why: "بتستخدمها عشان تمشي بترتيب واضح من أول مسألة لحد المستوى اللي بعده.",
  },
];

const BOOKS = [
  { title: "أساسيات البرمجة التأسيسية", sub: "Basics & OOP · Big O · Data Types · Vectors · Sets · Maps" },
  { title: "الخوارزميات والمهارات البرمجية", sub: "Arrays & Prefix Sum · Two Pointers · Sliding Window" },
  { title: "هيكل البيانات المتقدم", sub: "Complexity · Binary Search · Recursion · Iterative" },
  { title: "الرياضيات والبرمجة", sub: "Number Theory · Primes · GCD · Combinatorics" },
  { title: "البرمجة الديناميكية والرسوم البيانية", sub: "Greedy · DP · Graph Algorithms · Dijkstra" },
];


function ProductPreview() {
  return (
    <div className="preview-wrap">
      <span className="preview-tag tag-a">التحكيم الفوري<span>Live Judge</span></span>
      <span className="preview-tag tag-b">الذكاء الاصطناعي<span>AI Coach</span></span>
      <span className="preview-tag tag-c">خريطة نقاط الضعف<span>Weakness Map</span></span>
      <div className="preview-frame">
        <div className="preview-bar"><i /><i /><i /></div>
        <div className="preview-body">
          <div className="preview-panel">
            <h4>مساحة الحل</h4>
            <div className="preview-code">
              {"n = int(input())"}
              <br />
              {"a = list(map(int, input().split()))"}
              <br />
              <b>{"print(sum(a))"}</b>
            </div>
            <div className="preview-line w85" />
            <div className="preview-line w45" />
            <div style={{ marginTop: 8 }} className="preview-verdict">
              <span className="dot dot-ok" /> مقبول · 4/4 · 56 م.ث
            </div>
          </div>
          <div className="preview-panel">
            <h4>سقراط</h4>
            <div className="preview-line w70" />
            <div className="preview-line" />
            <div className="preview-line w45" />
            <div style={{ marginTop: 10 }}>
              <h4>خريطة الأخطاء</h4>
              <div className="preview-graph">
                <span className="preview-node">WA</span>
                <span className="preview-edge" />
                <span className="preview-node">TLE</span>
                <span className="preview-edge" />
                <span className="preview-node">RTE</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const user = await currentUser();
  const stats = platformStats();
  const topics = allTopics().slice(0, 8);
  const featured = listProblems().slice(0, 6);
  const boxes = listBoxes();
  const curriculum = curriculumStats();
  const resume = lastActivity(user?.id ?? null);
  const overview = progressOverview(user?.id ?? null);
  const RESUME_KIND: Record<string, string> = { material: "درس", quiz: "كويز", problem: "مسألة" };

  return (
    <div className="stack" style={{ gap: 30 }}>
      <section className="poster">
        <span className="glyph glyph-1">a₁x + b₁y = c₁</span>
        <span className="glyph glyph-2">π ≈ 3.14159</span>
        <span className="glyph glyph-3">f(x) = ∫ x² dx</span>
        <span className="glyph glyph-4">O(n log n)</span>
        <span className="glyph glyph-5">{"{ }"}</span>
        <span className="glyph glyph-6">{"// graph"}</span>

        <div className="poster-inner">
          <span className="poster-word">JudgeCraft</span>
          <div className="poster-tag">
            <span>منصة تدريب سقراط الذكي للبرمجة التنافسية</span>
            <span className="dot-sep" />
            <span>BATU ICPC</span>
          </div>
          <h1 className="poster-head">منظومة التدريب والتأهيل المتكاملة للمسابقات البرمجية</h1>
          <div className="poster-pills">
            {PILLS.map((pill) => (
              <div
                key={pill.en}
                className="pill"
                data-info-title={pill.ar}
                data-info-desc={pill.desc}
                data-info-why={pill.why}
              >
                <span className="pill-ar">{pill.ar}</span>
                <span className="pill-en">{pill.en}</span>
              </div>
            ))}
          </div>
          <div className="row" style={{ justifyContent: "center", marginTop: 6 }}>
            <Link href="/problems" className="btn btn-gold">
              ابدأ التدريب
            </Link>
            <Link href="/problems?difficulty=medium" className="btn btn-ghost">
              تحدّي متوسط
            </Link>
          </div>
          <InteractiveLaptop />
        </div>
        <SocratesBust />
      </section>

      {user && resume ? (
        <section className="card card-gold stack" style={{ gap: 10 }}>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <h2 className="h3" style={{ margin: 0 }}>
              كمّل من هنا
            </h2>
            <span className="spacer" />
            <span className="chip tiny">
              {overview.lessonsDone} درس خلصته · {overview.quizzesTaken} محاولة كويز · {overview.quizzesPassed} كويز ناجح
            </span>
          </div>
          <p className="small" style={{ margin: 0 }}>
            آخر حاجة وقفت عندها ({RESUME_KIND[resume.kind] ?? "صفحة"}): <b className="gold">{resume.label}</b>
          </p>
          <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            <Link href={resume.href} className="btn btn-gold btn-sm">
              كمّل من هنا
            </Link>
            <Link href="/weakness" className="btn btn-ghost btn-sm">
              خريطة أخطائي
            </Link>
            <Link href="/submissions" className="btn btn-ghost btn-sm">
              محاولاتي
            </Link>
            <Link href="/daily" className="btn btn-ghost btn-sm">
              تحدي اليوم
            </Link>
            <Link href="/badges" className="btn btn-ghost btn-sm">
              شاراتي
            </Link>
          </div>
        </section>
      ) : null}

      <section className="stat-row">
        <div className="stat">
          <div className="stat-num">{stats.problems}</div>
          <div className="stat-label">مسألة في المصحّح</div>
        </div>
        <div className="stat">
          <div className="stat-num">{stats.tests}</div>
          <div className="stat-label">اختبار آلي</div>
        </div>
        <div className="stat">
          <div className="stat-num">{curriculum.materials}</div>
          <div className="stat-label">مادة منهجية</div>
        </div>
        <div className="stat">
          <div className="stat-num">5</div>
          <div className="stat-label">Python · C++ · C · Java · JS</div>
        </div>
      </section>

      <section className="stack" style={{ gap: 12 }}>
        <div className="section-head">
          <h2 className="h2">لقطة من المنصة</h2>
          <span className="spacer" />
          <span className="tiny muted">هذه هي الواجهة الحقيقية، لا صورة</span>
        </div>
        <ProductPreview />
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

      <section className="tiles">
        <article className="tile">
          <div className="tile-num">01</div>
          <h3>تحكيم فوري حقيقي</h3>
          <p>
            كودك يُترجم ويُشغّل على كل اختبارات المسألة داخل بيئة معزولة، ويصدر الحكم في أقل من ثانية:
            مقبول، إجابة خطأ، تجاوز وقت، خطأ تشغيل، أو خطأ ترجمة.
          </p>
        </article>
        <article className="tile">
          <div className="tile-num">02</div>
          <h3>سقراط لا يعطيك الحل</h3>
          <p>
            يرى كودك ونتيجة إرسالك، ويسألك سؤالًا واحدًا في كل مرة حتى تكتشف الخطأ بنفسك. كل رد يمر على
            فلتر يمنع تسريب الكود أو الحل.
          </p>
        </article>
        <article className="tile">
          <div className="tile-num">03</div>
          <h3>بلا تسجيل للبدء</h3>
          <p>اقرأ المسائل وأرسل الحلول مباشرة. لا حساب ولا انتظار، والتصحيح يعمل من أول دقيقة.</p>
        </article>
      </section>

      <section className="stack" style={{ gap: 12 }}>
        <div className="section-head">
          <h2 className="h2">مسائل للبدء الآن</h2>
          <span className="spacer" />
          <Link href="/problems" className="btn btn-sm btn-ghost">
            كل المسائل
          </Link>
        </div>
        <div className="card" style={{ padding: 0 }}>
          <div className="problem-table">
            {featured.map((problem) => (
              <div key={problem.slug} className="problem-row">
                <span className="problem-num">#{problem.position + 1}</span>
                <div>
                  <Link href={`/problems/${problem.slug}`} className="problem-title">
                    {problem.title_ar}
                  </Link>
                  <div className="problem-topics">
                    {problem.topics.slice(0, 3).map((topic) => (
                      <span key={topic} className="chip tiny">
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
                <span className={`chip chip-${problem.difficulty}`}>{DIFFICULTY_LABEL[problem.difficulty]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2 className="h2">الموضوعات</h2>
        <div className="filter-group">
          {topics.map((topic) => (
            <Link key={topic.topic} href={`/problems?topic=${encodeURIComponent(topic.topic)}`} className="filter-chip">
              {topic.topic} · {topic.count}
            </Link>
          ))}
        </div>
      </section>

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
