import { describe, expect, it } from "vitest";
import { newCharacter } from "@/lib/character";
import { createCharacterBackup, getCharactersToImport, parseCharacterBackup } from "@/lib/character-backup";

describe("character backups", () => {
  it("round-trips complete character data, including custom sheet details", () => {
    const hero = newCharacter({ name: "Mira", image: "data:image/png;base64,abc" });
    hero.sheet.items.push({ id: "wand", name: "Wand", quantity: "1", notes: "A treasured item", charges: 3 });
    hero.sheet.spellLevels[1].spells.push({ id: "shield", name: "Shield", description: "A magical barrier." });

    const restored = parseCharacterBackup(JSON.parse(JSON.stringify(createCharacterBackup([hero]))));
    expect(restored).toEqual([hero]);
  });

  it("rejects an unrelated or unsupported file without returning partial characters", () => {
    const hero = newCharacter({ name: "Mira", image: "" });
    const backup = createCharacterBackup([hero]);
    expect(() => parseCharacterBackup({ ...backup, type: "other-app" })).toThrow(/not a Squire/i);
    expect(() => parseCharacterBackup({ ...backup, version: 99 })).toThrow(/not supported/i);
    expect(() => parseCharacterBackup({ ...backup, characters: [{ ...hero, sheet: {} }] })).toThrow(/invalid character/i);
  });

  it("rejects duplicate IDs inside a backup", () => {
    const hero = newCharacter({ name: "Mira", image: "" });
    expect(() => parseCharacterBackup(createCharacterBackup([hero, { ...hero, name: "Copy" }]))).toThrow(/duplicate character IDs/i);
  });

  it("skips existing IDs and imports only new characters", () => {
    const existing = newCharacter({ name: "Already here", image: "" });
    const incoming = [
      { ...existing, name: "Do not overwrite" },
      newCharacter({ name: "New hero", image: "" }),
    ];
    const result = getCharactersToImport(incoming, [existing]);
    expect(result.characters.map((character) => character.name)).toEqual(["New hero"]);
    expect(result.skipped).toBe(1);
  });
});
