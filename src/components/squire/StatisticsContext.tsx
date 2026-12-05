import { createContext, useContext } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Character } from "@/lib/character";

export const StatisticsContext = createContext<{ character: Character; reset: (key: string) => void } | null>(null);
export function DerivedControls({ statKey, label }: { statKey: string; label: string }) {
  const context = useContext(StatisticsContext);
  const state = context?.character.statistics?.values[statKey];
  if (!context || !state) return null;
  return <div className="flex min-w-0 flex-wrap items-center gap-1 text-sm text-muted-foreground">
    <span title={state.sources.join(", ")}>{state.mode === "manual" ? "Manual" : state.calculated === null ? "Auto · needs configuration" : "Auto"}</span>
    {state.mode === "manual" && <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11" title={`Recalculate ${label}${state.calculated === null ? " when sources are complete" : `: ${state.calculated}`}`} aria-label={`Recalculate ${label}`} disabled={state.calculated === null} onClick={() => context.reset(statKey)}><RotateCcw aria-hidden /></Button>}
  </div>;
}