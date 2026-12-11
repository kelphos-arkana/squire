import { useMemo, useState } from "react";
import { ABILITIES, type AbilityKey } from "@/lib/character";

type Method = "manual" | "rolling" | "pointBuy" | "standardArray";
type Scores = Record<AbilityKey, number>;
type ChoiceBonus = { count: number; amount: number; exclude?: AbilityKey[] };
const keys = ABILITIES.map((a) => a.key);
const emptyScores = (value: number): Scores => Object.fromEntries(keys.map((k) => [k, value])) as Scores;
const costs: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const rollFourDropLowest = () => {
  const dice = Array.from({ length: 4 }, () => Math.floor(Math.random() * 6) + 1);
  return { dice, total: dice.reduce((sum, die) => sum + die, 0) - Math.min(...dice) };
};

export function AbilityScoreSetup({ fixedBonuses, choiceBonus, onChange, initialBase, initialMethod, initialRollTotals, initialChoices }: {
  fixedBonuses: Partial<Record<AbilityKey, number>>;
  choiceBonus?: ChoiceBonus;
  onChange: (base: Scores, choices: AbilityKey[], method: Method, confirmed?: boolean) => void;
  initialBase?: Partial<Record<AbilityKey, number>>;
  initialMethod?: Method;
  initialRollTotals?: number[];
  initialChoices?: AbilityKey[];
}) {
  const [method, setMethod] = useState<Method>(initialMethod ?? "standardArray");
  const [manual, setManual] = useState<Scores>(() => ({ ...emptyScores(10), ...initialBase }));
  const [rolls, setRolls] = useState(() => initialRollTotals?.length ? initialRollTotals.map((total) => ({ dice: [] as number[], total })) : Array.from({ length: 6 }, rollFourDropLowest));
  const [assignment, setAssignment] = useState<Partial<Record<AbilityKey, number>>>(() => {
    if (initialMethod !== "rolling" || !initialBase || !initialRollTotals) return {};
    const remaining = initialRollTotals.map((total, index) => ({ total, index }));
    const result: Partial<Record<AbilityKey, number>> = {};
    for (const key of keys) {
      const index = remaining.findIndex((roll) => roll.total === (initialBase[key] ?? -1));
      if (index >= 0) {
        result[key] = remaining[index].index;
        remaining.splice(index, 1);
      }
    }
    return result;
  });
  const [pointBuy, setPointBuy] = useState<Scores>(() => ({ ...emptyScores(8), ...(initialMethod === "pointBuy" ? initialBase : {}) }));
  const [standard, setStandard] = useState<Partial<Record<AbilityKey, number>>>(() => initialMethod === "standardArray" ? { ...initialBase } : {});
  const [choices, setChoices] = useState<AbilityKey[]>(initialChoices ?? []);
  const pointsSpent = Object.values(pointBuy).reduce((sum, score) => sum + (costs[score] ?? 99), 0);
  const base = useMemo(() => {
    if (method === "manual") return manual;
    if (method === "pointBuy") return pointBuy;
    if (method === "standardArray") return Object.fromEntries(keys.map((key) => [key, standard[key] ?? 8])) as Scores;
    return Object.fromEntries(keys.map((key) => [key, assignment[key] === undefined ? 8 : rolls[assignment[key]]!.total])) as Scores;
  }, [method, manual, pointBuy, standard, assignment, rolls]);
  const flexibleValid = !choiceBonus || (choices.length === choiceBonus.count && new Set(choices).size === choices.length);
  const valid = method === "rolling" ? keys.every((key) => assignment[key] !== undefined) && new Set(Object.values(assignment)).size === 6
    : method === "standardArray" ? keys.every((key) => standard[key] !== undefined) && new Set(Object.values(standard)).size === 6
    : method === "pointBuy" ? pointsSpent <= 27 : true;

  const publish = (nextBase = base, nextChoices = choices, confirmed = false) => onChange(nextBase, nextChoices, method, confirmed);
  const changeMethod = (value: Method) => { setMethod(value); setChoices([]); onChange(value === "manual" ? manual : value === "pointBuy" ? pointBuy : value === "standardArray" ? Object.fromEntries(keys.map((k) => [k, standard[k] ?? 8])) as Scores : emptyScores(8), [], value, false); };
  const updateChoice = (index: number, value: AbilityKey) => {
    const next = [...choices];
    next[index] = value;
    const clean = next.filter((v, i) => next.indexOf(v) === i);
    setChoices(clean);
    publish(base, clean);
  };
  const updateManual = (key: AbilityKey, value: string) => {
    const next = { ...manual, [key]: value === "" ? 0 : Number(value) };
    setManual(next); publish(next);
  };
  const updatePoint = (key: AbilityKey, value: number) => {
    const next = { ...pointBuy, [key]: value };
    const spend = Object.values(next).reduce((sum, score) => sum + (costs[score] ?? 99), 0);
    if (spend <= 27) { setPointBuy(next); publish(next); }
  };
  const updateStandard = (key: AbilityKey, value: string) => {
    const next = { ...standard };
    if (value === "") delete next[key]; else next[key] = Number(value);
    setStandard(next); publish(Object.fromEntries(keys.map((k) => [k, next[k] ?? 8])) as Scores);
  };
  const updateAssignment = (key: AbilityKey, value: string) => {
    const next = { ...assignment };
    if (value === "") delete next[key]; else next[key] = Number(value);
    setAssignment(next);
    publish(Object.fromEntries(keys.map((k) => [k, next[k] === undefined ? 8 : rolls[next[k]]!.total])) as Scores);
  };
  const reroll = () => {
    setRolls(Array.from({ length: 6 }, rollFourDropLowest));
    setAssignment({});
    onChange(emptyScores(8), []);
  };

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h3 className="font-display text-xl font-bold">Ability scores</h3>
        <p className="text-sm text-muted-foreground">Choose how to generate your six base scores. Racial bonuses are added afterward.</p>
      </div>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Generation method
        <select className="squire-input" value={method} onChange={(e) => changeMethod(e.target.value as Method)}>
          <option value="manual">Manual assignment</option>
          <option value="rolling">Roll 4d6, drop the lowest</option>
          <option value="pointBuy">Point buy (27 points)</option>
          <option value="standardArray">Standard array</option>
        </select>
      </label>

      {method === "manual" && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {ABILITIES.map((a) => <label key={a.key} className="flex flex-col gap-1 text-sm font-semibold">{a.label}
          <input className="squire-input" type="number" value={manual[a.key]} onChange={(e) => updateManual(a.key, e.target.value)} />
        </label>)}
      </div>}

      {method === "rolling" && <>
        <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">Six rolls (4d6, lowest die discarded)</p>
          <button type="button" className="squire-btn" onClick={reroll}>Reroll all</button></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {rolls.map((roll, i) => <div key={i} className="border border-foreground p-2 text-sm">
            <strong>Roll {i + 1}: {roll.total}</strong><div className="text-muted-foreground">{roll.dice.length ? "[" + roll.dice.join(", ") + "] – drop " + Math.min(...roll.dice) : "Assigned by voice"}</div>
          </div>)}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {ABILITIES.map((a) => <label key={a.key} className="flex flex-col gap-1 text-sm font-semibold">{a.label}
            <select className="squire-input" value={assignment[a.key] ?? ""} onChange={(e) => updateAssignment(a.key, e.target.value)}>
              <option value="">Choose a roll</option>
              {rolls.map((r, i) => <option key={i} value={i} disabled={Object.entries(assignment).some(([k, v]) => k !== a.key && v === i)}>Roll {i + 1} ({r.total})</option>)}
            </select>
          </label>)}
        </div>
      </>}

      {method === "pointBuy" && <>
        <div className="flex items-center justify-between"><strong role="status" aria-live="polite" aria-atomic="true">Points spent: {pointsSpent} / 27</strong><span className="text-sm text-muted-foreground">Scores 8–15</span></div>
        <div className="flex flex-col gap-2">
          {ABILITIES.map((a) => <div key={a.key} className="flex items-center justify-between gap-3 border-b border-border py-2">
            <strong>{a.label}</strong><div className="flex items-center gap-3">
              <button type="button" className="squire-btn" aria-label={`Decrease ${a.label} score (currently ${pointBuy[a.key]})`} disabled={pointBuy[a.key] <= 8} onClick={() => updatePoint(a.key, pointBuy[a.key] - 1)}>−</button>
              <strong className="min-w-5 text-center">{pointBuy[a.key]}</strong>
              <button type="button" className="squire-btn" aria-label={`Increase ${a.label} score (currently ${pointBuy[a.key]})`} disabled={pointBuy[a.key] >= 15 || pointsSpent >= 27} onClick={() => updatePoint(a.key, pointBuy[a.key] + 1)}>+</button>
            </div>
          </div>)}
        </div>
        <p className="text-xs text-muted-foreground">Cost: 8=0, 9=1, 10=2, 11=3, 12=4, 13=5, 14=7, 15=9.</p>
      </>}

      {method === "standardArray" && <>
        <p className="text-sm">Assign each value once: 15, 14, 13, 12, 10 and 8.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {ABILITIES.map((a) => <label key={a.key} className="flex flex-col gap-1 text-sm font-semibold">{a.label}
            <select className="squire-input" value={standard[a.key] ?? ""} onChange={(e) => updateStandard(a.key, e.target.value)}>
              <option value="">Choose score</option>
              {[15, 14, 13, 12, 10, 8].map((v) => <option key={v} value={v} disabled={Object.entries(standard).some(([k, n]) => k !== a.key && n === v)}>{v}</option>)}
            </select>
          </label>)}
        </div>
      </>}

      {choiceBonus && <>
        <div className="border border-foreground p-3">
          <strong>Flexible racial bonuses</strong>
          <p className="text-sm text-muted-foreground">Choose {choiceBonus.count} different abilities to receive +{choiceBonus.amount} each.</p>
          {Array.from({ length: choiceBonus.count }, (_, i) => <label key={i} className="mt-2 flex flex-col gap-1 text-sm font-semibold">Choice {i + 1}
            <select className="squire-input" value={choices[i] ?? ""} onChange={(e) => updateChoice(i, e.target.value as AbilityKey)}>
              <option value="">Choose an ability</option>
              {ABILITIES.filter((a) => !(choiceBonus.exclude ?? []).includes(a.key)).map((a) => <option key={a.key} value={a.key} disabled={choices.some((k, j) => j !== i && k === a.key)}>{a.label}</option>)}
            </select>
          </label>)}
        </div>
      </>}

      <div className="border border-foreground p-3">
        <strong>Score preview</strong>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {ABILITIES.map((a) => {
            const bonus = (fixedBonuses[a.key] ?? 0) + (choices.includes(a.key) ? (choiceBonus?.amount ?? 0) : 0);
            return <div key={a.key} className="text-sm"><span className="font-semibold">{a.short}:</span> {base[a.key]} + {bonus} = <strong>{base[a.key] + bonus}</strong></div>;
          })}
        </div>
      </div>
      {!valid && <p role="alert" className="text-sm font-semibold text-destructive">Complete each assignment and stay within the method's limits before continuing.</p>}
      {!flexibleValid && <p role="alert" className="text-sm font-semibold text-destructive">Complete all different flexible bonus choices.</p>}
      <button type="button" className="squire-btn squire-btn-primary" disabled={!valid || !flexibleValid} onClick={() => publish(base, choices, true)}>Confirm ability scores</button>
    </section>
  );
}
