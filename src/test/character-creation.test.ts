import { describe, expect, it } from "vitest";
import { newCharacter } from "@/lib/character";
import { allEntries, applyChanges, applyInitialSetup, changesFor, homebrewStore } from "@/lib/catalog";
import { initializeStatistics } from "@/lib/statistics";

const entries = allEntries([]);
const entry = (name: string) => {
  const found = entries.find((candidate) => candidate.category === "class" && candidate.name === name);
  if (!found) throw new Error(`Missing ${name} catalog entry`);
  return found;
};
const choose = (character: ReturnType<typeof newCharacter>, name: string) =>
  applyChanges(character, changesFor(entry(name), character).filter((change) => change.defaultOn));

describe("identity-only character creation", () => {
  it("creates a name and optional photograph without class or game information records", () => {
    const character = newCharacter({ name: "Arannis", image: "data:image/jpeg;base64,photo" });
    expect(character).toMatchObject({ name: "Arannis", image: "data:image/jpeg;base64,photo", level: "", classes: [] });
    expect(character.sheet).toMatchObject({ race: "", background: "", alignment: "" });
  });

  it("adds Warlock once on the sheet and supports an intentional second class", () => {
    let character = newCharacter({ name: "Arannis", image: "" });
    character = choose(character, "Warlock");
    expect(character.classes.map((entry) => entry.name)).toEqual(["Warlock"]);
    expect(initializeStatistics(character).level).toBe("1");

    character = choose(character, "Warlock");
    expect(character.classes.map((entry) => entry.name)).toEqual(["Warlock"]);

    character = choose(character, "Wizard");
    expect(character.classes.map((entry) => entry.name)).toEqual(["Warlock", "Wizard"]);
    expect(initializeStatistics(character).level).toBe("2");
  });
});

describe("initial character setup", () => {
  const base = () => newCharacter({ name: "Vor", image: "" });
  const setup = (over: Partial<Parameters<typeof applyInitialSetup>[1]>) =>
    applyInitialSetup(base(), { name: "Vor", race: "", subrace: "", className: "", classLevel: "1", subclass: "", background: "", ...over });

  it("populates the existing sheet fields and a single class entry at the chosen level", () => {
    const c = setup({ race: "Elf", subrace: "High Elf", className: "Warlock", classLevel: "3", subclass: "The Fiend", background: "Acolyte" });
    expect(c.name).toBe("Vor");
    expect(c.sheet.race).toBe("Elf");
    expect(c.sheet.background).toBe("Acolyte");
    expect(c.level).toBe("3");
    expect(c.classes).toHaveLength(1);
    expect(c.classes[0]).toMatchObject({ name: "Warlock", level: "3" });
    expect(c.sheet.traits.some((t) => t.name === "The Fiend" && t.kind.startsWith("Subclass"))).toBe(true);
    expect(c.sheet.traits.some((t) => t.name === "High Elf" && t.kind.startsWith("Subrace"))).toBe(true);
  });

  it("skips subclass below the class's subclass level and keeps custom values out of the homebrew catalog", () => {
    const homebrewBefore = homebrewStore.list().length;
    const c = setup({ race: "custom:Voidborn", className: "Barbarian", classLevel: "1", subclass: "custom:Path of Doom", background: "custom:Exile" });
    expect(c.sheet.race).toBe("Voidborn");
    expect(c.sheet.background).toBe("Exile");
    expect(c.sheet.traits.some((t) => t.name === "Path of Doom")).toBe(false);
    expect(homebrewStore.list().length).toBe(homebrewBefore);
  });

  it("automatically applies predefined racial speed and other race benefits", () => {
    const dwarf = setup({ race: "Dwarf" });
    expect(dwarf.sheet.race).toBe("Dwarf");
    expect(dwarf.sheet.speed).toBe("25 ft.");
    expect(dwarf.sheet.languages).toContain("Dwarvish");

    const elf = setup({ race: "Elf" });
    expect(elf.sheet.speed).toBe("30 ft.");
  });

  it("stores base scores and applies race and subrace bonuses once", () => {
    const c = setup({ race: "Dwarf", subrace: "Hill Dwarf", abilityMethod: "standardArray", abilityScores: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 } });
    expect(c.abilityScoreGeneration).toMatchObject({
      base: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
      bonuses: { str: 0, dex: 0, con: 2, int: 0, wis: 1, cha: 0 },
      final: { str: 15, dex: 14, con: 15, int: 12, wis: 11, cha: 8 },
    });
    expect(c.sheet.abilities.con.score).toBe("15");
    expect(c.sheet.abilities.wis.score).toBe("11");
  });

  it("applies Half-Elf flexible increases to two different chosen abilities", () => {
    const c = setup({ race: "Half-Elf", abilityMethod: "manual", abilityScores: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 15 }, abilityChoices: ["str", "wis"] });
    expect(c.sheet.abilities.cha.score).toBe("17");
    expect(c.sheet.abilities.str.score).toBe("11");
    expect(c.sheet.abilities.wis.score).toBe("11");
    expect(c.abilityScoreGeneration?.bonuses).toMatchObject({ cha: 2, str: 1, wis: 1 });
  });

  it("keeps later manual score edits without recalculating the generated breakdown", () => {
    const c = setup({ race: "Elf", abilityScores: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 } });
    const edited = { ...c, sheet: { ...c.sheet, abilities: { ...c.sheet.abilities, dex: { ...c.sheet.abilities.dex, score: "19" } } } };
    expect(edited.sheet.abilities.dex.score).toBe("19");
    expect(edited.abilityScoreGeneration?.final.dex).toBe(16);
  });

  it("requires a name", () => {
    const b = base();
    expect(applyInitialSetup(b, { name: "  ", race: "", subrace: "", className: "Warlock", classLevel: "3", subclass: "", background: "" })).toBe(b);
  });

  it("stores a separate subclass for each multiclass and applies starting-class skill choices", () => {
    const wizard = entry("Wizard");
    const wizardSubclass = entries.find((candidate) => candidate.category === "subclass" && candidate.name === "School of Evocation");
    if (!wizardSubclass) throw new Error("Missing School of Evocation subclass");
    const c = setup({
      className: "Fighter",
      classLevel: "3",
      subclass: "Champion",
      additionalClasses: [{ name: "Wizard", level: "2", entry: wizard, subclass: "School of Evocation", subclassEntry: wizardSubclass }],
      classSkills: ["athletics", "perception"],
    });
    expect(c.classes).toMatchObject([
      { name: "Fighter", level: "3", subclass: "Champion" },
      { name: "Wizard", level: "2", subclass: "School of Evocation" },
    ]);
    expect(c.sheet.skills.athletics.proficient).toBe(true);
    expect(c.sheet.skills.perception.proficient).toBe(true);
    expect(c.sheet.traits.some((trait) => trait.name === "Sculpt Spells" && trait.kind.startsWith("Subclass"))).toBe(true);
  });

  it("does not grant class skill proficiencies unless they were selected", () => {
    const c = setup({ className: "Fighter", classLevel: "1" });
    expect(c.sheet.skills.athletics.proficient).toBe(false);
    expect(c.sheet.skills.perception.proficient).toBe(false);
  });

  it("marks official skills proficient from a custom background", () => {
    const bg = { id: "initial:background:scout", source: "homebrew" as const, category: "background" as const, name: "Scout", description: "", skills: ["perception", "survival"] };
    const c = setup({ background: "custom:Scout", backgroundEntry: bg });
    expect(c.sheet.background).toBe("Scout");
    expect(c.sheet.skills.perception).toMatchObject({ proficient: true });
    expect(c.sheet.skills.survival).toMatchObject({ proficient: true });
    expect(c.sheet.skills.athletics).toMatchObject({ proficient: false });
  });

  it("grants only class features for levels reached and never duplicates traits", () => {
    const withFeat = (cls: string) => {
      const e = entries.find((x) => x.category === "class" && x.name === cls);
      if (!e) throw new Error(`Missing ${cls}`);
      return { ...e, traits: [...(e.traits ?? []), { name: "Signature Feature", description: "Earned at level 5.", level: "5" }] };
    };
    const low = setup({ className: "Warlock", classLevel: "3", classEntry: withFeat("Warlock") });
    expect(low.classes[0]!.level).toBe("3");
    expect(low.sheet.traits.some((t) => t.name === "Signature Feature")).toBe(false);
    expect(low.sheet.classFeatures?.some((feature) => feature.name === "Signature Feature")).toBe(false);
    const high = setup({ className: "Warlock", classLevel: "5", classEntry: withFeat("Warlock") });
    expect(high.sheet.traits.filter((t) => t.name === "Signature Feature")).toHaveLength(1);
    expect(high.sheet.classFeatures?.filter((feature) => feature.name === "Signature Feature" && feature.source === "class")).toHaveLength(1);
  });
});
