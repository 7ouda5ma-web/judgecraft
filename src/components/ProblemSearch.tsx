"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * The search box on the problems page.
 *
 * Typing filters the list as you go: the query goes to the server after a short
 * pause, so the page never reloads on every key and a phone keyboard does not
 * feel like it is fighting the page. Enter and the button submit immediately,
 * and with JavaScript off the form still works as a plain GET.
 */
export default function ProblemSearch({
  q,
  difficulty,
  topic,
}: {
  q: string;
  difficulty: string;
  topic: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(q);
  const timer = useRef<number | undefined>(undefined);
  const last = useRef(q);

  useEffect(() => {
    setValue(q);
    last.current = q;
  }, [q]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const go = (text: string) => {
    const params = new URLSearchParams();
    const trimmed = text.trim();
    if (trimmed) params.set("q", trimmed);
    if (difficulty) params.set("difficulty", difficulty);
    if (topic) params.set("topic", topic);
    const query = params.toString();
    last.current = text;
    router.push(query ? `/problems?${query}` : "/problems");
  };

  const change = (text: string) => {
    setValue(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (text !== last.current) go(text);
    }, 300);
  };

  return (
    <form
      action="/problems"
      method="get"
      className="row search-row"
      style={{ gap: 8 }}
      onSubmit={(event) => {
        event.preventDefault();
        window.clearTimeout(timer.current);
        go(value);
      }}
    >
      <input
        className="search-input"
        type="search"
        name="q"
        value={value}
        onChange={(event) => change(event.target.value)}
        placeholder="ابحث بالاسم أو الموضوع: ماث، مصفوفات، dp…"
        aria-label="ابحث في المسائل"
        style={{ flex: 1, minWidth: 0 }}
      />
      {difficulty ? <input type="hidden" name="difficulty" value={difficulty} /> : null}
      {topic ? <input type="hidden" name="topic" value={topic} /> : null}
      <button className="btn btn-gold" type="submit">
        بحث
      </button>
    </form>
  );
}
