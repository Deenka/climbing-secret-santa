"use client";

import { useState, useSyncExternalStore } from "react";
import { inputClass, secondaryButton } from "@/components/ui";

const noSubscribe = () => () => {};

/** The invite link with a copy button. The site's address is only known in the browser. */
export function CopyInviteLink({ code }: { code: string }) {
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const [copied, setCopied] = useState(false);
  const url = `${origin}/s/${code}`;

  return (
    <div className="mt-3 flex gap-2">
      <input readOnly value={url} aria-label="Invite link" className={`${inputClass} mt-0 font-mono text-sm`} onFocus={(e) => e.target.select()} />
      <button
        type="button"
        className={`${secondaryButton} shrink-0`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            // Clipboard blocked: the link can still be selected and copied by hand.
          }
        }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
