"use client";

import type { ReactNode } from "react";

/** A submit button that asks before it sends, for destructive panel actions. */
export default function ConfirmSubmit({
  children,
  message,
  className = "btn btn-sm btn-ghost",
}: {
  children: ReactNode;
  message: string;
  className?: string;
}) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
