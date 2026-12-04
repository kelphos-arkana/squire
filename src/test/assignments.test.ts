import { describe, expect, it } from "vitest";
import { newCharacter } from "@/lib/character";
import { allEntries, applyChanges, assignments, changesFor } from "@/lib/catalog";

const all = allEntries([]);
const find = (cat: string, name: string) => all.find((e) => e.category === cat && e.name === name)!;
const apply = (c: ReturnType<typeof newCharacter>, cat: string, name: string) => applyChanges(c, changesFor(find(cat, name), c).filter((x) => x.defaultOn));

describe("assignments", () => {
  it("marks race, class and background as assigned for that character only", () => {
    let a = newCharacter({ name: "A", system: "dnd5e", className: "", level: "1", image: "" });
    const b = newCharacter({ name: "B", system: "dnd5e", className: "", level: "1", image: "" });
    a = apply(apply(apply(a, "race", "Elf"), "class", "Sorcerer"), "background", "Acolyte");
    expect(assignments(a, all)).toMatchObject({ race: ["Elf"], class: ["Sorcerer"], background: ["Acolyte"] });
    expect(assignments(b, all)).toMatchObject({ race: [], class: [], background: [] });
  });
  it("keeps multiclassing: a second class is added alongside the first", () => {
    let a = newCharacter({ name: "A", system: "dnd5e", className: "", level: "1", image: "" });
    a = apply(apply(a, "class", "Sorcerer"), "class", "Wizard");
    expect(assignments(a, all)["class"]).toEqual(["Sorcerer", "Wizard"]);
  });
});
