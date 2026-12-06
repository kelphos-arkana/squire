import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Character } from "@/lib/character";
import { initializeStatistics, prepareStatisticsChange, resolveOverrides, restoreAutomatic } from "@/lib/statistics";
import { StatisticsContext } from "./StatisticsContext";
import { CharacterSheet } from "./CharacterSheet";

export function ConnectedSheet({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const current = useMemo(() => initializeStatistics(character), [character]);
  const [pending, setPending] = useState<ReturnType<typeof prepareStatisticsChange> | null>(null);
  useEffect(() => {
    if (current.statistics?.pending) setPending({ next: current, ...current.statistics.pending });
  }, [current]);
  const change = (next: Character) => {
    const prepared = prepareStatisticsChange(current, next);
    if (prepared.affected.length) setPending(prepared);
    else onChange(prepared.next);
  };
  const resolve = (update: boolean) => {
    if (!pending) return;
    onChange(resolveOverrides(pending.next, pending.affected, update));
    setPending(null);
  };
  return <StatisticsContext.Provider value={{ character: current, reset: key => change(restoreAutomatic(current, key)) }}>
    <CharacterSheet character={current} onChange={change} />
    {pending && <Dialog open onOpenChange={open => { if (!open) resolve(false); }}>
      <DialogContent className="max-h-[85dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-none border-2 border-foreground [&>button:last-child]:size-11 [&>button:last-child]:right-1 [&>button:last-child]:top-1">
        <DialogTitle className="pr-10 font-display text-2xl">Keep your manual values?</DialogTitle>
        <DialogDescription>{pending.sources.join(", ")} changed. These manually modified values depend on it. Closing keeps your current values.</DialogDescription>
        <ul className="divide-y divide-border">
          {pending.affected.map(a => <li key={a.key} className="py-3"><strong>{a.label}</strong><p>Current: {a.current || "Empty"} · Calculated: {a.calculated ?? "Unavailable — needs configuration"}</p></li>)}
        </ul>
        <div className="flex flex-col gap-2">
          <Button className="squire-btn h-auto whitespace-normal" variant="outline" onClick={() => resolve(false)}>Keep my current values</Button>
          <Button className="squire-btn squire-btn-primary h-auto whitespace-normal" onClick={() => resolve(true)}>Update to calculated values</Button>
        </div>
      </DialogContent>
    </Dialog>}
  </StatisticsContext.Provider>;
}