import type { Character, Dnd5eSheet, SpellLevel } from "./character";

// D&D 5e (2014) multiclass spell-slot progression for full, half, and one-third casters.
const FULL_CASTER = new Set(["bard", "cleric", "druid", "sorcerer", "wizard"]);
const HALF_CASTER = new Set(["paladin", "ranger"]);
const FULL_CASTER_SLOTS: number[][] = [
  [],
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

const classLevel = (value: string) => {
  const level = Number.parseInt(value, 10);
  return Number.isFinite(level) && level > 0 ? level : 0;
};

export function calculateSpellSlots(character: Character) {
  let full = 0;
  let half = 0;
  let third = 0;
  let warlock = 0;

  for (const entry of character.classes) {
    const name = entry.name.trim().toLowerCase();
    const subclass = (entry.subclass ?? "").trim().toLowerCase();
    const level = classLevel(entry.level);
    if (FULL_CASTER.has(name)) full += level;
    else if (HALF_CASTER.has(name)) half += Math.floor(level / 2);
    else if (
      (name === "fighter" && subclass.includes("eldritch knight")) ||
      (name === "rogue" && subclass.includes("arcane trickster"))
    ) third += Math.floor(level / 3);

    if (name === "warlock") warlock += level;
  }

  const effectiveCasterLevel = Math.min(20, full + half + third);
  const normalSlots = FULL_CASTER_SLOTS[effectiveCasterLevel] ?? [];
  const warlockLevel = Math.min(20, warlock);
  const pactSlotLevel = warlockLevel === 0 ? 0 : Math.min(5, Math.ceil(warlockLevel / 2));
  const pactSlotCount = warlockLevel === 0 ? 0 : warlockLevel >= 17 ? 4 : warlockLevel >= 11 ? 3 : warlockLevel >= 2 ? 2 : 1;

  return {
    effectiveCasterLevel,
    normal: Array.from({ length: 9 }, (_, index) => normalSlots[index] ?? 0),
    pact: { level: pactSlotLevel, max: pactSlotCount },
  };
}

function reconcile(currentValue: string, oldMaxValue: string, newMax: number) {
  const oldMax = Math.max(0, Number.parseInt(oldMaxValue, 10) || 0);
  const current = Math.max(0, Number.parseInt(currentValue, 10) || 0);
  const nextCurrent = current === oldMax ? newMax : Math.min(current, newMax);
  return { max: String(newMax), current: String(nextCurrent) };
}

export function synchronizeSpellSlots(character: Character): Character {
  if (character.system !== "dnd5e") return character;
  const calculated = calculateSpellSlots(character);
  let changed = false;
  const spellLevels: SpellLevel[] = character.sheet.spellLevels.map((level, index) => {
    if (index === 0) return level;
    const next = reconcile(level.current, level.max, calculated.normal[index - 1] ?? 0);
    if (next.max !== level.max || next.current !== level.current) changed = true;
    return { ...level, ...next };
  });

  const oldPact = character.sheet.pactSlots ?? { level: "0", max: "0", current: "0" };
  const nextPact = reconcile(oldPact.current, oldPact.max, calculated.pact.max);
  const pactLevel = String(calculated.pact.level);
  if (nextPact.max !== oldPact.max || nextPact.current !== oldPact.current || pactLevel !== oldPact.level) changed = true;
  if (!changed) return character;

  const sheet: Dnd5eSheet = {
    ...character.sheet,
    spellLevels,
    pactSlots: { ...nextPact, level: pactLevel },
  };
  return { ...character, sheet };
}
