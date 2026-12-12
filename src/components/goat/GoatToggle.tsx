"use client";

import { setGoatHidden, useGoatHidden } from "@/components/goat/hidden";

/** Footer link to hide the goat or bring it back. */
export function GoatToggle() {
  const hidden = useGoatHidden();
  return (
    <button type="button" onClick={() => setGoatHidden(!hidden)} className="font-semibold text-dim hover:text-ink hover:underline">
      {hidden ? "🐐 Bring back the goat" : "🙈 Hide the goat"}
    </button>
  );
}
