import { useMemo, useState } from "react";

type ClassHitDice = { className: string; level: number; hitDie: string };
type LevelResult = { className: string; level: number; hitDie: string; rolls: number[]; hp: number };
export type HitPointResult = { method: "average" | "rolling"; constitutionModifier: number; levels: LevelResult[]; total: number };

const sides = (die: string) => Math.max(2, Number.parseInt(die.replace(/[^0-9]/g, ""), 10) || 8);
const roll = (die: string) => Math.floor(Math.random() * sides(die)) + 1;
const average = (die: string) => Math.ceil(sides(die) / 2) + 1;

export function HitPointSetup({ classes, constitutionScore, onChange, initialResult }: {
  classes: ClassHitDice[];
  constitutionScore: number;
  onChange: (value: HitPointResult | undefined, confirmed: boolean) => void;
  initialResult?: HitPointResult;
}) {
  const [method, setMethod] = useState<"average" | "rolling">(initialResult?.method ?? "average");
  const [rolls, setRolls] = useState<Record<string, number[]>>(() => Object.fromEntries((initialResult?.levels ?? []).filter((entry, index) => index > 0).map((entry) => [entry.className + ":" + entry.level, entry.rolls])));
  const [confirmed, setConfirmed] = useState(!!initialResult);
  const conMod = Math.floor((constitutionScore - 10) / 2);

  const levels = useMemo(() => {
    let characterLevel = 0;
    return classes.flatMap((entry) => Array.from({ length: Math.max(0, entry.level) }, (_, index) => {
      characterLevel += 1;
      const key = `${entry.className}:${index + 1}`;
      const firstLevel = characterLevel === 1;
      const dieValue = firstLevel ? sides(entry.hitDie) : (rolls[key]?.[0] ?? average(entry.hitDie));
      return {
        className: entry.className,
        level: index + 1,
        hitDie: entry.hitDie,
        rolls: [dieValue],
        hp: Math.max(1, dieValue + conMod),
      };
    }));
  }, [classes, conMod, rolls]);

  const allRolled = method === "average" || levels.slice(1).every((entry) => !!rolls[`${entry.className}:${entry.level}`]);
  const currentTotal = levels.reduce((sum, entry) => sum + entry.hp, 0);

  const rollAll = () => {
    const next: Record<string, number[]> = {};
    let characterLevel = 0;
    classes.forEach((entry) => {
      for (let index = 0; index < entry.level; index += 1) {
        characterLevel += 1;
        if (characterLevel > 1) next[`${entry.className}:${index + 1}`] = [roll(entry.hitDie)];
      }
    });
    setRolls(next);
    setConfirmed(false);
    onChange(undefined, false);
  };

  const confirm = () => {
    if (!allRolled || confirmed) return;
    const resultLevels = levels.map((entry, index) => {
      const key = `${entry.className}:${entry.level}`;
      const firstLevel = index === 0;
      const dieValue = firstLevel ? sides(entry.hitDie) : method === "rolling" ? (rolls[key]?.[0] ?? average(entry.hitDie)) : average(entry.hitDie);
      return {
        ...entry,
        rolls: [dieValue],
        hp: Math.max(1, dieValue + conMod),
      };
    });
    const result: HitPointResult = {
      method,
      constitutionModifier: conMod,
      levels: resultLevels,
      total: resultLevels.reduce((sum, entry) => sum + entry.hp, 0),
    };
    setConfirmed(true);
    onChange(result, true);
  };

  return <section className="flex flex-col gap-3">
    <div><h3 className="font-display text-xl font-bold">Hit points</h3>
      <p className="text-sm text-muted-foreground">Your first character level uses the maximum hit die. Every later class level uses its class hit die plus your Constitution modifier.</p></div>
    <label className="flex flex-col gap-1 text-sm font-semibold">Hit point method
      <select className="squire-input" value={method} onChange={(event) => {
        const nextMethod = event.target.value as "average" | "rolling";
        setMethod(nextMethod);
        setRolls({});
        setConfirmed(false);
        onChange(undefined, false);
      }}>
        <option value="average">Use average</option><option value="rolling">Roll hit dice</option>
      </select>
    </label>
    <p className="text-sm">Constitution score: <strong>{constitutionScore}</strong> (modifier {conMod >= 0 ? "+" : ""}{conMod})</p>
    {method === "rolling" && <button type="button" className="squire-btn self-start" onClick={rollAll}>Roll hit dice</button>}
    <div className="flex flex-col gap-2">
      {levels.map((entry, index) => <div key={`${entry.className}-${entry.level}`} className="flex items-center justify-between gap-3 border-b border-border py-2 text-sm">
        <div><strong>{entry.className} {entry.level}</strong><div className="text-muted-foreground">{index === 0 ? "Maximum" : method === "average" ? "Average" : rolls[`${entry.className}:${entry.level}`] ? "Rolled" : "Average preview"} {entry.hitDie}: {entry.rolls[0]}</div></div>
        <strong>{entry.hp} HP</strong>
      </div>)}
    </div>
    <div className="border border-foreground p-3 flex items-center justify-between"><strong>Total hit points</strong><strong className="text-xl">{currentTotal}</strong></div>
    <button type="button" className="squire-btn squire-btn-primary" disabled={!allRolled || confirmed} onClick={confirm}>{confirmed ? "Hit points confirmed" : "Confirm hit points"}</button>
  </section>;
}
