"use client";

import { useState } from "react";

export interface ReorderItem {
  id: number;
  label: string;
  hint?: string;
}

/**
 * Reorders rows by dragging them, with arrow buttons as the keyboard-friendly
 * fallback. The new order is submitted to a server action as a comma list.
 */
export default function ReorderList({
  items,
  action,
  field,
}: {
  items: ReorderItem[];
  action: (form: FormData) => void | Promise<void>;
  field: string;
}) {
  const [order, setOrder] = useState(items);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    setOrder(next);
    setDirty(true);
  };

  return (
    <form action={action} className="stack" style={{ gap: 6 }}>
      <input type="hidden" name={field} value={order.map((row) => row.id).join(",")} />
      {order.map((row, index) => (
        <div
          key={row.id}
          className="admin-list-row"
          draggable
          onDragStart={() => setDragIndex(index)}
          onDragOver={(event) => event.preventDefault()}
          onDrop={() => {
            if (dragIndex !== null && dragIndex !== index) move(dragIndex, index);
            setDragIndex(null);
          }}
          style={{ cursor: "grab" }}
        >
          <span className="problem-num">{index + 1}</span>
          <span className="small">{row.label}</span>
          {row.hint ? <span className="tiny muted">{row.hint}</span> : null}
          <span className="spacer" />
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => move(index, index - 1)} aria-label="أعلى">↑</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => move(index, index + 1)} aria-label="أسفل">↓</button>
        </div>
      ))}
      <div className="row">
        <button type="submit" className="btn btn-gold btn-sm" disabled={!dirty}>حفظ الترتيب</button>
      </div>
    </form>
  );
}
