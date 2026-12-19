"use client";

/**
 * Something failed on the server: the page says so in Arabic and offers a way
 * back instead of Next's own English screen.
 */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container stack" style={{ gap: 14, padding: "56px 0", alignItems: "center", textAlign: "center" }}>
      <span className="chip chip-gold tiny">خطأ</span>
      <h1 className="h2" style={{ margin: 0 }}>
        حصلت مشكلة مؤقتة
      </h1>
      <p className="small muted" style={{ margin: 0, maxWidth: 460 }}>
        الصفحة مش قادرة تكمل دلوقتي. جرّب تاني، ولو المشكلة فضلت ارجع للرئيسية وكمّل من المسائل.
      </p>
      <div className="row" style={{ gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
        <button type="button" className="btn btn-gold btn-sm" onClick={() => reset()}>
          جرّب تاني
        </button>
        <a href="/" className="btn btn-sm btn-ghost">
          الرئيسية
        </a>
        <a href="/problems" className="btn btn-sm btn-ghost">
          المسائل
        </a>
      </div>
    </div>
  );
}
