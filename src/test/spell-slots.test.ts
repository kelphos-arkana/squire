import { describe, expect, it } from "vitest";
import { newCharacter } from "@/lib/character";
import { calculateSpellSlots, synchronizeSpellSlots } from "@/lib/spell-slots";

function characterWith(classes: { name: string; level: string; subclass?: string }[]) {
  const character = newCharacter({ name: "Test", image: "" });
  return {
    ...character,
    classes: classes.map((entry, index) => ({
      id: `class-${index}`,
      name: entry.name,
      level: entry.level,
      hitDie: "d8",
      ...(entry.subclass ? { subclass: entry.subclass } : {}),
    })),
  };
}

describe("D&D 5e 2014 spell slot calculations", () => {
  it("uses the standard full-caster progression", () => {
    expect(calculateSpellSlots(characterWith([{ name: "Wizard", level: "1" }])).normal).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(calculateSpellSlots(characterWith([{ name: "Wizard", level: "5" }])).normal).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
    expect(calculateSpellSlots(characterWith([{ name: "Wizard", level: "20" }])).normal).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);
  });

  it("rounds half-caster levels down and combines multiclass progression", () => {
    expect(calculateSpellSlots(characterWith([{ name: "Paladin", level: "1" }])).effectiveCasterLevel).toBe(0);
    expect(calculateSpellSlots(characterWith([
      { name: "Wizard", level: "3" },
      { name: "Paladin", level: "5" },
      { name: "Ranger", level: "3" },
    ])).effectiveCasterLevel).toBe(6);
  });

  it("counts Eldritch Knight and Arcane Trickster as one-third casters", () => {
    expect(calculateSpellSlots(characterWith([{ name: "Fighter", level: "6", subclass: "Eldritch Knight" }])).effectiveCasterLevel).toBe(2);
    expect(calculateSpellSlots(characterWith([{ name: "Rogue", level: "9", subclass: "Arcane Trickster" }])).effectiveCasterLevel).toBe(3);
  });

  it("keeps Warlock Pact Magic separate from multiclass spell slots", () => {
    const result = calculateSpellSlots(characterWith([
      { name: "Wizard", level: "3" },
      { name: "Warlock", level: "5" },
    ]));
    expect(result.effectiveCasterLevel).toBe(3);
    expect(result.normal.slice(0, 2)).toEqual([4, 2]);
    expect(result.pact).toEqual({ level: 3, max: 2 });
    expect(calculateSpellSlots(characterWith([{ name: "Warlock", level: "17" }])).pact).toEqual({ level: 5, max: 4 });
  });

  it("starts Pact Magic full and keeps it independent", () => {
    const warlock = synchronizeSpellSlots(characterWith([{ name: "Warlock", level: "5" }]));
    expect(warlock.sheet.pactSlots).toEqual({ level: "3", max: "2", current: "2" });
    const spent = synchronizeSpellSlots({ ...warlock, sheet: { ...warlock.sheet, pactSlots: { level: "3", max: "2", current: "1" } } });
    expect(spent.sheet.pactSlots).toEqual({ level: "3", max: "2", current: "1" });
  });

  it("starts new slot pools full, preserves spent slots, and clamps when capacity falls", () => {
    const wizard = characterWith([{ name: "Wizard", level: "3" }]);
    const initialized = synchronizeSpellSlots(wizard);
    expect(initialized.sheet.spellLevels[1]).toMatchObject({ current: "4", max: "4" });
    expect(initialized.sheet.spellLevels[2]).toMatchObject({ current: "2", max: "2" });

    const spent = {
      ...initialized,
      sheet: {
        ...initialized.sheet,
        spellLevels: initialized.sheet.spellLevels.map((level, index) => index === 1 ? { ...level, current: "1" } : level),
      },
    };
    const leveledUp = synchronizeSpellSlots({ ...spent, classes: [{ ...spent.classes[0]!, level: "5" }] });
    expect(leveledUp.sheet.spellLevels[1]).toMatchObject({ current: "1", max: "4" });
    expect(leveledUp.sheet.spellLevels[2]).toMatchObject({ current: "2", max: "2" });
  });
});
