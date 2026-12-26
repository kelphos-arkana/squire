import { describe, expect, it } from "vitest";
import { newCharacter } from "@/lib/character";
import { answerCharacterQuestion, parseAbilityRollCommand, parseSkillCommand, parseSimpleDiceCommand, parseSpellCommand } from "@/lib/voice-assistant";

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


describe("spoken questions about character statistics", () => {
  it("answers questions about a skill bonus", () => {
    expect(answerCharacterQuestion(character(), "¿Cuánto tengo en Atletismo?")).toEqual({
      text: "Athletics: +5, not proficient.",
    });
  });

  it("answers questions about ability scores and saving throws", () => {
    expect(answerCharacterQuestion(character(), "¿Cuál es mi fuerza?")).toEqual({
      text: "Strength: score 10, modifier +3.",
    });
    expect(answerCharacterQuestion(character(), "What is my Strength saving throw?")).toEqual({
      text: "Strength saving throw: +6, not proficient.",
    });
  });
});


describe("standalone spoken dice rolls in Spanish", () => {
  it.each([
    ["Tira un d20", "1d20"],
    ["Lanza 2d6", "2d6"],
    ["Tira cuatro dados de ocho caras", "4d8"],
    ["Lanza dos dados de veinte", "2d20"],
    ["Tira d100", "1d100"],
    ["Tira un dado de veinte caras", "1d20"],
    ["Lanza 3d6+2", "3d6+2"],
  ])("recognizes %s", (transcript, formula) => {
    expect(parseSimpleDiceCommand(transcript)?.formula).toBe(formula);
  });
});

describe("spoken spell casting in Spanish", () => {
  it("recognizes an available damage spell", () => {
    const hero = character();
    hero.sheet.spellLevels[3].spells.push({
      id: "fireball", name: "Bola de fuego", description: "A burst of flame.",
      damage: "8d6", damageType: "fire", rollMode: "save",
    });
    expect(parseSpellCommand(hero, "Lanza Bola de fuego")?.spellName).toBe("Bola de fuego");
  });

  it("does not hide healing spells from voice casting", () => {
    const hero = character();
    hero.sheet.spellLevels[1].spells.push({
      id: "cure-wounds", name: "Curar heridas", description: "Restore hit points.",
      damage: "1d8", damageType: "healing", rollMode: "neither",
    });
    expect(parseSpellCommand(hero, "Lanza Curar heridas")?.spellName).toBe("Curar heridas");
  });
});

describe("spoken feat questions", () => {
  it("lists feats using common Spanish phrasing", () => {
    const hero = character();
    hero.sheet.classFeatures = [{
      id: "alert", name: "Alerta", source: "feat", description: "You add your proficiency bonus to initiative.",
      activation: "", usesMax: 0, usesCurrent: 0, recharge: "none",
    }];
    expect(answerCharacterQuestion(hero, "¿Qué dotes tengo?").text).toContain("Alerta");
  });

  it("explains a recorded feat", () => {
    const hero = character();
    hero.sheet.classFeatures = [{
      id: "alert", name: "Alerta", source: "feat", description: "You add your proficiency bonus to initiative.",
      activation: "", usesMax: 0, usesCurrent: 0, recharge: "none",
    }];
    expect(answerCharacterQuestion(hero, "¿Qué hace Alerta?").text).toContain("proficiency bonus");
  });
});
