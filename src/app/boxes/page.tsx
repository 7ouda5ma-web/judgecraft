import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { collectionJsonLd, pageMeta } from "@/lib/seo";
import Link from "next/link";
import { listBoxes } from "@/lib/db";
import { tidyText } from "@/lib/text";
import { renderMarkdown } from "@/lib/markdown";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: 'المحتويات — JudgeCraft',
  description: 'الصناديق المنهجية الخمسة: أساسيات البرمجة، الحلقات والدوال، البادئات والبحث الثنائي، الأمن السيبراني، والمسارات.',
  path: '/boxes',
});

export default function BoxesPage() {
  const boxes = listBoxes();
  return (
    <>
      <JsonLd data={collectionJsonLd({ name: "المواد والكتب المنهجية — JudgeCraft", description: "خمس مسارات مرتبة من الأساسيات إلى الرسوم البيانية.", path: "/boxes" })} />
      <div className="stack" style={{ gap: 20 }}>
      <div className="section-head">
        <h1 className="h2">المواد والكتب المنهجية</h1>
        <span className="chip chip-gold">{boxes.length} مواد</span>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        خمس مسارات مرتبة من الأساسيات إلى الرسوم البيانية. كل مادة تحتوي دروسها وصفحاتها ومسائلها بالترتيب.
      </p>

      <div className="stack" style={{ gap: 14 }}>
        {boxes.map((box, index) => (
          <article key={box.slug} className="card stack" style={{ gap: 8 }}>
            <div className="row">
              <span className="book-tag">المادة {index + 1}</span>
              <h2 className="h3" style={{ margin: 0 }}>
                <Link href={`/boxes/${box.slug}`} className="gold">
                  {tidyText(box.title_ar)}
                </Link>
              </h2>
              <span className="spacer" />
              <span className="chip tiny">{box.material_count} مادة</span>
            </div>
            {box.subtitle_ar ? <p className="tiny muted mono" style={{ margin: 0 }}>{tidyText(box.subtitle_ar)}</p> : null}
            {box.description_ar ? (
              <div className="statement small" dangerouslySetInnerHTML={{ __html: renderMarkdown(box.description_ar) }} />
            ) : null}
            <div className="row">
              <Link href={`/boxes/${box.slug}`} className="btn btn-sm btn-gold">
                افتح المادة
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
      </>
  );
}
