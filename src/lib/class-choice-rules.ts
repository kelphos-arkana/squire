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
  attackTargetsAlly?: boolean;
  wieldingWithTwoHands?: boolean;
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
    && context.attackTargetsAlly === true
    && context.reactionAvailable === true;

  return {
    attackBonus: has("archery") && context.rangedWeaponAttack === true ? 2 : 0,
    damageBonus: has("dueling")
      && context.meleeWeaponAttack === true
      && context.oneHandedMeleeWeapon === true
      && context.wieldingOtherWeapon !== true
      ? 2 : 0,
    armorClassBonus: has("defense") && context.wearingArmor === true ? 1 : 0,
    addAbilityModifierToOffhandDamage: has("two-weapon fighting") && context.offhandAttack === true && context.wieldingOtherWeapon === true,
    rerollDamageOnesAndTwos: has("great weapon fighting") && context.meleeWeaponAttack === true && context.wieldingWithTwoHands === true,
    protectionReactionAvailable,
    imposeDisadvantageWithProtection: protectionReactionAvailable,
  };
}

/** Select the lowest-level available slot across a multiclass caster's shared slots and Pact Magic. */
export function chooseLowestSpellSlot(
  baseLevel: number,
  regularSlots: { level: number; current: number }[],
  pactSlot?: { level: number; current: number },
): { type: "regular" | "pact"; level: number } | null {
  if (!Number.isInteger(baseLevel) || baseLevel < 1 || baseLevel > 9) return null;
  const candidates: { type: "regular" | "pact"; level: number }[] = regularSlots
    .filter((slot) => Number.isInteger(slot.level) && slot.level >= baseLevel && slot.level <= 9 && slot.current > 0)
    .map((slot) => ({ type: "regular", level: slot.level }));
  if (pactSlot && Number.isInteger(pactSlot.level) && pactSlot.level >= baseLevel && pactSlot.level <= 9 && pactSlot.current > 0) {
    candidates.push({ type: "pact", level: pactSlot.level });
  }
  candidates.sort((a, b) => a.level - b.level || (a.type === b.type ? 0 : a.type === "regular" ? -1 : 1));
  return candidates[0] ?? null;
}

/** Great Weapon Fighting rerolls each eligible weapon damage die result of 1 or 2 once. */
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


export interface ClassChoiceEligibility {
  eligible: boolean;
  reason?: string;
}

function classLevel(character: Character, className: string): number {
  return character.classes
    .filter((entry) => entry.name.trim().toLowerCase() === className.toLowerCase())
    .reduce((sum, entry) => sum + (Number.parseInt(entry.level, 10) || 0), 0);
}

function hasCantrip(character: Character, name: string): boolean {
  return character.sheet.spellLevels[0]?.spells.some(
    (spell) => spell.name.trim().toLowerCase() === name.toLowerCase(),
  ) ?? false;
}

/** SRD 5.1 / 2014 prerequisites for the invocation choices currently listed in Squire. */
export function eldritchInvocationEligibility(
  character: Character,
  invocation: string,
): ClassChoiceEligibility {
  if (classLevel(character, "Warlock") < 2) {
    return { eligible: false, reason: "Requires Warlock level 2." };
  }
  const name = invocation.trim().toLowerCase();
  const warlockLevel = classLevel(character, "Warlock");
  const invocationCapacity = warlockLevel >= 18 ? 8 : warlockLevel >= 15 ? 7 : warlockLevel >= 12 ? 6 : warlockLevel >= 9 ? 5 : warlockLevel >= 7 ? 4 : warlockLevel >= 5 ? 3 : 2;
  const recordedInvocations = (character.sheet.classChoices ?? []).filter((choice) => choice.category === "invocation").length;
  if (recordedInvocations >= invocationCapacity) {
    return { eligible: false, reason: "You have already recorded the maximum number of Eldritch Invocations for your Warlock level." };
  }
  const hasPact = (pact: string) => (character.sheet.classChoices ?? []).some(
    (choice) => choice.category === "pact-boon" && choice.name.toLowerCase() === pact,
  );
  const requiresEldritchBlast = ["agonizing blast", "eldritch spear", "repelling blast"].includes(name);
  if (requiresEldritchBlast && !hasCantrip(character, "Eldritch Blast")) {
    return { eligible: false, reason: "Requires the Eldritch Blast cantrip." };
  }
  if (name === "book of ancient secrets" && !hasPact("pact of the tome")) {
    return { eligible: false, reason: "Requires Pact of the Tome." };
  }
  if (name === "voice of the chain master" && !hasPact("pact of the chain")) {
    return { eligible: false, reason: "Requires Pact of the Chain." };
  }
  if (name === "thirsting blade") {
    if (!hasPact("pact of the blade")) return { eligible: false, reason: "Requires Pact of the Blade." };
    if (warlockLevel < 5) return { eligible: false, reason: "Requires Warlock level 5." };
  }
  if (name === "whispers of the grave" && warlockLevel < 9) {
    return { eligible: false, reason: "Requires Warlock level 9." };
  }
  return { eligible: true };
}

export function eldritchInvocationDescription(name: string): string {
  switch (name.trim().toLowerCase()) {
    case "agonizing blast": return "When Eldritch Blast hits, add your Charisma modifier to its damage.";
    case "armor of shadows": return "You can cast Mage Armor on yourself at will without spending a spell slot or material components.";
    case "beast speech": return "You can cast Speak with Animals at will without spending a spell slot.";
    case "beguiling influence": return "You gain proficiency in Deception and Persuasion.";
    case "book of ancient secrets": return "Your Book of Shadows contains two 1st-level ritual spells; you can add other eligible rituals as you discover them.";
    case "devil's sight": return "You can see normally in darkness, including magical darkness, out to 120 feet.";
    case "eldritch sight": return "You can cast Detect Magic at will without spending a spell slot.";
    case "eldritch spear": return "Eldritch Blast has a range of 300 feet.";
    case "eyes of the rune keeper": return "You can read all writing.";
    case "fiendish vigor": return "You can cast False Life on yourself at will as a 1st-level spell.";
    case "mask of many faces": return "You can cast Disguise Self at will without spending a spell slot.";
    case "misty visions": return "You can cast Silent Image at will without spending a spell slot or material components.";
    case "repelling blast": return "When Eldritch Blast hits a creature, you can push it up to 10 feet away.";
    case "thirsting blade": return "When you take the Attack action with your pact weapon, you can attack twice instead of once.";
    case "voice of the chain master": return "You can communicate telepathically with your familiar and perceive through its senses while on the same plane.";
    case "whispers of the grave": return "You can cast Speak with Dead at will without spending a spell slot.";
    default: return "";
  }
}

export function pactBoonDescription(name: string): string {
  switch (name.trim().toLowerCase()) {
    case "pact of the chain":
      return "You learn find familiar and can cast it as a ritual. The spell does not count against spells known; its familiar gains the Pact of the Chain options and special attack rules.";
    case "pact of the blade":
      return "You can create a pact weapon in your hand or bond with a magic weapon. The pact weapon disappears if it is more than 5 feet away for 1 minute.";
    case "pact of the tome":
      return "Your Book of Shadows grants three cantrips from any class's spell lists. They count as warlock cantrips for you.";
    default:
      return "";
  }
}


/** Spend Sorcery Points for a selected Metamagic option without silently casting or altering a spell. */
export function spendMetamagicPoints(
  character: Character,
  name: string,
  spellLevel = 0,
): { character: Character; spent: number } {
  const cost = metamagicPointCost(name, spellLevel);
  if (cost === null) throw new Error("Unknown Metamagic option.");
  const resource = (character.sheet.classResources ?? []).find(
    (entry) => entry.name.toLowerCase() === "sorcery points",
  );
  if (!resource || resource.current < cost) throw new Error("Not enough Sorcery Points.");
  const resources = (character.sheet.classResources ?? []).map((entry) =>
    entry.id === resource.id ? { ...entry, current: entry.current - cost } : entry,
  );
  return {
    character: { ...character, sheet: { ...character.sheet, classResources: resources } },
    spent: cost,
  };
}


export function classChoiceEligibility(
  character: Character,
  category: "fighting-style" | "metamagic" | "pact-boon" | "invocation",
  name: string,
): ClassChoiceEligibility {
  const level = (className: string) => classLevel(character, className);
  if (category === "fighting-style") {
    const fighterLevel = level("Fighter");
    const paladinLevel = level("Paladin");
    const rangerLevel = level("Ranger");
    const styleCapacity = (fighterLevel >= 1 ? 1 : 0) + (fighterLevel >= 10 ? 1 : 0) + (paladinLevel >= 2 ? 1 : 0) + (rangerLevel >= 2 ? 1 : 0);
    const recordedStyles = (character.sheet.classChoices ?? []).filter((choice) => choice.category === "fighting-style").length;
    if (styleCapacity === 0) return { eligible: false, reason: "Fighting Styles require Fighter level 1, or Paladin/Ranger level 2." };
    if (recordedStyles >= styleCapacity) return { eligible: false, reason: "You have already recorded all Fighting Styles granted by your class levels." };
  }
  if (category === "metamagic") {
    const sorcererLevel = level("Sorcerer");
    const metamagicCapacity = sorcererLevel >= 17 ? 4 : sorcererLevel >= 10 ? 3 : sorcererLevel >= 3 ? 2 : 0;
    const recordedMetamagic = (character.sheet.classChoices ?? []).filter((choice) => choice.category === "metamagic").length;
    if (metamagicCapacity === 0) return { eligible: false, reason: "Metamagic requires Sorcerer level 3." };
    if (recordedMetamagic >= metamagicCapacity) return { eligible: false, reason: "You have already recorded all Metamagic options granted by your Sorcerer levels." };
  }
  if (category === "pact-boon") {
    if (level("Warlock") < 3) return { eligible: false, reason: "A Pact Boon requires Warlock level 3." };
    if ((character.sheet.classChoices ?? []).some((choice) => choice.category === "pact-boon")) return { eligible: false, reason: "A Warlock can choose only one Pact Boon." };
  }
  if (category === "invocation") return eldritchInvocationEligibility(character, name);
  return { eligible: true };
}


/** The SRD feat catalog currently contains Grappler; enforce any prerequisite we can parse safely. */
export function featPrerequisiteEligibility(
  character: Character,
  description: string,
): ClassChoiceEligibility {
  const strengthRequirement = /prerequisite:\s*strength\s*(\d+)/i.exec(description);
  if (strengthRequirement) {
    const required = Number(strengthRequirement[1]);
    const current = Number.parseInt(character.sheet.abilities.str.score, 10) || 0;
    if (current < required) {
      return { eligible: false, reason: `Requires Strength ${required}; current Strength is ${current}.` };
    }
  }
  return { eligible: true };
}

/** SRD spell descriptions label concentration explicitly; custom descriptions can use the same keyword. */
export function spellRequiresConcentration(description: string): boolean {
  if (/\b(?:no|without|does not require|doesn.t require) concentration\b/i.test(description)) return false;
  return /\bconcentration\b/i.test(description);
}
