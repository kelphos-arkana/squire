import type { Character, ClassEntry } from "./character";
import { rollDice } from "./actions";

const HIT_DIE_BY_CLASS: Record<string, number> = {
  barbarian: 12, fighter: 10, paladin: 10, ranger: 10,
  bard: 8, cleric: 8, druid: 8, monk: 8, rogue: 8, warlock: 8,
  sorcerer: 6, wizard: 6,
};

export function hitDieSides(entry: ClassEntry): number {
  const match = entry.hitDie?.match(/d(\d+)/i);
  return Number(match?.[1]) || HIT_DIE_BY_CLASS[entry.name.toLowerCase()] || 8;
}

export function classHitDiceAvailable(character: Character, entry: ClassEntry): number {
  const stored = character.sheet.hitDiceRemaining?.[entry.id];
  return Number.isInteger(stored) ? Math.max(0, stored) : Math.max(0, Number.parseInt(entry.level, 10) || 0);
}

export function totalHitDiceAvailable(character: Character): number {
  return character.classes.reduce((sum, entry) => sum + classHitDiceAvailable(character, entry), 0);
}

export function applyShortRestHealing(character: Character, classId: string, count: number) {
  const entry = character.classes.find((item) => item.id === classId);
  if (!entry) throw new Error("Class not found.");
  const available = classHitDiceAvailable(character, entry);
  if (!Number.isInteger(count) || count < 1 || count > available) throw new Error("Invalid number of Hit Dice.");
  const sides = hitDieSides(entry);
  const con = Number.parseInt(character.sheet.abilities.con.mod, 10) || 0;
  const rolls = rollDice(`${count}d${sides}`);
  const healing = rolls.dice.flatMap((die) => die.values).reduce((sum, value) => sum + Math.max(0, value + con), 0);
  const current = Number.parseInt(character.sheet.hpCurrent, 10);
  const maximum = Number.parseInt(character.sheet.hpMax, 10);
  if (!Number.isFinite(current) || !Number.isFinite(maximum) || maximum < 1) throw new Error("Hit point values are invalid.");
  const nextCurrent = Math.min(maximum, current + healing);
  const hitDiceRemaining = { ...character.sheet.hitDiceRemaining, [entry.id]: available - count };
  return {
    character: { ...character, sheet: { ...character.sheet, hpCurrent: String(nextCurrent), hitDiceRemaining } },
    healing: nextCurrent - current, rolled: rolls.dice.flatMap((die) => die.values), sides, con,
    remaining: available - count,
  };
}

export function applyLongRest(character: Character): Character {
  const maximumHp = Number.parseInt(character.sheet.hpMax, 10);
  if (!Number.isFinite(maximumHp) || maximumHp < 1) throw new Error("Hit point maximum is invalid.");
  const currentByClass = Object.fromEntries(character.classes.map((entry) => [entry.id, classHitDiceAvailable(character, entry)]));
  const totalLevel = character.classes.reduce((sum, entry) => sum + Math.max(0, Number.parseInt(entry.level, 10) || 0), 0);
  const spent = Math.max(0, totalLevel - Object.values(currentByClass).reduce((sum, value) => sum + value, 0));
  let regain = spent > 0 ? Math.min(spent, Math.max(1, Math.floor(totalLevel / 2))) : 0;
  const nextRemaining = { ...currentByClass };
  for (const entry of character.classes) {
    if (!regain) break;
    const maximum = Math.max(0, Number.parseInt(entry.level, 10) || 0);
    const restored = Math.min(maximum - (nextRemaining[entry.id] ?? 0), regain);
    nextRemaining[entry.id] = (nextRemaining[entry.id] ?? 0) + restored;
    regain -= restored;
  }
  return {
    ...character,
    sheet: {
      ...character.sheet, hpCurrent: String(maximumHp),
      spellLevels: character.sheet.spellLevels.map((level, index) => index === 0 ? level : { ...level, current: level.max }),
      ...(character.sheet.pactSlots ? { pactSlots: { ...character.sheet.pactSlots, current: character.sheet.pactSlots.max } } : {}),
      hitDiceRemaining: nextRemaining, deathSuccesses: 0, deathFailures: 0,
    },
  };
}

export function applyShortRestResources(character: Character): Character {
  const hasWarlock = character.classes.some((entry) => entry.name.toLowerCase() === "warlock");
  return hasWarlock && character.sheet.pactSlots
    ? { ...character, sheet: { ...character.sheet, pactSlots: { ...character.sheet.pactSlots, current: character.sheet.pactSlots.max } } }
    : character;
}
