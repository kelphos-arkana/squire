import { useState } from "react";
import { Dices, X, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { needsAttack, needsSave, rollDice, type Action, type DiceResult } from "@/lib/actions";
import { applyGreatWeaponFighting } from "@/lib/class-choice-rules";
import { useAppLanguage } from "@/lib/app-language";

export function ActionDialog({
  action,
  spell,
  onClose,
  damageAbilityModifier = "",
  canAttack,
  onAttackRoll,
  attackBonus = 0,
  damageBonus = 0,
  rerollDamageOnesAndTwos = false,
}: {
  action: Action;
  spell: boolean;
  onClose: () => void;
  damageAbilityModifier?: string;
  canAttack?: () => string | null;
  onAttackRoll?: () => void;
  attackBonus?: number;
  damageBonus?: number;
  rerollDamageOnesAndTwos?: boolean;
}) {
  const { language } = useAppLanguage();
  const es = language === "es-MX";
  const [attack, setAttack] = useState<DiceResult | null>(null);
  const [attackRolls, setAttackRolls] = useState<DiceResult[]>([]);
  const [chosenAttack, setChosenAttack] = useState(0);
  const [attackMode, setAttackMode] = useState<"normal" | "advantage" | "disadvantage">("normal");
  const [damageResults, setDamageResults] = useState<{ result: DiceResult; damageType: string }[]>([]);
  const [error, setError] = useState("");
  const attackRequired = needsAttack(action);
  const hasDamage = !!action.damage.trim();

  const executeAttack = (mode: "normal" | "advantage" | "disadvantage") => {
    setError("");
    const blocked = canAttack?.();
    if (blocked) { setError(blocked); return; }
    try {
      const count = mode === "normal" ? 1 : 2;
      const rolls = Array.from({ length: count }, () => rollDice(action.attackDie, [action.bonus, action.attackModifier, attackBonus ? String(attackBonus) : ""]));
      const faceValues = rolls.map(sumFaces);
      const chosen = mode === "advantage"
        ? faceValues.indexOf(Math.max(...faceValues))
        : mode === "disadvantage"
          ? faceValues.indexOf(Math.min(...faceValues))
          : 0;
      setAttackRolls(rolls);
      setChosenAttack(chosen);
      setAttackMode(mode);
      setAttack(rolls[chosen] ?? null);
      setDamageResults([]);
      onAttackRoll?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to roll these dice.");
    }
  };

  const applyWeaponDamageRules = (result: DiceResult): DiceResult => {
    if (!rerollDamageOnesAndTwos) return result;
    const dice = result.dice.map((die) => {
      const sides = Number(/d(\d+)/i.exec(die.notation)?.[1] ?? 0);
      if (!sides) return die;
      return { ...die, values: applyGreatWeaponFighting(die.values, () => rollDice("d" + sides).total, sides) };
    });
    const total = dice.reduce((sum, die) => sum + die.values.reduce((subtotal, value) => subtotal + value, 0), 0) + result.modifier;
    return { ...result, dice, total };
  };

  const executeDamage = () => {
    setError("");
    try {
      const bonus = damageBonus ? String(damageBonus) : "";
      if (action.damageParts?.length) {
        const results = action.damageParts.map((part, index) => ({
          // Great Weapon Fighting applies to the weapon's damage dice, not separate bonus damage.
          result: index === 0
            ? applyWeaponDamageRules(rollDice(part.damage, [action.damageModifier, damageAbilityModifier, bonus]))
            : rollDice(part.damage),
          damageType: part.damageType,
        }));
        setDamageResults(results);
      } else {
        setDamageResults([{ result: applyWeaponDamageRules(rollDice(action.damage, [action.damageModifier, damageAbilityModifier, bonus])), damageType: action.damageType }]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to roll these dice.");
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[85dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-none border-2 border-foreground p-4 sm:p-6 [&>button:last-child]:size-11 [&>button:last-child]:right-1 [&>button:last-child]:top-1">
        <DialogTitle className="pr-10 text-center font-display text-2xl tracking-normal break-words">
          {action.name || (spell ? "Spell" : "Combat action")}
        </DialogTitle>

        {(needsSave(action) || action.effects) && (
          <div className="flex flex-col gap-2 text-sm">
            {needsSave(action) && (
              <p>
                <strong>Saving throw:</strong> {action.saveAbility || "Not specified"} · <strong>DC:</strong> {action.saveDC || "—"}
              </p>
            )}
            {action.effects && <p className="whitespace-pre-wrap">{action.effects}</p>}
          </div>
        )}

        {attackRequired && (
          <section className="flex flex-col items-center gap-4 py-2">
            {attack && <AttackResult result={attack} rolls={attackRolls} chosenIndex={chosenAttack} mode={attackMode} />}
            <Button
              className="squire-btn squire-btn-primary h-auto min-h-14 w-full whitespace-normal text-lg"
              aria-label={`${attack ? "Roll attack again" : "Roll attack"} with ${action.name || (spell ? "spell" : "combat action")}`}
              onClick={() => executeAttack("normal")}
            >
              <Dices aria-hidden />
              {attack ? "Roll for attack" : "Attack roll"}
            </Button>
            <div className="grid w-full grid-cols-2 gap-2">
              <Button variant="outline" className="squire-btn h-auto min-h-11 w-full whitespace-normal px-2 text-sm" aria-label={`Roll ${action.name || "attack"} with advantage`} onClick={() => executeAttack("advantage")}>
                Roll Advantage
              </Button>
              <Button variant="outline" className="squire-btn h-auto min-h-11 w-full whitespace-normal px-2 text-sm" aria-label={`Roll ${action.name || "attack"} with disadvantage`} onClick={() => executeAttack("disadvantage")}>
                Roll Disadvantage
              </Button>
            </div>
          </section>
        )}

        {hasDamage && (!attackRequired || attack) && (
          <section className="flex flex-col items-center gap-3 border-t border-border pt-4">
            {damageResults.map((part, index) => <DamageResult key={index} result={part.result} damageType={part.damageType} />)}
            <Button
              className="squire-btn squire-btn-primary h-auto min-h-14 w-full whitespace-normal text-lg"
              aria-label={`Roll ${damageTypeLabel(action.damageType)} for ${action.name || (spell ? "spell" : "attack")}`}
              onClick={executeDamage}
            >
              <Dices aria-hidden />
              Roll for damage
            </Button>
          </section>
        )}

        {error && <p role="alert" className="font-semibold">{error}</p>}
        <Button variant="outline" className="squire-btn h-auto w-full" aria-label={`Close ${action.name || (spell ? "spell" : "combat action")} results`} onClick={onClose}>
          <X aria-hidden />
          Close
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function damageTypeLabel(value: string) { return value ? value : "damage"; }

function AttackResult({ result, rolls, chosenIndex, mode }: { result: DiceResult; rolls: DiceResult[]; chosenIndex: number; mode: "normal" | "advantage" | "disadvantage" }) {
  const sides = getSides(result.dice[0]?.notation || "d20");

  return (
    <>
    <div className="flex w-full flex-col items-center gap-3 py-2">
      <div className="flex flex-wrap items-center justify-center gap-3">
        {rolls.map((roll, index) => (
          <div key={index} className="flex flex-col items-center gap-1">
            <DieFace sides={sides} value={sumFaces(roll)} language={es ? "es" : "en"} />
            {rolls.length > 1 && <span className={`text-xs font-semibold ${index === chosenIndex ? "text-foreground" : "text-muted-foreground"}`}>{index === chosenIndex ? "Kept" : "Discarded"}</span>}
          </div>
        ))}
      </div>
      {mode !== "normal" && <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{mode === "advantage" ? "Advantage" : "Disadvantage"}</p>}
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Total</p>
        <p className="font-display text-4xl font-bold tabular-nums">{result.total}</p>
      </div>
      <RollBreakdown result={result} additionalRolls={rolls.length > 1 ? rolls.filter((_, index) => index !== chosenIndex) : []} />
    </div>
    <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {mode === "advantage" ? "Attack with advantage" : mode === "disadvantage" ? "Attack with disadvantage" : "Attack"} result: {result.total}.
    </p>
    </>
  );
}

function DamageResult({ result, damageType }: { result: DiceResult; damageType: string }) {
  const diceSides = [...new Set(result.dice.map((die) => getSides(die.notation)))];

  return (
    <>
    <div className="flex w-full flex-col items-center gap-2 py-2 text-center">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {diceSides.map((sides) => (
          <DieFace key={sides} sides={sides} value={sumFaces(result)} compact language={es ? "es" : "en"} />
        ))}
      </div>
      <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{damageType.toLowerCase().includes("healing") ? "Healing" : damageType.toLowerCase() === "hit points affected" ? "Hit points affected" : "Damage"}</p>
      <p className="font-display text-4xl font-bold tabular-nums">
        {result.total}{damageType ? ` ${damageType}` : ""}
      </p>
      <RollBreakdown result={result} />
    </div>
    <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {damageType.toLowerCase().includes("healing") ? "Healing" : "Damage"} result: {result.total} {damageType}.
    </p>
    </>
  );
}

function DieFace({ sides, value, compact = false, language }: { sides: number; value: number; compact?: boolean; language: "en" | "es" }) {
  const points = getDiePoints(sides);
  return (
    <div
      className={`relative flex items-center justify-center ${compact ? "size-20" : "size-36"}`}
      role="img"
      aria-label={language === "es" ? `Dado de ${sides} caras, resultado ${value}` : `${sides}-sided die, result ${value}`}
    >
      <svg viewBox="0 0 120 120" className="absolute inset-0 size-full drop-shadow-md" aria-hidden="true">
        <polygon points={points} fill="hsl(var(--card))" stroke="hsl(var(--foreground))" strokeWidth="4" strokeLinejoin="round" />
        {sides === 20 ? (
          <>
            <path d="M60 9 L60 111 M13 42 L107 42 M13 78 L107 78 M13 42 L60 9 L107 42 L60 78 Z M13 78 L60 111 L107 78" fill="none" stroke="hsl(var(--foreground))" strokeOpacity=".32" strokeWidth="2" />
          </>
        ) : (
          <path d="M60 12 L60 108 M12 60 L108 60" fill="none" stroke="hsl(var(--foreground))" strokeOpacity=".25" strokeWidth="2" />
        )}
      </svg>
      <span className={`relative z-10 font-display font-bold tabular-nums ${compact ? "text-2xl" : "text-5xl"}`}>{value}</span>
    </div>
  );
}

function getDiePoints(sides: number) {
  if (sides === 4) return "60,8 112,104 8,104";
  if (sides === 6) return "25,8 95,8 112,25 112,95 95,112 25,112 8,95 8,25";
  if (sides === 8) return "60,7 110,60 60,113 10,60";
  if (sides === 10) return "60,5 105,42 88,108 32,108 15,42";
  if (sides === 12) return "60,6 100,28 112,76 82,110 38,110 8,76 20,28";
  return "60,5 105,20 115,60 105,100 60,115 15,100 5,60 15,20";
}

function getSides(notation: string) {
  const match = notation.match(/d(\d+)/i);
  return match ? Number(match[1]) : 20;
}

function sumFaces(result: DiceResult) {
  return result.dice.reduce((sum, die) => sum + die.values.reduce((a, b) => a + b, 0), 0);
}

function RollBreakdown({ result, additionalRolls = [] }: { result: DiceResult; additionalRolls?: DiceResult[] }) {
  return (
    <details className="w-full rounded-md border border-border text-left text-sm">
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 font-semibold [&::-webkit-details-marker]:hidden">
        <span>Show roll breakdown</span>
        <ChevronDown aria-hidden className="size-4 shrink-0" />
      </summary>
      <div className="flex flex-col gap-2 border-t border-border px-3 py-3">
        {additionalRolls.map((roll, rollIndex) => <div key={`discarded-${rollIndex}`} className="flex justify-between gap-3"><span className="text-muted-foreground">Discarded d20</span><span className="font-medium tabular-nums">{sumFaces(roll)}</span></div>)}
        {result.dice.map((die, index) => (
          <div key={`${die.notation}-${index}`} className="flex justify-between gap-3">
            <span className="text-muted-foreground">{die.notation}</span>
            <span className="font-medium tabular-nums">{die.values.join(" + ")}</span>
          </div>
        ))}
        {result.modifier !== 0 && (
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Modifiers</span>
            <span className="font-medium tabular-nums">{result.modifier > 0 ? "+" : ""}{result.modifier}</span>
          </div>
        )}
        <div className="flex justify-between gap-3 border-t border-border pt-2 font-bold">
          <span>Total</span>
          <span className="tabular-nums">{result.total}</span>
        </div>
      </div>
    </details>
  );
}
