import { describe, expect, it } from "vitest";
import { newCharacter } from "@/lib/character";
import { allEntries, applyChanges, changesFor } from "@/lib/catalog";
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
