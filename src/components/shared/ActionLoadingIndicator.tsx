"use client";

import { M3eLoadingIndicator } from "@m3e/react/loading-indicator";

/** Compact decorative loader for buttons whose text already announces the pending action. */
export function ActionLoadingIndicator() {
  return (
    <M3eLoadingIndicator
      className="action-loading-indicator"
      aria-hidden="true"
    />
  );
}
