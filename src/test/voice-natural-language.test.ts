import { describe, expect, it } from "vitest";
import { newCharacter } from "@/lib/character";
import { answerCharacterQuestion, parseSectionNavigationCommand, parseCharacterStatusVoiceCommand, parseSpellManagementVoiceCommand, parseClassChoiceVoiceCommand, voiceSpellNameMatches, parseAbilityRollCommand, parseSkillCommand, parseSimpleDiceCommand, parseSpellCommand, parseCharacterTrackingVoiceCommand, parseHitPointCommand, parseInventoryCommand, isInitiativeRollCommand, isDeathSaveRollCommand } from "@/lib/voice-assistant";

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
      id: "fireball", name: "Fireball", description: "A burst of flame.",
      damage: "8d6", damageType: "fire", rollMode: "save",
    });
    expect(parseSpellCommand(hero, "Lanza Bola de fuego")?.spellName).toBe("Fireball");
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

describe("spoken condition management", () => {
  it.each([
    ["Agrega envenenado", { kind: "condition", operation: "add", name: "Poisoned" }],
    ["Agrega la condición de envenenado", { kind: "condition", operation: "add", name: "Poisoned" }],
    ["Quita cegado", { kind: "condition", operation: "remove", name: "Blinded" }],
    ["Aplica derribado", { kind: "condition", operation: "add", name: "Prone" }],
    ["Activa acelerado", { kind: "condition", operation: "add", name: "Hasted" }],
    ["Remove frightened", { kind: "condition", operation: "remove", name: "Frightened" }],
  ] as const)("recognizes %s", (transcript, expected) => expect(parseCharacterStatusVoiceCommand(transcript)).toEqual(expected));
});
describe("spoken spell aliases", () => {
  it("matches Spanish names to official spell names", () => {
    expect(voiceSpellNameMatches("Shield", "Escudo")).toBe(true);
    expect(voiceSpellNameMatches("Fireball", "Bola de fuego")).toBe(true);
    expect(voiceSpellNameMatches("Curar heridas", "Curar heridas")).toBe(true);
  });
});

describe("spoken spell management", () => {
  it.each([
    ["Prepara Curar heridas", { action: "prepare", name: "curar heridas" }],
    ["Deja de preparar Bola de fuego", { action: "unprepare", name: "bola de fuego" }],
    ["Aprende Escudo", { action: "add", name: "escudo" }],
    ["Agrega el conjuro Escudo", { action: "add", name: "escudo" }],
    ["Aprende Escudo para Mago", { action: "add", name: "escudo", className: "mago" }],
    ["Olvida Invisibilidad", { action: "remove", name: "invisibilidad" }],
  ] as const)("recognizes %s", (transcript, expected) => expect(parseSpellManagementVoiceCommand(transcript)).toEqual(expected));
  it("does not confuse a condition command with spell removal", () => {
    expect(parseSpellManagementVoiceCommand("Agrega la condición de envenenado")).toBeNull();
    expect(parseSpellManagementVoiceCommand("Quita cegado")).toBeNull();
    expect(parseSpellManagementVoiceCommand("Quita Armor of Shadows")).toBeNull();
    expect(parseSpellManagementVoiceCommand("Agrega Quickened Spell")).toBeNull();
    expect(parseSpellManagementVoiceCommand("Agrega 2 pociones")).toBeNull();
    expect(parseSpellManagementVoiceCommand("Quita dos antorchas")).toBeNull();
  });
});
describe("spoken class choice management", () => {
  it.each([
    ["Elige Archery", { action: "add", category: "fighting-style", name: "Archery" }],
    ["Agrega defensa", { action: "add", category: "fighting-style", name: "Defense" }],
    ["Activa armadura de sombras", { action: "activate", category: "invocation", name: "Armor Of Shadows" }],
    ["Agrega Quickened Spell", { action: "add", category: "metamagic", name: "Quickened Spell" }],
    ["Quita Armor of Shadows", { action: "remove", category: "invocation", name: "Armor Of Shadows" }],
    ["Activa Armor of Shadows", { action: "activate", category: "invocation", name: "Armor Of Shadows" }],
  ] as const)("recognizes %s", (transcript, expected) => expect(parseClassChoiceVoiceCommand(transcript)).toEqual(expected));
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


describe("expanded spoken character sheet questions", () => {
  it("answers initiative, speed and death saving throw questions", () => {
    const hero = character();
    hero.sheet.initiative = "+4";
    hero.sheet.speed = "30 ft.";
    hero.sheet.deathSuccesses = 2;
    hero.sheet.deathFailures = 1;
    expect(answerCharacterQuestion(hero, "¿Cuál es mi iniciativa?").text).toContain("+4");
    expect(answerCharacterQuestion(hero, "¿Cuál es mi velocidad?").text).toContain("30 ft.");
    expect(answerCharacterQuestion(hero, "¿Cuántos éxitos y fallos de muerte tengo?").text).toContain("2 successes and 1 failure");
  });

  it("reports remaining hit dice when tracked", () => {
    const hero = character();
    hero.sheet.hitDice = "3d8";
    hero.sheet.hitDiceRemaining = { d8: 2 };
    expect(answerCharacterQuestion(hero, "¿Cuántos dados de golpe me quedan?").text).toContain("2 d8");
  });

  it("answers special senses and recorded defenses from character traits", () => {
    const hero = character();
    hero.sheet.traits = [
      { id: "darkvision", name: "Darkvision", description: "You can see in darkness.", kind: "sense" },
      { id: "fire-resistance", name: "Fire Resistance", description: "You resist fire damage.", kind: "resistance" },
    ];
    expect(answerCharacterQuestion(hero, "¿Qué sentidos especiales tengo?").text).toContain("Darkvision");
    expect(answerCharacterQuestion(hero, "¿Qué resistencias tengo?").text).toContain("Fire Resistance");
  });

  it("lists recorded spells and explains a spell already on the character sheet", () => {
    const hero = character();
    hero.sheet.spellLevels[1].spells.push({
      id: "healing-word", name: "Healing Word", description: "A creature regains hit points.",
      damage: "1d4", damageType: "healing", rollMode: "neither",
    });
    expect(answerCharacterQuestion(hero, "¿Qué conjuros tengo?").text).toContain("Healing Word");
    expect(answerCharacterQuestion(hero, "¿Qué hace el conjuro Healing Word?").text).toContain("A creature regains hit points.");
  });
});


describe("spoken queries for traits, proficiencies and equipment details", () => {
  it("lists languages and recorded proficiencies", () => {
    const hero = character();
    hero.sheet.languages = "Common, Elvish";
    hero.sheet.tools = "Thieves' tools";
    hero.sheet.skills.athletics.proficient = true;
    expect(answerCharacterQuestion(hero, "¿Qué idiomas hablo?").text).toContain("Common, Elvish");
    expect(answerCharacterQuestion(hero, "¿Qué competencias tengo?").text).toContain("Thieves' tools");
    expect(answerCharacterQuestion(hero, "¿Qué competencias tengo?").text).toContain("Athletics");
  });

  it("lists traits and explains a recorded magic item", () => {
    const hero = character();
    hero.sheet.traits = [{ id: "fey-ancestry", name: "Fey Ancestry", description: "Advantage against being charmed.", kind: "racial" }];
    hero.sheet.items.push({
      id: "wand", name: "Wand of Magic Missiles", quantity: "1",
      notes: "This wand has 7 charges and casts Magic Missile.",
      charges: 5, maxCharges: 7, equipped: true,
    });
    expect(answerCharacterQuestion(hero, "¿Qué rasgos tengo?").text).toContain("Fey Ancestry");
    expect(answerCharacterQuestion(hero, "¿Qué hace Wand of Magic Missiles?").text).toContain("7 charges");
    expect(answerCharacterQuestion(hero, "¿Cuántas cargas tiene Wand of Magic Missiles?").text).toContain("5 of 7");
  });
});


describe("spoken inspiration and death-save tracking", () => {
  it.each([
    ["Marca un éxito de muerte", { kind: "deathSave", result: "success", operation: "add" }],
    ["Añade un fallo de muerte", { kind: "deathSave", result: "failure", operation: "add" }],
    ["Quita un éxito de muerte", { kind: "deathSave", result: "success", operation: "remove" }],
    ["Reinicia salvaciones de muerte", { kind: "deathSave", result: "success", operation: "reset" }],
    ["Mark a death save success", { kind: "deathSave", result: "success", operation: "add" }],
    ["Remove a death save failure", { kind: "deathSave", result: "failure", operation: "remove" }],
    ["¿Tengo inspiración?", { kind: "inspiration", operation: "query" }],
    ["Gasta inspiración", { kind: "inspiration", operation: "use" }],
    ["Recupera inspiración", { kind: "inspiration", operation: "restore" }],
  ] as const)("recognizes %s", (transcript, expected) => {
    expect(parseCharacterTrackingVoiceCommand(transcript)).toEqual(expected);
  });
});


describe("spoken temporary hit point commands", () => {
  it.each([
    ["Gain 5 temporary hit points", "temporary", 5],
    ["Receive 3 temp hit points", "temporary", 3],
    ["Gana 5 puntos de golpe temporales", "temporary", 5],
    ["Pon 7 puntos temporales", "temporary", 7],
    ["Cura 4 puntos de golpe", "heal", 4],
    ["Recibo 6 puntos de daño", "damage", 6],
    ["Recibí 10 de daño", "damage", 10],
    ["Recibo 10 de daño", "damage", 10],
  ] as const)("recognizes %s", (transcript, operation, amount) => {
    expect(parseHitPointCommand(transcript)).toEqual({ operation, amount });
  });
});


describe("spoken initiative rolls", () => {
  it.each(["Tira iniciativa", "Lanza una tirada de iniciativa", "Haz una prueba de iniciativa", "Roll initiative", "Make an initiative check"])(
    "recognizes %s",
    (transcript) => expect(isInitiativeRollCommand(transcript)).toBe(true),
  );
  it("does not mistake an initiative question for a roll", () => {
    expect(isInitiativeRollCommand("¿Cuál es mi iniciativa?")).toBe(false);
  });
});


describe("spoken death saving throw rolls", () => {
  it.each([
    "Tira una salvación contra muerte",
    "Lanza salvación de muerte",
    "Haz una tirada de salvación contra muerte",
    "Roll a death saving throw",
    "Make a death save",
  ])("recognizes %s", (transcript) => {
    expect(isDeathSaveRollCommand(transcript)).toBe(true);
  });
  it("does not mistake a death-save status question for a roll", () => {
    expect(isDeathSaveRollCommand("¿Cuántos éxitos y fallos de muerte tengo?")).toBe(false);
  });
});


describe("damage phrases are never inventory commands", () => {
  it.each([
    "Recibí 10 de daño",
    "Recibo 10 de daño",
    "Recibí 6 puntos de daño",
    "Me hicieron 8 de daño",
    "Sufro 4 puntos de daño",
  ])("does not add damage as an item: %s", (transcript) => {
    expect(parseHitPointCommand(transcript)).toMatchObject({ operation: "damage" });
    expect(parseInventoryCommand(character(), transcript)).toBeNull();
  });

  it("continues to recognize an actual inventory addition", () => {
    expect(parseInventoryCommand(character(), "Recibí 10 pociones")).toMatchObject({
      operation: "add", quantity: 10, itemName: "pociones",
    });
  });
});


describe("spoken section navigation in Spanish", () => {
  it.each([
    ["Abre mochila", { action: "open", section: "Backpack" }],
    ["Cierra mochila", { action: "close", section: "Backpack" }],
    ["Cierra la mochila", { action: "close", section: "Backpack" }],
    ["Cierra combate", { action: "close", section: "Combat" }],
    ["Cierra todo", { action: "closeAll" }],
    ["Cierra todas las secciones", { action: "closeAll" }],
    ["Abre todo", { action: "openAll" }],
  ] as const)("recognizes %s", (transcript, expected) => {
    expect(parseSectionNavigationCommand(transcript)).toEqual(expected);
  });
});
