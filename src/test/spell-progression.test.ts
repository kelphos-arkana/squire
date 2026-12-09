import { describe, expect, it } from "vitest";
import { getSpellcastingProgress, spellsLearnedAtLevel } from "@/lib/spell-progression";

describe("D&D 5e 2014 spell progression", () => {
  it("tracks known spells and cantrip milestones for Bard and Sorcerer", () => {
    expect(getSpellcastingProgress("Bard", 1, 2)).toMatchObject({ mode: "known", spellsKnown: 4, cantrips: 2, maxSpellLevel: 1, ability: "cha" });
    expect(getSpellcastingProgress("Bard", 4, 2)).toMatchObject({ spellsKnown: 7, cantrips: 3, maxSpellLevel: 2 });
    expect(getSpellcastingProgress("Sorcerer", 10, 3)).toMatchObject({ spellsKnown: 11, cantrips: 6, maxSpellLevel: 5 });
  });

  it("calculates prepared spell limits for Cleric, Druid, and Paladin", () => {
    expect(getSpellcastingProgress("Cleric", 5, 3)).toMatchObject({ mode: "prepared", preparedLimit: 8, cantrips: 4, maxSpellLevel: 3 });
    expect(getSpellcastingProgress("Druid", 1, 2)).toMatchObject({ mode: "prepared", preparedLimit: 3, cantrips: 2, maxSpellLevel: 1 });
    expect(getSpellcastingProgress("Paladin", 2, 3)).toMatchObject({ mode: "prepared", preparedLimit: 4, cantrips: 0, maxSpellLevel: 1 });
    expect(getSpellcastingProgress("Paladin", 1, 3).mode).toBe("none");
  });

  it("respects Ranger and Warlock spell progression", () => {
    expect(getSpellcastingProgress("Ranger", 1, 2).mode).toBe("none");
    expect(getSpellcastingProgress("Ranger", 5, 2)).toMatchObject({ mode: "known", spellsKnown: 4, maxSpellLevel: 2 });
    expect(getSpellcastingProgress("Warlock", 9, 3)).toMatchObject({ mode: "known", spellsKnown: 10, cantrips: 3, maxSpellLevel: 5 });
  });

  it("tracks Wizard spellbook learning and preparation capacity", () => {
    expect(getSpellcastingProgress("Wizard", 1, 3)).toMatchObject({ mode: "spellbook", cantrips: 3, preparedLimit: 4, maxSpellLevel: 1 });
    expect(getSpellcastingProgress("Wizard", 10, 4)).toMatchObject({ cantrips: 5, preparedLimit: 14, maxSpellLevel: 5 });
  });

  it("returns the correct number of new spells learned at each level", () => {
    expect(spellsLearnedAtLevel("Bard", 0, 1)).toBe(4);
    expect(spellsLearnedAtLevel("Bard", 1, 2)).toBe(1);
    expect(spellsLearnedAtLevel("Ranger", 1, 2)).toBe(2);
    expect(spellsLearnedAtLevel("Sorcerer", 11, 12)).toBe(0);
    expect(spellsLearnedAtLevel("Wizard", 0, 1)).toBe(6);
    expect(spellsLearnedAtLevel("Wizard", 5, 6)).toBe(2);
  });
});
