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

  it("requires a name", () => {
    const b = base();
    expect(applyInitialSetup(b, { name: "  ", race: "", subrace: "", className: "Warlock", classLevel: "3", subclass: "", background: "" })).toBe(b);
  });
});
