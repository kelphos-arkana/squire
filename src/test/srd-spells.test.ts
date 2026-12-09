import { describe, expect, it } from "vitest";
import { SRD } from "@/lib/srd";

const spells = SRD.filter((entry) => entry.category === "spell");

describe("complete SRD 5.1 spell catalog", () => {
  it("contains all 319 spells and no duplicate names", () => {
    expect(spells).toHaveLength(319);
    expect(new Set(spells.map((spell) => spell.name)).size).toBe(319);
  });

  it("includes the eight SRD spellcasting class lists", () => {
    const expected = ["Bard", "Cleric", "Druid", "Paladin", "Ranger", "Sorcerer", "Warlock", "Wizard"];
    const classes = new Set(spells.flatMap((spell) => spell.spell?.classes ?? []));
    expect([...classes].sort()).toEqual(expected.sort());
    for (const className of expected) {
      expect(spells.filter((spell) => spell.spell?.classes?.includes(className)).length).toBeGreaterThan(0);
    }
  });

  it("preserves the spell data used by the roll dialog", () => {
    const fireBolt = spells.find((spell) => spell.name === "Fire Bolt");
    expect(fireBolt?.spell).toMatchObject({ rollMode: "attack", damage: "1d10", damageType: "fire" });

    const fireball = spells.find((spell) => spell.name === "Fireball");
    expect(fireball?.spell).toMatchObject({ rollMode: "save", saveAbility: "Dexterity", damage: "8d6", damageType: "fire" });

    const magicMissile = spells.find((spell) => spell.name === "Magic Missile");
    expect(magicMissile?.spell).toMatchObject({ rollMode: "neither", damage: "3d4+3", damageType: "force" });

    const cureWounds = spells.find((spell) => spell.name === "Cure Wounds");
    expect(cureWounds?.spell).toMatchObject({ rollMode: "neither", damage: "1d8", damageType: "healing", damageAbilityModifier: true });

    const sleep = spells.find((spell) => spell.name === "Sleep");
    expect(sleep?.spell).toMatchObject({ rollMode: "neither", damage: "5d8", damageType: "hit points affected" });
  });
});
