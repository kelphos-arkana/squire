import { describe, expect, it } from "vitest";
import { emptySheet, newCharacter } from "@/lib/character";
import {
  applyGreatWeaponFighting,
  canSpendMetamagic,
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
        category: name === "Careful Spell" || name === "Twinned Spell" ? "metamagic" as const : "fighting-style" as const,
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

  it("limits Protection to a shield, nearby ally and available reaction", () => {
    const character = characterWithChoices(["Protection"]);
    expect(getFightingStyleEffects(character, { hasShield: true, allyWithin5Feet: true, reactionAvailable: true }).protectionReactionAvailable).toBe(true);
    expect(getFightingStyleEffects(character, { hasShield: true, allyWithin5Feet: true, reactionAvailable: false }).protectionReactionAvailable).toBe(false);
  });

  it("rerolls only damage dice showing 1 or 2 for Great Weapon Fighting", () => {
    expect(applyGreatWeaponFighting([1, 2, 3, 6], () => 5, 6)).toEqual([5, 5, 3, 6]);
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

import { eldritchInvocationEligibility, pactBoonDescription } from "@/lib/class-choice-rules";

describe("Pact Boons and Eldritch Invocation prerequisites", () => {
  it("describes the three SRD Pact Boons", () => {
    expect(pactBoonDescription("Pact of the Chain")).toContain("find familiar");
    expect(pactBoonDescription("Pact of the Blade")).toContain("pact weapon");
    expect(pactBoonDescription("Pact of the Tome")).toContain("three cantrips");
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
});
