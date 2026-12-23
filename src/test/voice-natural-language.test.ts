import { describe, expect, it } from "vitest";
import { newCharacter } from "@/lib/character";
import { parseAbilityRollCommand, parseSkillCommand } from "@/lib/voice-assistant";

function character() {
  const result = newCharacter({ name: "Test", image: "" });
  result.sheet.skills.athletics.value = "+5";
  result.sheet.abilities.str.mod = "+3";
  result.sheet.saves.str.value = "+6";
  return result;
}

describe("natural spoken skill checks", () => {
  it.each([
    "Haz tirada de atletismo",
    "Tira atletismo",
    "Lanza por atletismo",
    "Usa atletismo",
    "Quiero hacer una prueba de atletismo",
    "Haz tirada de atléticos",
    "Tira atléticos",
    "Lanza por atléticos",
    "Use Athletics",
    "Roll for Athletics",
    "Make an Athletics check",
  ])("recognizes %s", (transcript) => {
    expect(parseSkillCommand(character(), transcript)).toEqual({
      skillKey: "athletics",
      skillName: "Athletics",
      bonus: "+5",
    });
  });

  it("recognizes natural variants for other skills", () => {
    expect(parseSkillCommand(character(), "Haz una prueba de sigilo")?.skillKey).toBe("stealth");
    expect(parseSkillCommand(character(), "Tira por percepción")?.skillKey).toBe("perception");
    expect(parseSkillCommand(character(), "Use Animal Handling")?.skillKey).toBe("animal");
  });
});

describe("natural spoken ability checks and saving throws", () => {
  it.each(["Tira fuerza", "Haz una prueba de fuerza", "Lanza por fuerza", "Use Strength"])(
    "recognizes an ability check: %s",
    (transcript) => {
      expect(parseAbilityRollCommand(character(), transcript)).toEqual({
        kind: "ability",
        abilityKey: "str",
        abilityName: "Strength",
        bonus: "+3",
      });
    },
  );

  it.each([
    "Haz tirada de salvación de fuerza",
    "Tira salvación de fuerza",
    "Lanza por salvación de fuerza",
    "Roll a Strength saving throw",
    "Make a Strength save",
  ])("recognizes a saving throw: %s", (transcript) => {
    expect(parseAbilityRollCommand(character(), transcript)).toEqual({
      kind: "save",
      abilityKey: "str",
      abilityName: "Strength",
      bonus: "+6",
    });
  });

  it("does not mistake an ordinary skill for an ability", () => {
    expect(parseAbilityRollCommand(character(), "Tira atletismo")).toBeNull();
  });
});
