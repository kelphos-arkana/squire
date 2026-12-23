import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { rollDice, type DiceResult } from "@/lib/actions";
import { uid, type Character, type Dnd5eSheet, type RollHistoryEntry } from "@/lib/character";
import { useAccessibilityAnnouncer } from "./AccessibilityAnnouncer";

const CONDITIONS = [
  { name: "Blinded", positive: false, effect: "A blinded creature can't see, automatically fails checks requiring sight, and attacks against it have advantage; its attacks have disadvantage." },
  { name: "Charmed", positive: false, effect: "A charmed creature can't attack its charmer or target it with harmful abilities or magical effects; the charmer has advantage on social checks against it." },
  { name: "Deafened", positive: false, effect: "A deafened creature can't hear and automatically fails checks requiring hearing." },
  { name: "Frightened", positive: false, effect: "A frightened creature has disadvantage on ability checks and attack rolls while the source of fear is within line of sight, and can't willingly move closer to it." },
  { name: "Grappled", positive: false, effect: "A grappled creature's speed becomes 0 and it can't benefit from bonuses to speed." },
  { name: "Incapacitated", positive: false, effect: "An incapacitated creature can't take actions or reactions." },
  { name: "Invisible", positive: true, effect: "An invisible creature is impossible to see without special senses or magic; attacks against it have disadvantage and its attacks have advantage." },
  { name: "Paralyzed", positive: false, effect: "A paralyzed creature is incapacitated, can't move or speak, automatically fails Strength and Dexterity saves, and attacks against it have advantage; hits from within 5 feet are critical hits." },
  { name: "Petrified", positive: false, effect: "A petrified creature is transformed, incapacitated, can't move or speak, has resistance to all damage, and automatically fails Strength and Dexterity saves." },
  { name: "Poisoned", positive: false, effect: "A poisoned creature has disadvantage on attack rolls and ability checks." },
  { name: "Prone", positive: false, effect: "A prone creature can only crawl unless it stands; its attacks have disadvantage, while attacks against it have advantage within 5 feet and disadvantage from farther away." },
  { name: "Restrained", positive: false, effect: "A restrained creature's speed is 0, attacks against it have advantage, its attacks have disadvantage, and it has disadvantage on Dexterity saves." },
  { name: "Stunned", positive: false, effect: "A stunned creature is incapacitated, can't move, can speak only falteringly, automatically fails Strength and Dexterity saves, and attacks against it have advantage." },
  { name: "Unconscious", positive: false, effect: "An unconscious creature is incapacitated, can't move or speak, drops held items, falls prone, automatically fails Strength and Dexterity saves, and attacks against it have advantage; hits from within 5 feet are critical hits." },
  { name: "Blessed", positive: true, effect: "Blessed is not a formal condition in the 2014 rules. Use this marker for a beneficial effect and consult the spell or feature description." },
  { name: "Hasted", positive: true, effect: "Haste grants doubled speed, +2 AC, advantage on Dexterity saves, and one additional limited action each turn. When it ends, the target can't move or take actions until after its next turn." },
  { name: "Shielded", positive: true, effect: "Shielded is not a formal condition in the 2014 rules. Use this marker for a beneficial effect and consult the source description." },
  { name: "Inspired", positive: true, effect: "Inspired is not a formal condition in the 2014 rules. Use this marker for a beneficial effect and consult the source description." },
] as const;

function modifier(value: string) { const n = Number.parseInt(value.replace(/\s/g, ""), 10); return Number.isFinite(n) ? n : 0; }

export function QuickRollButtons({ character, onChange, label, bonus }: { character: Character; onChange: (c: Character) => void; label: string; bonus: number }) {
  const announce = useAccessibilityAnnouncer();
  const [result, setResult] = useState<{ rolls: DiceResult[]; chosen: number; mode: RollHistoryEntry["mode"] } | null>(null);
  const [error, setError] = useState("");
  const roll = (mode: RollHistoryEntry["mode"] = "normal") => {
    try {
      setError("");
      const rolls = Array.from({ length: mode === "normal" ? 1 : 2 }, () => rollDice("d20", [String(bonus)]));
      const chosen = mode === "advantage"
        ? rolls.reduce((best, item, index) => item.total > rolls[best].total ? index : best, 0)
        : mode === "disadvantage"
          ? rolls.reduce((worst, item, index) => item.total < rolls[worst].total ? index : worst, 0)
          : 0;
      const selected = rolls[chosen];
      const faces = rolls.map(item => item.dice.reduce((sum, die) => sum + die.values.reduce((a, b) => a + b, 0), 0));
      const entry: RollHistoryEntry = { id: uid(), label, die: faces[chosen], modifier: selected.modifier, total: selected.total, mode, rolls: faces, timestamp: Date.now() };
      onChange({ ...character, sheet: { ...character.sheet, rollHistory: [entry, ...(character.sheet.rollHistory ?? [])].slice(0, 10) } });
      setResult({ rolls, chosen, mode });
      announce(label + ": " + selected.total + ".");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to roll this check.");
    }
  };
  const selected = result?.rolls[result.chosen];
  return <>
    <div className="mt-2 flex flex-wrap gap-2" aria-label={"Roll " + label}>
      <Button type="button" className="squire-btn min-h-11" onClick={() => roll()}>Roll</Button>
      <Button type="button" variant="outline" className="squire-btn min-h-11" onClick={() => roll("advantage")}>Adv.</Button>
      <Button type="button" variant="outline" className="squire-btn min-h-11" onClick={() => roll("disadvantage")}>Dis.</Button>
    </div>
    {error && <p role="alert" className="mt-2 text-sm font-semibold">{error}</p>}
    {result && selected && <Dialog open onOpenChange={open => { if (!open) setResult(null); }}>
      <DialogContent className="w-[calc(100%-1.5rem)] rounded-none border-2 border-foreground p-4 sm:p-6">
        <DialogTitle className="font-display text-2xl">{label}</DialogTitle>
        <div className="flex flex-col items-center gap-3 py-3">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{result.mode === "advantage" ? "Advantage" : result.mode === "disadvantage" ? "Disadvantage" : "Roll result"}</p>
          <div className="flex flex-wrap justify-center gap-3">
            {result.rolls.map((item, index) => <div key={index} className="flex flex-col items-center gap-1">
              <span className="flex size-20 items-center justify-center rounded-full border-2 border-foreground text-3xl font-bold tabular-nums">{item.dice[0]?.values[0]}</span>
              {result.rolls.length > 1 && <span className="text-xs font-semibold">{index === result.chosen ? "Kept" : "Discarded"}</span>}
            </div>)}
          </div>
          <p className="text-sm">Modifier: {selected.modifier >= 0 ? "+" : ""}{selected.modifier}</p>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Total</p>
          <p className="font-display text-5xl font-bold tabular-nums">{selected.total}</p>
          <p className="sr-only" role="status" aria-live="polite">{label}: {selected.total}.</p>
        </div>
        <Button type="button" className="squire-btn min-h-11 w-full" onClick={() => setResult(null)}>Close</Button>
      </DialogContent>
    </Dialog>}
  </>;
}

export function AdvancedCharacterTools({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const s = character.sheet;
  const announce = useAccessibilityAnnouncer();
  const [info, setInfo] = useState("");
  const [damage, setDamage] = useState("10");
  const [saveAbility, setSaveAbility] = useState<keyof Dnd5eSheet["saves"]>("con");
  const update = (patch: Partial<Dnd5eSheet>) => onChange({ ...character, sheet: { ...s, ...patch } });
  const active = s.activeConditions ?? [];
  const exhaustion = Math.max(0, Math.min(6, s.exhaustionLevel ?? 0));
  const toggleCondition = (name: string) => {
    const next = active.includes(name) ? active.filter(x => x !== name) : [...active, name];
    update({ activeConditions: next });
    announce(next.includes(name) ? `${name} added.` : `${name} removed.`);
  };
  const exhaustionEffects = [
    "Disadvantage on ability checks.",
    "Speed is halved.",
    "Disadvantage on attack rolls and saving throws.",
    "Hit point maximum is halved.",
    "Speed is reduced to 0.",
    "Death.",
  ];
  return <div className="mt-4 flex flex-col gap-4">
    <fieldset className="border border-border p-3"><legend className="px-1 font-display text-lg font-semibold">Altered conditions</legend>
      {(["Negative", "Positive"] as const).map(group => <details key={group} className="border-b border-border py-2" open={group === "Negative"}>
        <summary className="cursor-pointer py-2 font-semibold">{group} conditions</summary>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CONDITIONS.filter(c => c.positive === (group === "Positive")).map(c => <div key={c.name} className="flex items-center gap-2 border border-border p-2">
            <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2"><input type="checkbox" className="size-5" checked={active.includes(c.name)} onChange={() => toggleCondition(c.name)} /><span>{c.name}</span></label>
            <Button type="button" variant="outline" className="squire-btn min-h-11 min-w-11 px-3" aria-label={`Information about ${c.name}`} onClick={() => setInfo(info === c.name ? "" : c.name)}>i</Button>
            {info === c.name && <p className="basis-full text-sm text-muted-foreground">{c.effect}</p>}
          </div>)}
        </div>
      </details>)}
      <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">Active: {active.length ? active.join(", ") : "None"}.</p>
    </fieldset>
    <fieldset className="border border-border p-3"><legend className="px-1 font-display text-lg font-semibold">Exhaustion level</legend>
      <div className="grid grid-cols-6 gap-1">{[0,1,2,3,4,5,6].map(level => <Button key={level} type="button" variant={exhaustion === level ? "default" : "outline"} className="squire-btn min-h-12 px-1" aria-pressed={exhaustion === level} onClick={() => { update({ exhaustionLevel: level }); announce(`Exhaustion level ${level}.`); }}>{level}</Button>)}</div>
      {exhaustion > 0 && <ul className="mt-3 list-disc pl-5 text-sm">{exhaustionEffects.slice(0, exhaustion).map(effect => <li key={effect}>{effect}</li>)}</ul>}
      <p className="mt-2 text-xs text-muted-foreground">A long rest reduces exhaustion by 1 level, provided the character has also had food and drink (2014 rules). Level 6 is death.</p>
    </fieldset>
  </div>;
}

export function ConcentrationPanel({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const s = character.sheet;
  const announce = useAccessibilityAnnouncer();
  const [damage, setDamage] = useState("10");
  const [result, setResult] = useState<{ die: number; bonus: number; total: number; dc: number; kept: boolean } | null>(null);
  const update = (patch: Partial<Dnd5eSheet>) => onChange({ ...character, sheet: { ...s, ...patch } });
  const check = () => {
    try {
      const dc = Math.max(10, Math.floor(Math.max(0, Number(damage) || 0) / 2));
      const bonus = modifier(s.saves.con.value);
      const rolled = rollDice("d20", [String(bonus)]);
      const die = rolled.dice[0]?.values[0] ?? 0;
      const kept = rolled.total >= dc;
      setResult({ die, bonus: rolled.modifier, total: rolled.total, dc, kept });
      if (!kept) update({ concentrationSpell: "" });
      announce(`Constitution save ${rolled.total} against DC ${dc}. Concentration ${kept ? "maintained" : "lost"}.`);
    } catch (error) {
      announce(error instanceof Error ? error.message : "Could not roll the Constitution save.");
    }
  };
  return <>
    <fieldset className="border border-border p-3"><legend className="px-1 font-display text-lg font-semibold">Concentration</legend>
      {s.concentrationSpell ? <p className="mb-2" aria-live="polite">Maintaining: <strong>{s.concentrationSpell}</strong></p> : <p className="mb-2 text-sm text-muted-foreground">No active concentration.</p>}
      <label className="flex flex-col gap-1 text-sm font-semibold">Concentration spell<input className="squire-input" value={s.concentrationSpell ?? ""} onChange={e => update({ concentrationSpell: e.target.value })} placeholder="Spell name" /></label>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]"><label className="flex flex-col gap-1 text-sm">Damage received<input className="squire-input" inputMode="numeric" value={damage} onChange={e => setDamage(e.target.value)} /></label><Button type="button" className="squire-btn squire-btn-primary min-h-11 self-end" disabled={!s.concentrationSpell} onClick={check}>Roll CON save</Button></div>
      <Button type="button" variant="outline" className="squire-btn mt-2 min-h-11" disabled={!s.concentrationSpell} onClick={() => { update({ concentrationSpell: "" }); setResult(null); announce("Concentration ended."); }}>End concentration</Button>
      <p className="mt-2 text-xs text-muted-foreground">The save DC is 10 or half the damage taken, whichever is higher. Advantage, resistance and other modifiers are not automatically inferred.</p>
    </fieldset>
    {result && <Dialog open onOpenChange={open => { if (!open) setResult(null); }}>
      <DialogContent className="w-[calc(100%-1.5rem)] rounded-none border-2 border-foreground p-4 sm:p-6">
        <DialogTitle className="font-display text-2xl">Constitution saving throw</DialogTitle>
        <div className="flex flex-col items-center gap-3 py-3">
          <span className="flex size-20 items-center justify-center rounded-full border-2 border-foreground text-3xl font-bold tabular-nums">{result.die}</span>
          <p className="text-sm">Modifier: {result.bonus >= 0 ? "+" : ""}{result.bonus}</p>
          <p className="font-display text-5xl font-bold tabular-nums">{result.total}</p>
          <p className="text-sm font-semibold">DC {result.dc} · {result.kept ? "Concentration maintained" : "Concentration lost"}</p>
        </div>
        <Button type="button" className="squire-btn min-h-11 w-full" onClick={() => setResult(null)}>Close</Button>
      </DialogContent>
    </Dialog>}
  </>;
}

export function RecentRollsPanel({ character }: { character: Character }) {
  const rolls = character.sheet.rollHistory ?? [];
  return <fieldset className="border border-border p-3"><legend className="px-1 font-display text-lg font-semibold">Recent rolls</legend>
    {rolls.length ? <ol className="flex flex-col gap-2">{rolls.map(r => <li key={r.id} className="border-b border-border py-2 text-sm"><strong>{r.label}: {r.total}</strong><span className="block text-muted-foreground">d20 {r.rolls.join(" / ")} {r.mode} · modifier {r.modifier >= 0 ? "+" : ""}{r.modifier}</span></li>)}</ol> : <p className="text-sm text-muted-foreground">No recent rolls yet.</p>}
  </fieldset>;
}
