import { useId, useState } from "react";
import { Mic, Loader2, Ear } from "lucide-react";

export type VoiceState = "idle" | "listening" | "processing";
const LABELS: Record<VoiceState, string> = { idle: "A la orden!", listening: "Escuchando...", processing: "Un momento..." };

/**
 * Persistent voice assistant button. Voice recognition is NOT implemented yet:
 * the state machine and visuals are ready for a future integration via `onActivate`.
 */
export function VoiceButton() {
  const [state] = useState<VoiceState>("idle");
  const [notice, setNotice] = useState(false);
  const noticeId = useId();
  const Icon = state === "listening" ? Ear : state === "processing" ? Loader2 : Mic;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 bg-linear-to-t from-background via-background/95 to-transparent px-4 pb-4 pt-6">
      <div id={noticeId} hidden={!notice} role="group" aria-label="Voice command information" className="pointer-events-auto max-w-md border-2 border-foreground bg-card px-3 py-2 text-center text-base">
        <span role="status" aria-live="polite" aria-atomic="true">
          {notice ? "Voice commands are coming soon. Everything can be edited by hand." : ""}
        </span>
        <button type="button" className="ml-2 underline" aria-label="Close voice command information" onClick={() => setNotice(false)}>Close</button>
      </div>
      <button
        type="button"
        data-state={state}
        aria-label="Voice commands (not available yet)"
        aria-expanded={notice}
        aria-controls={noticeId}
        onClick={() => setNotice((n) => !n)}
        className="squire-voice pointer-events-auto flex min-h-20 w-full max-w-md items-center justify-center gap-3 font-display text-4xl font-bold sm:text-5xl"
      >
        <Icon aria-hidden className={`size-8 shrink-0 ${state === "processing" ? "motion-safe:animate-spin" : ""}`} />
        <span>{LABELS[state]}</span>
      </button>
    </div>
  );
}
