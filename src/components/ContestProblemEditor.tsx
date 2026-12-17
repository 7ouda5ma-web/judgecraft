"use client";

import { useState } from "react";

export interface EditorRow {
  slug: string;
  title_ar: string;
  points: number;
}

/**
 * Orders a contest's problems by dragging and sets each problem's points.
 * The order and points are posted together as two comma-separated fields.
 */
export default function ContestProblemEditor({
  contestSlug,
  initial,
  action,
}: {
  contestSlug: string;
  initial: EditorRow[];
  action: (form: FormData) => void;
}) {
  const [rows, setRows] = useState<EditorRow[]>(initial);
  const [dragging, setDragging] = useState<number | null>(null);

  function move(from: number, to: number) {
    if (to < 0 || to >= rows.length || from === to) return;
    const next = [...rows];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setRows(next);
  }

  return (
    <form action={action} className="stack" style={{ gap: 8 }}>
      <input type="hidden" name="contest_slug" value={contestSlug} />
      <input type="hidden" name="order" value={rows.map((row) => row.slug).join(",")} />
      <input type="hidden" name="points" value={rows.map((row) => row.points).join(",")} />
      <p className="tiny muted" style={{ margin: 0 }}>
        اسحب الصف لتغيير الترتيب، أو استخدم السهمين. النقاط تُحفظ مع الترتيب.
      </p>
      {rows.map((row, index) => (
        <div
          key={row.slug}
          draggable
          onDragStart={() => setDragging(index)}
          onDragOver={(event) => event.preventDefault()}
          onDrop={() => {
            if (dragging !== null) move(dragging, index);
            setDragging(null);
          }}
          className="row"
          style={{
            gap: 10,
            padding: "8px 10px",
            border: "1px solid var(--line)",
            borderRadius: 10,
            cursor: "grab",
            opacity: dragging === index ? 0.5 : 1,
          }}
        >
          <span className="problem-num">{String.fromCharCode(65 + index)}</span>
          <span className="small" style={{ minWidth: 0, flex: 1 }}>
            {row.title_ar}
          </span>
          <span className="tiny muted mono">{row.slug}</span>
          <input
            className="input"
            type="number"
            min={1}
            max={1000}
            value={row.points}
            onChange={(event) => {
              const value = Number(event.target.value) || 0;
              setRows((prev) => prev.map((item, i) => (i === index ? { ...item, points: value } : item)));
            }}
            style={{ width: 90 }}
            aria-label={`نقاط ${row.title_ar}`}
          />
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => move(index, index - 1)} aria-label="لأعلى">
            ↑
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => move(index, index + 1)} aria-label="لأسفل">
            ↓
          </button>
        </div>
      ))}
      <div className="row">
        <button type="submit" className="btn btn-sm btn-gold">
          حفظ الترتيب والنقاط
        </button>
      </div>
    </form>
  );
}
