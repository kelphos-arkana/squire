import type { Character, ClassEntry, ClassResource } from "./character";
import { rollDice } from "./actions";
const HIT_DIE_BY_CLASS: Record<string, number> = { barbarian: 12, fighter: 10, paladin: 10, ranger: 10, bard: 8, cleric: 8, druid: 8, monk: 8, rogue: 8, warlock: 8, sorcerer: 6, wizard: 6 };
export function hitDieSides(entry: ClassEntry): number { const match = entry.hitDie?.match(/d(\d+)/i); return Number(match?.[1]) || HIT_DIE_BY_CLASS[entry.name.toLowerCase()] || 8; }
export function classHitDiceAvailable(character: Character, entry: ClassEntry): number { const stored = character.sheet.hitDiceRemaining?.[entry.id]; return Number.isInteger(stored) ? Math.max(0, stored) : Math.max(0, Number.parseInt(entry.level, 10) || 0); }
export function totalHitDiceAvailable(character: Character): number { return character.classes.reduce((sum, entry) => sum + classHitDiceAvailable(character, entry), 0); }
function resourceDefinitions(entry: ClassEntry, character: Character): ClassResource[] {
 const level = Math.max(0, Number.parseInt(entry.level, 10) || 0), name = entry.name.trim().toLowerCase();
 const defs: { name: string; max: number; recharge: "short" | "long" }[] = [];
 const add = (resource: string, max: number, recharge: "short" | "long") => { if (max > 0) defs.push({ name: resource, max, recharge }); };
 if (name === "monk") add("Ki Points", level, "short");
 if (name === "druid" && level >= 2) add("Wild Shape", 2, "short");
 if (name === "cleric" && level >= 2) add("Channel Divinity", level >= 18 ? 3 : level >= 6 ? 2 : 1, "short");
 if (name === "paladin" && level >= 1) add("Lay on Hands", level * 5, "long");
 if (name === "paladin" && level >= 3) add("Channel Divinity", 1, "short");
 if (name === "fighter") { add("Second Wind", 1, "short"); if (level >= 2) add("Action Surge", level >= 17 ? 2 : 1, "short"); if (level >= 9) add("Indomitable", level >= 17 ? 3 : level >= 13 ? 2 : 1, "long"); }
 if (name === "bard") { const cha = Number.parseInt(character.sheet.abilities.cha.mod, 10) || 0; add("Bardic Inspiration", Math.max(1, cha), level >= 5 ? "short" : "long"); }
 if (name === "wizard" && level >= 1) add("Arcane Recovery", 1, "long");
 // Circle of the Land: Natural Recovery can be used once per long rest.
 // The existing resource counter tracks availability; spell-slot selection is handled separately in a future step.
 if (name === "druid" && level >= 2 && (entry.subclass ?? "").trim().toLowerCase() === "circle of the land") add("Natural Recovery", 1, "long");
 // Barbarian Rage uses per long rest (2014 PHB progression).
 if (name === "barbarian" && level >= 1 && level < 20) {
  const rages = level >= 17 ? 6 : level >= 12 ? 5 : level >= 6 ? 4 : level >= 3 ? 3 : 2;
  add("Rage", rages, "long");
 }
 // Sorcerer Font of Magic: sorcery points equal to sorcerer level, restored on a long rest.
 if (name === "sorcerer" && level >= 2) add("Sorcery Points", level, "long");
 // Rogue Stroke of Luck: one use, regained after a short or long rest.
 if (name === "rogue" && level >= 20) add("Stroke of Luck", 1, "short");
 return defs.map((d) => ({ ...d, id: entry.id + ":" + d.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), classId: entry.id, className: entry.name, current: d.max }));
}
export function synchronizeClassResources(character: Character): Character {
 const old = character.sheet.classResources ?? [];
 const next = character.classes.flatMap((entry) => resourceDefinitions(entry, character).map((definition) => {
  const previous = old.find((r) => r.id === definition.id);
  return { ...definition, current: previous ? Math.max(0, Math.min(definition.max, definition.max - Math.max(0, previous.max - previous.current))) : definition.max };
 }));
 return JSON.stringify(old) === JSON.stringify(next) ? character : { ...character, sheet: { ...character.sheet, classResources: next } };
}
export function changeClassResource(character: Character, resourceId: string, delta: number): Character {
 const synced = synchronizeClassResources(character);
 const resources = (synced.sheet.classResources ?? []).map((r) => r.id === resourceId ? { ...r, current: Math.max(0, Math.min(r.max, r.current + delta)) } : r);
 return { ...synced, sheet: { ...synced.sheet, classResources: resources } };
}
export function applyShortRestHealing(character: Character, classId: string, count: number) {
 const entry = character.classes.find((item) => item.id === classId); if (!entry) throw new Error("Class not found.");
 const available = classHitDiceAvailable(character, entry); if (!Number.isInteger(count) || count < 1 || count > available) throw new Error("Invalid number of Hit Dice.");
 const sides = hitDieSides(entry), con = Number.parseInt(character.sheet.abilities.con.mod, 10) || 0, rolls = rollDice(`${count}d${sides}`);
 const healing = rolls.dice.flatMap((die) => die.values).reduce((sum, value) => sum + Math.max(0, value + con), 0);
 const current = Number.parseInt(character.sheet.hpCurrent, 10), maximum = Number.parseInt(character.sheet.hpMax, 10);
 if (!Number.isFinite(current) || !Number.isFinite(maximum) || maximum < 1) throw new Error("Hit point values are invalid.");
 const nextCurrent = Math.min(maximum, current + healing), remaining = available - count;
 return { character: { ...character, sheet: { ...character.sheet, hpCurrent: String(nextCurrent), hitDiceRemaining: { ...character.sheet.hitDiceRemaining, [entry.id]: remaining } } }, healing: nextCurrent - current, rolled: rolls.dice.flatMap((die) => die.values), sides, con, remaining };
}
export function applyLongRest(character: Character): Character {
 const maximumHp = Number.parseInt(character.sheet.hpMax, 10); if (!Number.isFinite(maximumHp) || maximumHp < 1) throw new Error("Hit point maximum is invalid.");
 // D&D 5e: after a long rest, regain expended Hit Dice up to
 // half the character's total Hit Dice (minimum one), not all of them.
 // For multiclass characters, allocate recovered dice in class-list order;
 // the sheet stores per-class pools and does not yet expose a class-choice prompt.
 const maximumHitDice = character.classes.reduce((sum, entry) => sum + Math.max(0, Number.parseInt(entry.level, 10) || 0), 0);
 const availableHitDice = character.classes.reduce((sum, entry) => sum + classHitDiceAvailable(character, entry), 0);
 let diceToRecover = Math.min(maximumHitDice - availableHitDice, Math.max(1, Math.floor(maximumHitDice / 2)));
 const nextRemaining = Object.fromEntries(character.classes.map((entry) => {
  const maximum = Math.max(0, Number.parseInt(entry.level, 10) || 0);
  const current = classHitDiceAvailable(character, entry);
  const recovered = Math.min(maximum - current, diceToRecover);
  diceToRecover -= recovered;
  return [entry.id, current + recovered];
 }));
 const synced = synchronizeClassResources(character);
 return { ...synced, sheet: { ...synced.sheet, classFeatures: (synced.sheet.classFeatures ?? []).map((feature) => feature.recharge === "long" ? { ...feature, usesCurrent: feature.usesMax } : feature), hpCurrent: String(maximumHp), spellLevels: synced.sheet.spellLevels.map((level, index) => index === 0 ? level : { ...level, current: level.max }), ...(synced.sheet.pactSlots ? { pactSlots: { ...synced.sheet.pactSlots, current: synced.sheet.pactSlots.max } } : {}), hitDiceRemaining: nextRemaining, classResources: (synced.sheet.classResources ?? []).map((r) => ({ ...r, current: r.max })), items: synced.sheet.items.map((item) => item.recoverChargesOnLongRest && item.maxCharges !== undefined ? { ...item, charges: item.maxCharges } : item), deathSuccesses: 0, deathFailures: 0 } };
}
export function applyShortRestResources(character: Character): Character {
 const synced = synchronizeClassResources(character), hasWarlock = synced.classes.some((entry) => entry.name.toLowerCase() === "warlock");
 return { ...synced, sheet: { ...synced.sheet, classFeatures: (synced.sheet.classFeatures ?? []).map((feature) => feature.recharge === "short" ? { ...feature, usesCurrent: feature.usesMax } : feature), ...(hasWarlock && synced.sheet.pactSlots ? { pactSlots: { ...synced.sheet.pactSlots, current: synced.sheet.pactSlots.max } } : {}), classResources: (synced.sheet.classResources ?? []).map((r) => r.recharge === "short" ? { ...r, current: r.max } : r) } };
}


/** Maximum combined spell-slot levels recoverable with Arcane/Natural Recovery. */
export function spellRecoveryLimit(character: Character, resourceId: string): number {
 const resource = (character.sheet.classResources ?? []).find((item) => item.id === resourceId);
 if (!resource || resource.current < 1) return 0;
 const entry = character.classes.find((item) => item.id === resource.classId);
 if (!entry) return 0;
 const className = entry.name.trim().toLowerCase();
 if (resource.name === "Arcane Recovery" && className === "wizard") return Math.ceil(Math.max(0, Number.parseInt(entry.level, 10) || 0) / 2);
 if (resource.name === "Natural Recovery" && className === "druid" && (entry.subclass ?? "").trim().toLowerCase() === "circle of the land") return Math.ceil(Math.max(0, Number.parseInt(entry.level, 10) || 0) / 2);
 return 0;
}

/** Apply a chosen set of expended spell slots, consuming the matching recovery feature. */
export function applySpellSlotRecovery(character: Character, resourceId: string, choices: Record<number, number>): Character {
 const limit = spellRecoveryLimit(character, resourceId);
 if (limit < 1) throw new Error("This recovery feature is not available.");
 let totalLevels = 0;
 const nextLevels = character.sheet.spellLevels.map((slot, index) => {
  if (index < 1 || index > 5) return slot;
  const count = choices[index] ?? 0;
  if (!Number.isInteger(count) || count < 0) throw new Error("Choose a valid number of spell slots.");
  const maximum = Math.max(0, Number.parseInt(slot.max, 10) || 0);
  const current = Math.max(0, Number.parseInt(slot.current, 10) || 0);
  if (count > maximum - current) throw new Error("You cannot recover more slots than you have expended.");
  totalLevels += count * index;
  return count ? { ...slot, current: String(current + count) } : slot;
 });
 if (totalLevels < 1) throw new Error("Choose at least one expended spell slot to recover.");
 if (totalLevels > limit) throw new Error(`You can recover up to ${limit} spell-slot levels, but selected ${totalLevels}.`);
 const resources = (character.sheet.classResources ?? []).map((resource) => resource.id === resourceId ? { ...resource, current: resource.current - 1 } : resource);
 return { ...character, sheet: { ...character.sheet, spellLevels: nextLevels, classResources: resources } };
}
