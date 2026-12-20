"use client";

import Link from "next/link";
import { useState } from "react";

export interface TopicChip {
  topic: string;
  label: string;
  count: number;
}

/**
 * The topic filter, folded.
 *
 * The bank carries around sixty topics. Printed in full they take over the page
 * and push the results off a phone screen, so the first few are shown and the
 * rest sit behind one button.
 */
const FIRST_SCREEN = 12;

export default function TopicFilter({
  items,
  active,
  q,
  difficulty,
}: {
  items: TopicChip[];
  active: string;
  q?: string;
  difficulty?: string;
}) {
  const activeIndex = items.findIndex((item) => item.topic === active);
  const [expanded, setExpanded] = useState(false);
  const open = expanded || activeIndex >= FIRST_SCREEN;
  const shown = open ? items : items.slice(0, FIRST_SCREEN);

  const href = (topic?: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (difficulty) params.set("difficulty", difficulty);
    if (topic) params.set("topic", topic);
    const query = params.toString();
    return query ? `/problems?${query}` : "/problems";
  };

  return (
    <div className="filter-group topic-filter">
      <Link href={href()} className="filter-chip" data-on={!active}>
        الكل
      </Link>
      {shown.map((item) => (
        <Link
          key={item.topic}
          href={href(item.topic)}
          className="filter-chip"
          data-on={active === item.topic}
        >
          {item.label} · {item.count}
        </Link>
      ))}
      {items.length > FIRST_SCREEN ? (
        <button type="button" className="filter-chip filter-more" onClick={() => setExpanded((value) => !value)}>
          {open ? "أقل" : `كل المواضيع (${items.length})`}
        </button>
      ) : null}
    </div>
  );
}
