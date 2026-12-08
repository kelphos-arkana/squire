import { useMemo, useState } from "react";

type ClassHitDice = { className: string; level: number; hitDie: string };
type LevelResult = { className: string; level: number; hitDie: string; rolls: number[]; hp: number };
export type HitPointResult = { method: "average" | "rolling"; constitutionModifier: number; levels: LevelResult[]; total: number };

const sides = (die: string) => Math.max(2, Number.parseInt(die.replace(/[^0-9]/g, ""), 10) || 8);
const roll = (die: string) => Math.floor(Math.random() * sides(die)) + 1;
const average = (die: string) => Math.ceil(sides(die) / 2) + 1;

export function HitPointSetup({ classes, constitutionScore, onChange }: {
  classes: ClassHitDice[];
  constitutionScore: number;
  onChange: (value: HitPointResult | undefined, confirmed: boolean) => void;
}) {
  const [method, setMethod] = useState<"average" | "rolling">("average");
  const [rolls, setRolls] = useState<Record<string, number[]>>({});
  const [confirmed, setConfirmed] = useState(false);
  const conMod = Math.floor((constitutionScore - 10) / 2);
  const levels = useMemo(() => {
    let characterLevel = 0;
    return classes.flatMap((entry) => Array.from({ length: entry.level }, (_, index) => {
      characterLevel += 1;
      const key = `${entry.className}:${index + 1}`;
      const isFirstLevel = characterLevel === 1;
      const dieRoll = rolls[key] ?? (isFirstLevel ? [sides(entry.hitDie)] : method === "rolling" ? [roll(entry.hitDie)] : [average(entry.hitDie)]);
      const dieValue = isFirstLevel ? sides(entry.hitDie) : dieRoll[0]!;
      return { className: entry.className, level: index + 1, hitDie: entry.hitDie, rolls: isFirstLevel ? [sides(entry.hitDie)] : dieRoll, hp: Math.max(1, dieValue + conMod) };
    }));
  }, [classes, conMod, method, rolls]);
  const total = levels.reduce((sum, level) => sum + level.hp, 0);
  const publish = (nextMethod = method, nextRolls = rolls, done = false) => {
    setMethod(nextMethod);
    setRolls(nextRolls);
    setConfirmed(done);
    const updated = levels.map((entry) => {
      const key = `${entry.className}:${entry.level}`;
      const isFirst = levels.findIndex((x) => x.className === entry.className && x.level === entry.level) === 0;
      const dieValue = isFirst ? sides(entry.hitDie) : (nextRolls[key]?.[0] ?? (nextMethod === "rolling" ? roll(entry.hitDie) : average(entry.hitDie)));
      return { ...entry, rolls: isFirst ? [sides(entry.hitDie)] : [dieValue], hp: Math.max(1, dieValue + conMod) };
    });
    onChange({ method: nextMethod, constitutionModifier: conMod, levels: updated, total: updated.reduce((sum, x) => sum + x.hp, 0) }, done);
  };
  const rerollAll = () => {
    const next: Record<string, number[]> = {};
    let characterLevel = 0;
    classes.forEach((entry) => Array.from({ length: entry.level }, (_, index) => {
      characterLevel += 1;
      if (characterLevel > 1) next[`${entry.className}:${index + 1}`] = [roll(entry.hitDie)];
    }));
    setRolls(next);
    setConfirmed(false);
    const updated = levels.map((entry) => {
      const key = `${entry.className}:${entry.level}`;
      const isFirst = levels.indexOf(entry) === 0;
      const value = isFirst ? sides(entry.hitDie) : next[key]?.[0] ?? average(entry.hitDie);
      return { ...entry, rolls: [value], hp: Math.max(1, value + conMod) };
    });
    onChange({ method: "rolling", constitutionModifier: conMod, levels: updated, total: updated.reduce((sum, x) => sum + x.hp, 0) }, false);
  };
  const currentTotal = levels.reduce((sum, x) => sum + x.hp, 0);

  return <section className="flex flex-col gap-3">
    <div><h3 className="font-display text-xl font-bold">Hit points</h3>
      <p className="text-sm text-muted-foreground">Your first character level uses the maximum hit die. Every later class level uses its class hit die plus your Constitution modifier.</p></div>
    <label className="flex flex-col gap-1 text-sm font-semibold">Hit point method
      <select className="squire-input" value={method} onChange={(e) => { setMethod(e.target.value as "average" | "rolling"); setConfirmed(false); setRolls({}); onChange(undefined, false); }}>
        <option value="average">Use average</option><option value="rolling">Roll hit dice</option>
      </select>
    </label>
    <p className="text-sm">Constitution score: <strong>{constitutionScore}</strong> (modifier {conMod >= 0 ? "+" : ""}{conMod})</p>
    {method === "rolling" && <button type="button" className="squire-btn self-start" onClick={rerollAll}>Roll all hit dice again</button>}
    <div className="flex flex-col gap-2">
      {levels.map((entry, index) => <div key={index} className="flex items-center justify-between gap-3 border-b border-border py-2 text-sm">
        <div><strong>{entry.className} {entry.level}</strong><div className="text-muted-foreground">{index === 0 ? "Maximum" : method === "average" ? "Average" : "Rolled"} {entry.hitDie}: {entry.rolls[0]}</div></div>
        <strong>{entry.hp} HP</strong>
      </div>)}
    </div>
    <div className="border border-foreground p-3 flex items-center justify-between"><strong>Total hit points</strong><strong className="text-xl">{currentTotal}</strong></div>
    <button type="button" className="squire-btn squire-btn-primary" onClick={() => publish(method, rolls, true)}>Confirm hit points</button>
  </section>;
}
