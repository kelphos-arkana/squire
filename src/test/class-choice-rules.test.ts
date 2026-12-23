import { describe, expect, it } from "vitest";
import { emptySheet, newCharacter } from "@/lib/character";
import { calculations } from "@/lib/statistics";
import { parseSpellCommand } from "@/lib/voice-assistant";
import {
  applyGreatWeaponFighting,
  canSpendMetamagic,
  chooseLowestSpellSlot,
  getFightingStyleEffects,
  metamagicPointCost,
} from "@/lib/class-choice-rules";

function characterWithChoices(names: string[]) {
  const character = newCharacter({ name: "Test", image: "" });
  return {
    ...character,
    sheet: {
      ...emptySheet(),
      classChoices: names.map((name, index) => ({
        id: String(index),
        category: name.toLowerCase().endsWith("spell") ? "metamagic" as const : "fighting-style" as const,
        name,
        description: "",
      })),
    },
  };
}

describe("Fighting Style rules", () => {
  it("applies Archery only to ranged weapon attacks", () => {
    const character = characterWithChoices(["Archery"]);
    expect(getFightingStyleEffects(character, { rangedWeaponAttack: true }).attackBonus).toBe(2);
    expect(getFightingStyleEffects(character, { rangedWeaponAttack: false }).attackBonus).toBe(0);
  });

  it("applies Defense only while wearing armor and Dueling only with a one-handed melee weapon and no other weapon", () => {
    const character = characterWithChoices(["Defense", "Dueling"]);
    expect(getFightingStyleEffects(character, { wearingArmor: true }).armorClassBonus).toBe(1);
    expect(getFightingStyleEffects(character, { wearingArmor: false }).armorClassBonus).toBe(0);
    expect(getFightingStyleEffects(character, { meleeWeaponAttack: true, oneHandedMeleeWeapon: true }).damageBonus).toBe(2);
    expect(getFightingStyleEffects(character, { meleeWeaponAttack: true, oneHandedMeleeWeapon: true, wieldingOtherWeapon: true }).damageBonus).toBe(0);
  });

  it("adds the Two-Weapon Fighting ability modifier only to a real off-hand attack with another weapon", () => {
    const character = characterWithChoices(["Two-Weapon Fighting"]);
    expect(getFightingStyleEffects(character, { offhandAttack: true, wieldingOtherWeapon: false }).addAbilityModifierToOffhandDamage).toBe(false);
    expect(getFightingStyleEffects(character, { offhandAttack: true, wieldingOtherWeapon: true }).addAbilityModifierToOffhandDamage).toBe(true);
  });

  it("limits Protection to a shield, nearby ally and available reaction", () => {
    const character = characterWithChoices(["Protection"]);
    expect(getFightingStyleEffects(character, { hasShield: true, allyWithin5Feet: true, attackTargetsAlly: true, reactionAvailable: true }).protectionReactionAvailable).toBe(true);
    expect(getFightingStyleEffects(character, { hasShield: true, allyWithin5Feet: true, attackTargetsAlly: true, reactionAvailable: false }).protectionReactionAvailable).toBe(false);
  });

  it("rerolls only damage dice showing 1 or 2 for Great Weapon Fighting", () => {
    expect(applyGreatWeaponFighting([1, 2, 3, 6], () => 5, 6)).toEqual([5, 5, 3, 6]);
  });

  it("recognizes a versatile weapon wielded with two hands for Great Weapon Fighting but not Dueling", () => {
    const character = characterWithChoices(["Great Weapon Fighting", "Dueling"]);
    expect(getFightingStyleEffects(character, { meleeWeaponAttack: true, wieldingWithTwoHands: false, oneHandedMeleeWeapon: true }).rerollDamageOnesAndTwos).toBe(false);
    expect(getFightingStyleEffects(character, { meleeWeaponAttack: true, wieldingWithTwoHands: true, oneHandedMeleeWeapon: false }).rerollDamageOnesAndTwos).toBe(true);
    expect(getFightingStyleEffects(character, { meleeWeaponAttack: true, wieldingWithTwoHands: true, oneHandedMeleeWeapon: false }).damageBonus).toBe(0);
  });
});

describe("Multiclass spell slot selection", () => {
  it("uses the lowest available slot across regular and Pact Magic pools", () => {
    expect(chooseLowestSpellSlot(2, [{ level: 4, current: 2 }], { level: 3, current: 1 })).toEqual({ type: "pact", level: 3 });
    expect(chooseLowestSpellSlot(2, [{ level: 2, current: 1 }, { level: 4, current: 2 }], { level: 3, current: 1 })).toEqual({ type: "regular", level: 2 });
    expect(chooseLowestSpellSlot(2, [{ level: 2, current: 0 }], { level: 3, current: 0 })).toBeNull();
  });
});

describe("Metamagic costs", () => {
  it("uses fixed costs and the spell-level cost for Twinned Spell", () => {
    expect(metamagicPointCost("Quickened Spell")).toBe(2);
    expect(metamagicPointCost("Heightened Spell")).toBe(3);
    expect(metamagicPointCost("Twinned Spell", 0)).toBe(1);
    expect(metamagicPointCost("Twinned Spell", 3)).toBe(3);
    expect(metamagicPointCost("Unknown")).toBeNull();
  });

  it("checks available sorcery points before allowing Metamagic", () => {
    const character = characterWithChoices(["Quickened Spell"]);
    character.sheet.classResources = [{
      id: "sorcery",
      classId: "sorcerer",
      className: "Sorcerer",
      name: "Sorcery Points",
      current: 1,
      max: 3,
      recharge: "long",
    }];
    expect(canSpendMetamagic(character, "Quickened Spell")).toBe(false);
    character.sheet.classResources[0].current = 2;
    expect(canSpendMetamagic(character, "Quickened Spell")).toBe(true);
  });
});

import { classChoiceEligibility, eldritchInvocationDescription, eldritchInvocationEligibility, featPrerequisiteEligibility, pactBoonDescription, spendMetamagicPoints, spellRequiresConcentration } from "@/lib/class-choice-rules";

describe("Pact Boons and Eldritch Invocation prerequisites", () => {
  it("describes the three SRD Pact Boons", () => {
    expect(pactBoonDescription("Pact of the Chain")).toContain("find familiar");
    expect(pactBoonDescription("Pact of the Blade")).toContain("pact weapon");
    expect(pactBoonDescription("Pact of the Tome")).toContain("three cantrips");
    expect(eldritchInvocationDescription("Agonizing Blast")).toContain("Charisma modifier");
    expect(eldritchInvocationDescription("Thirsting Blade")).toContain("attack twice");
  });

  it("checks Warlock level and named invocation prerequisites", () => {
    const character = newCharacter({ name: "Warlock", image: "" });
    character.classes = [{ id: "w", name: "Warlock", level: "2" }];
    expect(eldritchInvocationEligibility(character, "Agonizing Blast").eligible).toBe(false);
    character.sheet.spellLevels[0].spells.push({
      id: "eb", name: "Eldritch Blast", description: "", level: "0",
    });
    expect(eldritchInvocationEligibility(character, "Agonizing Blast").eligible).toBe(true);
    expect(eldritchInvocationEligibility(character, "Thirsting Blade").eligible).toBe(false);
    character.classes[0].level = "5";
    expect(eldritchInvocationEligibility(character, "Thirsting Blade").eligible).toBe(false);
    character.sheet.classChoices?.push({
      id: "blade", category: "pact-boon", name: "Pact of the Blade", description: "",
    });
    expect(eldritchInvocationEligibility(character, "Thirsting Blade").eligible).toBe(true);
  });

  it("enforces prerequisites for invocations tied to Pact Boons, Eldritch Blast and Warlock level", () => {
    const character = newCharacter({ name: "Warlock", image: "" });
    character.classes = [{ id: "w", name: "Warlock", level: "8" }];
    character.sheet.spellLevels[0].spells.push({ id: "eb", name: "Eldritch Blast", description: "", level: "0" });

    expect(eldritchInvocationEligibility(character, "Eldritch Spear").eligible).toBe(true);
    expect(eldritchInvocationEligibility(character, "Repelling Blast").eligible).toBe(true);
    expect(eldritchInvocationEligibility(character, "Voice of the Chain Master").eligible).toBe(false);
    expect(eldritchInvocationEligibility(character, "Whispers of the Grave").eligible).toBe(false);

    character.sheet.classChoices?.push({ id: "chain", category: "pact-boon", name: "Pact of the Chain", description: "" });
    expect(eldritchInvocationEligibility(character, "Voice of the Chain Master").eligible).toBe(true);
    character.classes[0].level = "9";
    expect(eldritchInvocationEligibility(character, "Whispers of the Grave").eligible).toBe(true);
  });
});


describe("Class choice eligibility and resource spending", () => {
  it("requires the correct class level for styles, Metamagic and Pact Boons", () => {
    const character = newCharacter({ name: "Adventurer", image: "" });
    expect(classChoiceEligibility(character, "fighting-style", "Defense").eligible).toBe(false);
    character.classes = [{ id: "fighter", name: "Fighter", level: "1" }];
    expect(classChoiceEligibility(character, "fighting-style", "Defense").eligible).toBe(true);
    character.classes = [{ id: "paladin", name: "Paladin", level: "1" }];
    expect(classChoiceEligibility(character, "fighting-style", "Defense").eligible).toBe(false);
    character.classes[0].level = "2";
    expect(classChoiceEligibility(character, "fighting-style", "Defense").eligible).toBe(true);
    character.classes = [{ id: "ranger", name: "Ranger", level: "1" }];
    expect(classChoiceEligibility(character, "fighting-style", "Defense").eligible).toBe(false);
    character.classes[0].level = "2";
    expect(classChoiceEligibility(character, "fighting-style", "Defense").eligible).toBe(true);
    expect(classChoiceEligibility(character, "metamagic", "Quickened Spell").eligible).toBe(false);
    character.classes.push({ id: "sorcerer", name: "Sorcerer", level: "3" });
    expect(classChoiceEligibility(character, "metamagic", "Quickened Spell").eligible).toBe(true);
    expect(classChoiceEligibility(character, "pact-boon", "Pact of the Tome").eligible).toBe(false);
    character.classes.push({ id: "warlock", name: "Warlock", level: "3" });
    expect(classChoiceEligibility(character, "pact-boon", "Pact of the Tome").eligible).toBe(true);
  });

  it("spends Sorcery Points only when enough are available", () => {
    const character = characterWithChoices(["Quickened Spell"]);
    character.sheet.classResources = [{
      id: "sorcery", classId: "sorcerer", className: "Sorcerer",
      name: "Sorcery Points", current: 3, max: 3, recharge: "long",
    }];
    const result = spendMetamagicPoints(character, "Quickened Spell");
    expect(result.spent).toBe(2);
    expect(result.character.sheet.classResources?.[0].current).toBe(1);
    expect(character.sheet.classResources[0].current).toBe(3);
    expect(() => spendMetamagicPoints(result.character, "Quickened Spell")).toThrow("Not enough Sorcery Points.");
  });
});


describe("Class choice limits", () => {
  it("limits Fighting Styles and Metamagic to the choices granted by class level", () => {
    const character = newCharacter({ name: "Fighter/Sorcerer", image: "" });
    character.classes = [
      { id: "fighter", name: "Fighter", level: "1" },
      { id: "sorcerer", name: "Sorcerer", level: "3" },
    ];
    character.sheet.classChoices = [
      { id: "archery", category: "fighting-style", name: "Archery", description: "" },
      { id: "careful", category: "metamagic", name: "Careful Spell", description: "" },
      { id: "quickened", category: "metamagic", name: "Quickened Spell", description: "" },
    ];
    expect(classChoiceEligibility(character, "fighting-style", "Defense").eligible).toBe(false);
    expect(classChoiceEligibility(character, "metamagic", "Twinned Spell").eligible).toBe(false);
    character.classes[0]!.level = "10";
    character.classes[1]!.level = "10";
    expect(classChoiceEligibility(character, "fighting-style", "Defense").eligible).toBe(true);
    expect(classChoiceEligibility(character, "metamagic", "Twinned Spell").eligible).toBe(true);
  });

  it("limits Pact Boons to one and Eldritch Invocations to the Warlock level allowance", () => {
    const character = newCharacter({ name: "Warlock", image: "" });
    character.classes = [{ id: "warlock", name: "Warlock", level: "2" }];
    character.sheet.classChoices = [
      { id: "one", category: "invocation", name: "Armor of Shadows", description: "" },
      { id: "two", category: "invocation", name: "Beast Speech", description: "" },
    ];
    expect(classChoiceEligibility(character, "invocation", "Devil's Sight").eligible).toBe(false);
    character.classes[0]!.level = "5";
    expect(classChoiceEligibility(character, "invocation", "Devil's Sight").eligible).toBe(true);
    character.classes[0]!.level = "3";
    character.sheet.classChoices?.push({ id: "pact", category: "pact-boon", name: "Pact of the Tome", description: "" });
    expect(classChoiceEligibility(character, "pact-boon", "Pact of the Blade").eligible).toBe(false);
  });
});

describe("Feat prerequisites and concentration detection", () => {
  it("enforces Grappler's Strength 13 prerequisite", () => {
    const character = newCharacter({ name: "Grappler", image: "" });
    character.sheet.abilities.str.score = "12";
    expect(featPrerequisiteEligibility(character, "Prerequisite: Strength 13.").eligible).toBe(false);
    character.sheet.abilities.str.score = "13";
    expect(featPrerequisiteEligibility(character, "Prerequisite: Strength 13.").eligible).toBe(true);
  });

  it("recognizes concentration in SRD and custom spell descriptions", () => {
    expect(spellRequiresConcentration("Concentration, up to 1 minute.")).toBe(true);
    expect(spellRequiresConcentration("Instantaneous; no concentration required.")).toBe(false);
    expect(spellRequiresConcentration("A simple instantaneous effect.")).toBe(false);
  });
});


describe("Defense Fighting Style armor class", () => {
  it("adds one AC only when armor is equipped", () => {
    const character = newCharacter({ name: "Defender", image: "" });
    character.sheet.classChoices?.push({ id: "defense", category: "fighting-style", name: "Defense", description: "" });
    character.statistics!.armor = { rule: "heavy", base: "16", shield: "0", itemId: "armor-1" };
    expect(calculations(character).find((entry) => entry.key === "sheet:ac")?.value).toBe("17");
    character.statistics!.armor.itemId = "";
    expect(calculations(character).find((entry) => entry.key === "sheet:ac")?.value).toBe("16");
  });
});


describe("Armor of Shadows", () => {
  it("uses Mage Armor's base AC only while the invocation is active and the character is unarmored", () => {
    const character = newCharacter({ name: "Warlock", image: "" });
    character.sheet.classChoices?.push({ id: "armor", category: "invocation", name: "Armor of Shadows", description: "" });
    character.statistics!.armor = { rule: "unarmored", base: "10", shield: "0", itemId: "" };
    character.sheet.mageArmorActive = true;
    expect(calculations(character).find((entry) => entry.key === "sheet:ac")?.value).toBe("13");
    character.sheet.mageArmorActive = false;
    expect(calculations(character).find((entry) => entry.key === "sheet:ac")?.value).toBe("10");
    character.sheet.mageArmorActive = true;
    character.statistics!.armor.itemId = "chain-mail";
    expect(calculations(character).find((entry) => entry.key === "sheet:ac")?.value).toBe("10");
  });
});

describe("Voice Metamagic casting commands", () => {
  it("parses an option before or after a spell slot request", () => {
    const character = newCharacter({ name: "Sorcerer", image: "" });
    character.sheet.spellLevels[3]!.spells.push({
      id: "fireball", name: "Fireball", description: "A burst of flame.", level: "3",
      damage: "8d6", damageType: "fire", rollMode: "save",
    });
    const direct = parseSpellCommand(character, "cast Fireball with Empowered Spell");
    expect(direct?.metamagicName).toBe("Empowered Spell");
    const withSlot = parseSpellCommand(character, "cast Fireball using level 3 slot with Empowered Spell");
    expect(withSlot?.metamagicName).toBe("Empowered Spell");
    expect(withSlot?.requestedSlotLevel).toBe(3);
    const slotBeforeMetamagic = parseSpellCommand(character, "cast Fireball with Empowered Spell using level 3 slot");
    expect(slotBeforeMetamagic?.metamagicName).toBe("Empowered Spell");
    expect(slotBeforeMetamagic?.requestedSlotLevel).toBe(3);
    character.sheet.spellLevels[2]!.spells.push({
      id: "invisibility", name: "Invisibility", description: "Concentration, up to 1 hour.", level: "2",
      rollMode: "neither",
    });
    expect(parseSpellCommand(character, "cast Invisibility with Subtle Spell")?.metamagicName).toBe("Subtle Spell");
  });
});
