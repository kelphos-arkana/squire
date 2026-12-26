import { describe, expect, it } from "vitest";
import { newCharacter } from "@/lib/character";
import { applyLongRest } from "@/lib/rest-rules";

describe("long rest Hit Dice recovery", () => {
  it("regains no more than half the character's total Hit Dice", () => {
    const character = newCharacter({ name: "Test", image: "" });
    character.classes = [{ id: "fighter", name: "Fighter", level: "4", hitDie: "d10" }];
    character.sheet.hpMax = "20";
    character.sheet.hpCurrent = "8";
    character.sheet.hitDiceRemaining = { fighter: 1 };

    const rested = applyLongRest(character);

    expect(rested.sheet.hitDiceRemaining?.fighter).toBe(3);
    expect(rested.sheet.hpCurrent).toBe("20");
  });

  it("does not grant extra Hit Dice when none were expended", () => {
    const character = newCharacter({ name: "Test", image: "" });
    character.classes = [{ id: "fighter", name: "Fighter", level: "4", hitDie: "d10" }];
    character.sheet.hpMax = "20";
    character.sheet.hitDiceRemaining = { fighter: 4 };

    const rested = applyLongRest(character);

    expect(rested.sheet.hitDiceRemaining?.fighter).toBe(4);
  });
});
