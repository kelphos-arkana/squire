import type { Character } from "./character";

/** Combat facts must come from the selected weapon/attack, not guessed from its name. */
export interface FightingStyleContext {
  rangedWeaponAttack?: boolean;
  meleeWeaponAttack?: boolean;
  oneHandedMeleeWeapon?: boolean;
  wieldingOtherWeapon?: boolean;
  wearingArmor?: boolean;
  offhandAttack?: boolean;
  hasShield?: boolean;
  allyWithin5Feet?: boolean;
  reactionAvailable?: boolean;
}

export interface FightingStyleEffects {
  attackBonus: number;
  damageBonus: number;
  armorClassBonus: number;
  addAbilityModifierToOffhandDamage: boolean;
  rerollDamageOnesAndTwos: boolean;
  protectionReactionAvailable: boolean;
  imposeDisadvantageWithProtection: boolean;
}

/** Returns only effects whose required circumstances were explicitly supplied. */
export function getFightingStyleEffects(
  character: Character,
  context: FightingStyleContext = {},
): FightingStyleEffects {
  const styles = (character.sheet.classChoices ?? [])
    .filter((choice) => choice.category === "fighting-style")
    .map((choice) => choice.name.trim().toLowerCase());

  const has = (name: string) => styles.includes(name);
  const protectionReactionAvailable = has("protection")
    && context.hasShield === true
    && context.allyWithin5Feet === true
    && context.reactionAvailable === true;

  return {
    attackBonus: has("archery") && context.rangedWeaponAttack === true ? 2 : 0,
    damageBonus: has("dueling")
      && context.meleeWeaponAttack === true
      && context.oneHandedMeleeWeapon === true
      && context.wieldingOtherWeapon !== true
      ? 2 : 0,
    armorClassBonus: has("defense") && context.wearingArmor === true ? 1 : 0,
    addAbilityModifierToOffhandDamage: has("two-weapon fighting") && context.offhandAttack === true,
    rerollDamageOnesAndTwos: has("great weapon fighting") && context.meleeWeaponAttack === true,
    protectionReactionAvailable,
    imposeDisadvantageWithProtection: protectionReactionAvailable,
  };
}

/** Great Weapon Fighting rerolls each damage die result of 1 or 2 once. */
export function applyGreatWeaponFighting(
  rolls: number[],
  rollAgain: () => number,
  dieSides: number,
): number[] {
  if (!Number.isInteger(dieSides) || dieSides < 2) throw new Error("Invalid damage die.");
  return rolls.map((value) => {
    if (!Number.isInteger(value) || value < 1 || value > dieSides) {
      throw new Error("Damage roll contains a value outside the die.");
    }
    if (value > 2) return value;
    const replacement = rollAgain();
    if (!Number.isInteger(replacement) || replacement < 1 || replacement > dieSides) {
      throw new Error("Replacement roll is outside the die.");
    }
    return replacement;
  });
}

const METAMAGIC_COSTS: Record<string, number> = {
  "careful spell": 1,
  "distant spell": 1,
  "empowered spell": 1,
  "extended spell": 1,
  "heightened spell": 3,
  "quickened spell": 2,
  "subtle spell": 1,
};

/** Twinned Spell costs 1 point for a cantrip, otherwise the spell's level. */
export function metamagicPointCost(name: string, spellLevel = 0): number | null {
  const key = name.trim().toLowerCase();
  if (key === "twinned spell") {
    if (!Number.isInteger(spellLevel) || spellLevel < 0 || spellLevel > 9) return null;
    return Math.max(1, spellLevel);
  }
  return METAMAGIC_COSTS[key] ?? null;
}

export function canSpendMetamagic(
  character: Character,
  name: string,
  spellLevel = 0,
): boolean {
  const cost = metamagicPointCost(name, spellLevel);
  if (cost === null) return false;
  const resource = (character.sheet.classResources ?? []).find(
    (entry) => entry.name.toLowerCase() === "sorcery points",
  );
  return Boolean(resource && resource.current >= cost);
}
