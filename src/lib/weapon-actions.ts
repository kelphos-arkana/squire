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

export function equipmentCompatibilityError(character: Character, itemId: string): string | null {
  const target = character.sheet.items.find(item => item.id === itemId);
  if (!target) return "This item is no longer in your backpack.";
  const catalog = [...SRD, ...homebrewStore.list()];
  const compact = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const entry = catalog.find(candidate => candidate.id === target.origin?.entryId) ?? catalog.find(candidate => ["weapon", "armor", "shield"].includes(candidate.category) && compact(candidate.name) === compact(target.name));
  const isAmmo = entry?.category === "gear" && (entry.details?.some(([label, value]) => label.toLowerCase() === "item type" && value.toLowerCase() === "ammo") || /arrow|crossbow bolt|blowgun needle|sling bullet/i.test(entry.name));
  if (isAmmo) return null;
  if (!entry || !["weapon", "armor", "shield"].includes(entry.category)) return "This item cannot be equipped automatically yet.";

  if (entry.category === "armor") {
    const alreadyWorn = character.sheet.items.some(item => item.id !== target.id && item.equipped === true &&
      (catalog.some(candidate => candidate.id === item.origin?.entryId && candidate.category === "armor") || catalog.some(candidate => candidate.category === "armor" && compact(candidate.name) === compact(item.name))));
    return alreadyWorn ? "You are already wearing armor. Unequip it before equipping another armor." : null;
  }

  const handsRequired = (candidate: (typeof catalog)[number]) => {
    if (candidate.category === "shield") return 1;
    const properties = candidate.details?.find(([label]) => label.toLowerCase() === "properties")?.[1]?.toLowerCase() ?? "";
    return properties.includes("two-handed") ? 2 : 1;
  };
  const current = character.sheet.items
    .filter(item => item.id !== target.id && item.equipped === true)
    .map(item => catalog.find(candidate => candidate.id === item.origin?.entryId) ??
      catalog.find(candidate => ["weapon", "shield"].includes(candidate.category) && candidate.name.toLowerCase().replace(/[^a-z0-9]/g, "") === item.name.toLowerCase().replace(/[^a-z0-9]/g, "")))
    .filter((candidate): candidate is (typeof catalog)[number] => Boolean(candidate && (candidate.category === "weapon" || candidate.category === "shield")));
  const usedHands = current.reduce((sum, candidate) => sum + handsRequired(candidate), 0);
  if (usedHands + handsRequired(entry) > 2) {
    const hasShield = current.some(candidate => candidate.category === "shield");
    const hasTwoHanded = current.some(candidate => candidate.category === "weapon" && handsRequired(candidate) === 2);
    if (entry.category === "shield" && hasTwoHanded) return "You cannot equip a shield while wielding a two-handed weapon. Unequip that weapon first.";
    if (entry.category === "weapon" && handsRequired(entry) === 2 && hasShield) return "You cannot equip a two-handed weapon while using a shield. Unequip the shield first.";
    return "You do not have a free hand for this equipment. Unequip another weapon or shield first.";
  }
  return null;
}

/**
 * Keeps catalog weapons in the character's combat list. Generated actions are tied to
 * their backpack item so removing that item also removes only its generated action.
 */
/** Synchronizes worn armor and shield bonuses with the character's derived AC configuration. */
export function synchronizeEquipmentArmor(character: Character): Character {
  if (character.system !== "dnd5e" || !character.statistics) return character;
  const catalog = [...SRD, ...homebrewStore.list()];
  const equipped = character.sheet.items.filter(item => item.equipped === true);
  const resolve = (item: typeof equipped[number]) =>
    catalog.find(entry => entry.id === item.origin?.entryId) ??
    catalog.find(entry => ["armor", "shield"].includes(entry.category) && entry.name.toLowerCase().replace(/[^a-z0-9]/g, "") === item.name.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const armorItem = equipped.find(item => resolve(item)?.category === "armor");
  const shieldItem = equipped.find(item => resolve(item)?.category === "shield");
  const previous = character.statistics.armor ?? { rule: "unarmored" as const, base: "10", shield: "0", itemId: "" };
  let nextArmor = { ...previous };
  if (armorItem) {
    const entry = resolve(armorItem)!;
    const category = entry.details?.find(([label]) => label.toLowerCase() === "category")?.[1]?.toLowerCase() ?? "";
    const acText = entry.details?.find(([label]) => label.toLowerCase() === "armor class")?.[1] ?? "10";
    const base = /^(\d+)/.exec(acText.trim())?.[1] ?? "10";
    const rule = category.includes("heavy") ? "heavy" : category.includes("medium") ? "medium" : "light";
    const type = entry.name.toLowerCase().replace(/ armor$/, "").replace(/[^a-z0-9]+/g, "-");
    nextArmor = { ...nextArmor, rule, base, type, itemId: armorItem.id };
  } else if (previous.itemId) {
    nextArmor = { ...nextArmor, rule: "unarmored", base: "10", type: "unarmored", itemId: "" };
  }
  if (shieldItem) {
    const shieldEntry = resolve(shieldItem);
    const shieldBonus = shieldEntry?.details?.find(([label]) => label.toLowerCase() === "armor class")?.[1] ?? "+2";
    nextArmor.shield = String(Number.parseInt(shieldBonus.replace(/^\+/, ""), 10) || 2);
    nextArmor.shieldItemId = shieldItem.id;
  } else if (previous.shieldItemId) {
    nextArmor.shield = "0";
    delete nextArmor.shieldItemId;
  }
  if (JSON.stringify(previous) === JSON.stringify(nextArmor)) return character;
  return synchronize({ ...character, statistics: { ...character.statistics, armor: nextArmor } });
}

export function ammoTypeForWeapon(weapon: (typeof SRD)[number] | undefined): string | null {
  if (!weapon || weapon.category !== "weapon") return null;
  const explicit = weapon.details?.find(([label]) => label.toLowerCase() === "ammo")?.[1]?.trim();
  if (explicit) return explicit;
  const properties = weapon.details?.find(([label]) => label.toLowerCase() === "properties")?.[1]?.toLowerCase() ?? "";
  if (!properties.includes("ammunition")) return null;
  const name = weapon.name.toLowerCase();
  if (name.includes("crossbow")) return "Bolts";
  if (name.includes("blowgun")) return "Needles";
  if (name.includes("sling")) return "Sling bullets";
  if (name.includes("bow")) return "Arrows";
  return "Ammo";
}
export function normalizeAmmoType(value: string): string {
  const key = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  if (["arrow", "arrows", "flecha", "flechas"].includes(key)) return "arrows";
  if (["bolt", "bolts", "saeta", "saetas", "virote", "virotes"].includes(key)) return "bolts";
  if (["dart", "darts", "dardo", "dardos"].includes(key)) return "darts";
  if (["needle", "needles", "aguja", "agujas"].includes(key)) return "needles";
  if (["sling bullet", "sling bullets", "bala de honda", "balas de honda"].includes(key)) return "sling bullets";
  if (["stone", "stones", "piedra", "piedras"].includes(key)) return "stones";
  return key;
}
function ammoEntryType(entry: (typeof SRD)[number] | undefined): string | null {
  if (!entry || entry.category !== "gear") return null;
  if (entry.details?.some(([label, value]) => label.toLowerCase() === "item type" && value.toLowerCase() === "ammo")) {
    return entry.details.find(([label]) => label.toLowerCase() === "ammo type")?.[1]?.trim() ?? null;
  }
  const name = entry.name.toLowerCase();
  if (name.includes("arrow")) return "Arrows";
  if (name.includes("crossbow bolt")) return "Bolts";
  if (name.includes("blowgun needle")) return "Needles";
  if (name.includes("sling bullet")) return "Sling bullets";
  return null;
}
export function ammoStatus(character: Character, attackId: string) {
  const attack = character.sheet.attacks.find(entry => entry.id === attackId);
  const weaponItem = attack?.sourceItemId ? character.sheet.items.find(item => item.id === attack.sourceItemId) : undefined;
  const catalog = [...SRD, ...homebrewStore.list()];
  const weapon = weaponItem ? catalog.find(entry => entry.id === weaponItem.origin?.entryId) ?? catalog.find(entry => entry.category === "weapon" && entry.name.toLowerCase().replace(/[^a-z0-9]/g, "") === weaponItem.name.toLowerCase().replace(/[^a-z0-9]/g, "")) : undefined;
  const requiredType = ammoTypeForWeapon(weapon);
  if (!requiredType) return { requiredType: null, ammoItem: undefined, quantity: 0, available: false };
  const matches = character.sheet.items.flatMap(item => {
    const entry = catalog.find(candidate => candidate.id === item.origin?.entryId) ?? catalog.find(candidate => candidate.category === "gear" && candidate.name.toLowerCase() === item.name.toLowerCase());
    const type = ammoEntryType(entry);
    const legacyNameMatch = requiredType.toLowerCase() === "arrows" && item.name.toLowerCase().includes("arrow") ||
      requiredType.toLowerCase() === "bolts" && item.name.toLowerCase().includes("crossbow bolt") ||
      requiredType.toLowerCase() === "needles" && item.name.toLowerCase().includes("blowgun needle") ||
      requiredType.toLowerCase() === "sling bullets" && item.name.toLowerCase().includes("sling bullet");
    return (type ? normalizeAmmoType(type) === normalizeAmmoType(requiredType) : false) || legacyNameMatch
      ? [{ item, quantity: Number.parseInt(item.quantity, 10) || 0, equipped: item.equipped === true }]
      : [];
  });
  const ammoItem = matches.find(match => match.equipped && match.quantity > 0)?.item;
  return { requiredType, ammoItem, quantity: Number.parseInt(ammoItem?.quantity ?? "0", 10) || 0, available: matches.some(match => match.quantity > 0) };
}
export function ammoError(character: Character, attackId: string): string | null {
  const status = ammoStatus(character, attackId);
  if (!status.requiredType) return null;
  if (!status.ammoItem) return status.available ? "Equip " + status.requiredType + " before attacking with this weapon." : "You have no " + status.requiredType + ".";
  return null;
}
export function consumeWeaponAmmo(character: Character, attackId: string): Character {
  const status = ammoStatus(character, attackId);
  if (!status.requiredType || !status.ammoItem || status.quantity < 1) return character;
  return { ...character, sheet: { ...character.sheet, items: character.sheet.items.map(item => item.id === status.ammoItem!.id ? { ...item, quantity: String(status.quantity - 1) } : item) } };
}
export const bowAmmoStatus = ammoStatus;
export const bowAmmoError = ammoError;
export const consumeBowArrow = consumeWeaponAmmo;
export function synchronizeWeaponActions(character: Character): Character {
  if (character.system !== "dnd5e") return character;
  const entries = [...SRD, ...homebrewStore.list()];
  const weapons = character.sheet.items.flatMap((item) => {
    if (!item.origin || item.equipped !== true || (Number.parseInt(item.quantity, 10) || 0) <= 0) return [];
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
      damageParts: entry.damageParts,
      effects: [properties ? `Weapon properties: ${properties}.` : "", entry.effects ?? entry.description ?? ""].filter(Boolean).join(" "),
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
