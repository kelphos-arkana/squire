import { DiceRoll, Results } from "@dice-roller/rpg-dice-roller";
import { uid, type Attack, type Spell, type SpellLevel } from "./character";

export type RollMode = "attack" | "save" | "both" | "neither";
export interface Action {
  id: string;
  name: string;
  sourceItemId?: string;
  offhandAttack?: boolean;
  level: string;
  castingAttribute: string;
  attackDie: string;
  bonus: string;
  attackModifier: string;
  damage: string;
  damageModifier: string;
  damageType: string;
  damageParts?: { damage: string; damageType: string }[];
  effects: string;
  rollMode: RollMode;
  saveAbility: string;
  saveDC: string;
  damageAbilityModifier?: boolean;
}
export function blankAction(spell: boolean, level = "0"): Action {
  return {
    id: uid(),
    name: "",
    level,
    castingAttribute: "",
    attackDie: "d20",
    bonus: "",
    attackModifier: "",
    damage: "",
    damageModifier: "",
    damageType: "",
    effects: "",
    rollMode: spell ? "neither" : "attack",
    saveAbility: "",
    saveDC: "",
  };
}
export function fromAttack(a: Attack): Action {
  return {
    ...blankAction(false),
    ...a,
    level: "",
    castingAttribute: "",
    rollMode: a.rollMode ?? (a.saveRequired ? "save" : "attack"),
  };
}
export function toAttack(a: Action): Attack {
  return { ...a, saveRequired: a.rollMode === "save" || a.rollMode === "both" };
}
export function fromSpell(s: Spell, level: number): Action {
  return { ...blankAction(true, String(level)), ...s, effects: s.description };
}
export function toSpell(a: Action): Spell {
  return { ...a, description: a.effects };
}
export function upsertAction<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((x) => x.id === item.id)
    ? items.map((x) => (x.id === item.id ? item : x))
    : [...items, item];
}
// Free-text level is retained; only recognizable slot levels relocate between groups.
export function saveSpell(levels: SpellLevel[], source: number, action: Action): SpellLevel[] {
  const requested = Number(action.level);
  const target =
    action.level.trim() !== "" &&
    Number.isInteger(requested) &&
    requested >= 0 &&
    requested < levels.length
      ? requested
      : source;
  return levels.map((level, i) => ({
    ...level,
    spells:
      i === target
        ? upsertAction(
            level.spells.filter((s) => s.id !== action.id),
            toSpell(action),
          )
        : level.spells.filter((s) => s.id !== action.id),
  }));
}
export const needsAttack = (a: Action) => a.rollMode === "attack" || a.rollMode === "both";
export const needsSave = (a: Action) => a.rollMode === "save" || a.rollMode === "both";
export interface DiceResult {
  expression: string;
  dice: { notation: string; values: number[] }[];
  modifier: number;
  total: number;
}
function libraryRoll(notation: string): number[] {
  const roll = new DiceRoll(notation);
  return roll.rolls.flatMap((group) =>
    group instanceof Results.RollResults ? group.rolls.map((die) => die.value) : [],
  );
}
export function rollDice(
  expression: string,
  modifiers: string[] = [],
  rollTerm = libraryRoll,
): DiceResult {
  const compact = expression.replace(/\s/g, "").toLowerCase();
  if (!/^(?:\d*d\d+|\d+(?:\.\d+)?)(?:[+-](?:\d*d\d+|\d+(?:\.\d+)?))*$/.test(compact))
    throw new Error(
      "Dice cannot be rolled as written. Use dice such as d20, 2d6, or 1d10+2; saved values are unchanged.",
    );
  const terms = compact.match(/[+-]?[^+-]+/g) ?? [];
  let modifier = 0;
  const diceTerms: { notation: string; sign: number }[] = [];
  for (const term of terms) {
    if (term.includes("d")) {
      const sign = term.startsWith("-") ? -1 : 1;
      const notation = term.replace(/^[+-]/, "");
      const [countText, sidesText] = notation.split("d");
      const count = Number(countText || "1");
      const sides = Number(sidesText);
      if (count < 1 || count > 1000 || sides < 1 || sides > 1000000)
        throw new Error(
          "This dice expression is too large to roll safely. Saved values are unchanged.",
        );
      diceTerms.push({ notation, sign });
    } else modifier += Number(term);
  }
  for (const value of modifiers) {
    if (!value.trim()) continue;
    const normalized = value.replace(/\s/g, "");
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(normalized))
      throw new Error(
        "A bonus or modifier cannot be rolled as written. Enter a signed number to roll; saved values are unchanged.",
      );
    modifier += Number(normalized);
  }
  if (
    diceTerms.reduce((sum, term) => sum + Number(term.notation.split("d")[0] || "1"), 0) > 1000 ||
    !Number.isFinite(modifier)
  )
    throw new Error("This roll is too large. Saved values are unchanged.");
  const dice = diceTerms.map(({ notation, sign }) => ({
    notation: sign < 0 ? `-${notation}` : notation,
    values: rollTerm(notation).map((n) => n * sign),
  }));
  return {
    expression,
    dice,
    modifier,
    total: dice.reduce((sum, d) => sum + d.values.reduce((a, b) => a + b, 0), modifier),
  };
}


/** D&D 5e 2014 healing potion formulas; a custom item formula takes precedence. */
export function healingConsumableFormula(name: string, customFormula?: string): string {
  if (customFormula?.trim()) return customFormula.trim();
  const normalized = name.trim().toLowerCase();
  if (normalized.includes("supreme potion of healing")) return "10d4+20";
  if (normalized.includes("superior potion of healing")) return "8d4+8";
  if (normalized.includes("greater potion of healing")) return "4d4+4";
  if (normalized.includes("potion of healing")) return "2d4+2";
  return "";
}
