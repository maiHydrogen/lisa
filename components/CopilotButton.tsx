"use client";

import { Sparkles } from "lucide-react";
import { openCopilot } from "./copilotEvents";

/** The one way into the copilot panel. Ctrl/Cmd+K also toggles it. */
export function CopilotButton() {
  return (
    <button onClick={openCopilot} title="Ask Lisa (Ctrl+K)"
      className="flex items-center gap-2 rounded-xl bg-navy px-3.5 py-2 text-sm font-semibold text-white hover:bg-black">
      <Sparkles size={15} aria-hidden /> Ask Lisa
      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden />
    </button>
  );
}
