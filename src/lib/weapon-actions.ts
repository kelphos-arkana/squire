import { uid, type AbilityKey, type Character } from "./character";
import { abilityModifier, synchronize } from "./statistics";
import { SRD } from "./srd";
import { homebrewStore } from "./catalog";

function weaponDetails(entry: (typeof SRD)[number]) {
  const details = entry.details ?? [];
  const category = details.find(([label]) => label.toLowerCase() === "category")?.[1]?.toLowerCase() ?? "";
  const properties = details.find(([label]) => label.toLowerCase() === "properties")?.[1]?.toLowerCase() ?? "";
  return { category, properties };
}

function defaultAbility(character: Character, weaponName: string, category: string, properties: string): AbilityKey {
  const hasMonkLevels = character.classes.some((entry) => entry.name.toLowerCase() === "monk" && (Number.parseInt(entry.level, 10) || 0) > 0);
  const monkWeapon = weaponName.toLowerCase() === "shortsword" || (category.includes("simple melee") && !properties.includes("heavy") && !properties.includes("two-handed"));
  if (hasMonkLevels && monkWeapon) return "dex";
  if (properties.includes("finesse")) {
    const str = Number.parseInt(character.sheet.abilities.str.score, 10) || 10;
    const dex = Number.parseInt(character.sheet.abilities.dex.score, 10) || 10;
    return abilityModifier(dex) > abilityModifier(str) ? "dex" : "str";
  }
  return category.includes("ranged") ? "dex" : "str";
}

function isProficient(character: Character, weaponName: string, category: string): boolean {
  const text = character.sheet.otherProficiencies.toLowerCase();
  const name = weaponName.toLowerCase();
  if (text.includes(name) || text.includes(`${name}s`) || text.includes(`${name}es`)) return true;
  if (text.includes("simple and martial weapons")) return true;
  if (category.includes("simple") && text.includes("simple weapons")) return true;
  if (category.includes("martial") && text.includes("martial weapons")) return true;
  return text.includes("all weapons");
}

/**
 * Keeps catalog weapons in the character's combat list. Generated actions are tied to
 * their backpack item so removing that item also removes only its generated action.
 */
export function synchronizeWeaponActions(character: Character): Character {
  if (character.system !== "dnd5e") return character;
  const entries = [...SRD, ...homebrewStore.list()];
  const weapons = character.sheet.items.flatMap((item) => {
    if (!item.origin || item.equipped === false || (Number.parseInt(item.quantity, 10) || 0) <= 0) return [];
    const entry = entries.find((candidate) => candidate.id === item.origin?.entryId && candidate.category === "weapon");
    return entry ? [{ item, entry }] : [];
  });
  const activeItemIds = new Set(weapons.map(({ item }) => item.id));
  let attacks = character.sheet.attacks.filter((attack) => !attack.sourceItemId || activeItemIds.has(attack.sourceItemId));
  const links = { ...(character.statistics?.links ?? {}) };
  const removedGenerated = character.sheet.attacks.filter((attack) => attack.sourceItemId && !activeItemIds.has(attack.sourceItemId));
  removedGenerated.forEach((attack) => { delete links[attack.id]; });
  let changed = attacks.length !== character.sheet.attacks.length;
  for (const { item, entry } of weapons) {
    const existing = attacks.find((attack) => attack.sourceItemId === item.id);
    if (existing) continue;
    const { category, properties } = weaponDetails(entry);
    const ability = item.weaponAbility ?? defaultAbility(character, entry.name, category, properties);
    const proficient = isProficient(character, entry.name, category);
    const damage = entry.damage ?? "";
    attacks = [...attacks, {
      id: uid(),
      sourceItemId: item.id,
      origin: item.origin,
      name: item.name,
      bonus: "",
      damage,
      damageType: entry.damageType ?? "",
      effects: properties ? `Weapon properties: ${properties}.` : "",
      saveRequired: false,
      saveAbility: "",
      saveDC: "",
      attackDie: "d20",
      rollMode: "attack" as const,
      attackModifier: "",
      damageModifier: "",
    }];
    links[attacks[attacks.length - 1]!.id] = { ability, proficient };
    changed = true;
  }
  if (!changed) return character;
  const next: Character = {
    ...character,
    sheet: { ...character.sheet, attacks },
    statistics: { ...(character.statistics ?? { version: 1 as const, values: {} }), links },
  };
  return synchronize(next);
}
