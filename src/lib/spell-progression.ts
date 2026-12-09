import type { AbilityKey } from "./character";

export type SpellLearningMode = "known" | "prepared" | "spellbook" | "none";
export interface SpellcastingProgress {
  mode: SpellLearningMode;
  cantrips: number;
  spellsKnown: number;
  preparedLimit: number;
  maxSpellLevel: number;
  ability: AbilityKey;
}

const KNOWN: Record<string, number[]> = {
  bard: [4,5,6,7,8,9,10,11,12,14,15,15,16,18,19,19,20,22,22,22],
  sorcerer: [2,3,4,5,6,7,8,9,10,11,12,12,13,13,14,14,15,15,15,15],
  ranger: [0,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11],
  warlock: [2,3,4,5,6,7,8,9,10,10,11,11,12,12,13,13,14,14,15,15],
};
const CANTRIPS: Record<string, [number, number, number]> = {
  bard: [2,3,4], cleric: [3,4,5], druid: [2,3,4],
  sorcerer: [4,5,6], warlock: [2,3,4], wizard: [3,4,5],
};
const FULL = new Set(["bard","cleric","druid","sorcerer","wizard"]);
const HALF = new Set(["paladin","ranger"]);
const ABILITY: Record<string, AbilityKey> = {
  bard:"cha", cleric:"wis", druid:"wis", paladin:"cha",
  ranger:"wis", sorcerer:"cha", warlock:"cha", wizard:"int",
};

export function getSpellcastingProgress(className: string, level: number, abilityModifier: number): SpellcastingProgress {
  const name = className.trim().toLowerCase();
  const safeLevel = Math.max(0, Math.min(20, Math.floor(level)));
  const ability = ABILITY[name] ?? "int";
  const cantripSteps = CANTRIPS[name];
  const cantrips = !cantripSteps || safeLevel === 0 ? 0 : safeLevel >= 10 ? cantripSteps[2] : safeLevel >= 4 ? cantripSteps[1] : cantripSteps[0];
  const maxSpellLevel = FULL.has(name)
    ? Math.min(9, Math.ceil(safeLevel / 2))
    : HALF.has(name)
      ? safeLevel >= 17 ? 5 : safeLevel >= 13 ? 4 : safeLevel >= 9 ? 3 : safeLevel >= 5 ? 2 : safeLevel >= 2 ? 1 : 0
      : name === "warlock" ? Math.min(5, Math.ceil(safeLevel / 2)) : 0;

  if (name === "wizard") return { mode: safeLevel ? "spellbook" : "none", cantrips, spellsKnown: 0, preparedLimit: Math.max(1, safeLevel + abilityModifier), maxSpellLevel, ability };
  if (name === "cleric" || name === "druid" || name === "paladin") {
    const active = safeLevel >= (name === "paladin" ? 2 : 1);
    const preparedLimit = name === "paladin" ? Math.max(1, Math.floor(safeLevel / 2) + abilityModifier) : Math.max(1, safeLevel + abilityModifier);
    return { mode: active ? "prepared" : "none", cantrips: active || name !== "paladin" ? cantrips : 0, spellsKnown: 0, preparedLimit: active ? preparedLimit : 0, maxSpellLevel, ability };
  }
  if (name === "ranger" && safeLevel < 2) return { mode: "none", cantrips: 0, spellsKnown: 0, preparedLimit: 0, maxSpellLevel: 0, ability };
  if (name === "bard" || name === "sorcerer" || name === "ranger" || name === "warlock") {
    return { mode: "known", cantrips, spellsKnown: KNOWN[name]?.[safeLevel - 1] ?? 0, preparedLimit: 0, maxSpellLevel, ability };
  }
  return { mode: "none", cantrips: 0, spellsKnown: 0, preparedLimit: 0, maxSpellLevel: 0, ability };
}

export function spellsLearnedAtLevel(className: string, oldLevel: number, newLevel: number): number {
  const name = className.trim().toLowerCase();
  if (name === "wizard") return oldLevel === 0 ? 6 : 2;
  if (name === "bard" || name === "sorcerer" || name === "ranger" || name === "warlock") {
    const oldCount = oldLevel > 0 ? KNOWN[name]?.[oldLevel - 1] ?? 0 : 0;
    const newCount = KNOWN[name]?.[newLevel - 1] ?? 0;
    return Math.max(0, newCount - oldCount);
  }
  return 0;
}
