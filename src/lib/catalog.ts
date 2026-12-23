// Content catalogs: official SRD 5.1 entries + player homebrew. Catalog entries never live inside a
// character; applying one copies data into the character (with an `origin` link) so edits stay isolated.
import { useSyncExternalStore } from "react";
import { ABILITIES, SKILLS, uid, type AbilityKey, type Character, type Dnd5eSheet, type Origin } from "./character";
import { SRD, SUBCLASS_LEVELS } from "./srd";

export const CATEGORIES = [
  ["race", "Races"], ["subrace", "Subraces"], ["class", "Classes"], ["subclass", "Subclasses"], ["background", "Backgrounds"], ["alignment", "Alignments"],
  ["skill", "Skills"], ["save", "Saving throws"], ["armorProf", "Armor proficiencies"], ["weaponProf", "Weapon proficiencies"], ["toolProf", "Tool proficiencies"], ["language", "Languages"],
  ["weapon", "Weapons"], ["armor", "Armor"], ["shield", "Shields"], ["gear", "Adventuring gear"], ["tool", "Tools and kits"], ["pack", "Packs"], ["otherEquipment", "Other equipment"],
  ["classFeature", "Class features"], ["racialTrait", "Racial traits"], ["backgroundFeature", "Background features"], ["feat", "Feats"], ["ability", "Other abilities"],
  ["spell", "Spells"],
] as const;
export type CategoryId = (typeof CATEGORIES)[number][0];
export const categoryLabel = (c: CategoryId) => CATEGORIES.find(([id]) => id === c)?.[1] ?? c;
export const GROUPS: Record<"identity" | "proficiencies" | "equipment" | "features" | "spells", CategoryId[]> = {
  identity: ["race", "subrace", "class", "subclass", "background", "alignment"],
  proficiencies: ["skill", "save", "armorProf", "weaponProf", "toolProf", "language"],
  equipment: ["weapon", "armor", "shield", "gear", "tool", "pack", "otherEquipment"],
  features: ["classFeature", "racialTrait", "backgroundFeature", "feat", "ability"],
  spells: ["spell"],
};

export type Source = "official" | "homebrew";
export const SOURCE_LABEL: Record<Source, string> = { official: "Official – SRD 5.1", homebrew: "Manual – Homebrew" };

/** Structured fields are optional so homebrew can be anything; they also feed future (optional) calculations. */
export interface StartingEquipmentItem { name: string; quantity?: number }
export interface StartingEquipmentOption { label: string; items: StartingEquipmentItem[]; pickFrom?: string[]; pickCount?: number }
export interface StartingEquipmentChoice { id: string; prompt: string; options?: StartingEquipmentOption[]; pickFrom?: string[]; pickCount?: number }
export interface StartingEquipment { fixed: StartingEquipmentItem[]; choices: StartingEquipmentChoice[] }

export interface CatalogEntry {
  id: string; source: Source; category: CategoryId; name: string;
  description?: string; parent?: string; details?: [string, string][];
  size?: string; speed?: string; hitDie?: string; saves?: AbilityKey[]; skills?: string[]; skillChoices?: string;
  abilityBonuses?: Partial<Record<AbilityKey, number>>; abilityBonusChoices?: { count: number; amount: number; exclude?: AbilityKey[] }; spellcasting?: AbilityKey | undefined;
  languages?: string; tools?: string; armorWeapons?: string; items?: string[]; startingEquipment?: StartingEquipment;
  traits?: { name: string; description: string; level?: string }[];
  damage?: string | undefined; damageType?: string | undefined; damageParts?: { damage: string; damageType: string }[];
  /** Initial stack size for custom ammunition items. */
  ammoQuantity?: number;
  spell?: { level: string; rollMode: "attack" | "save" | "both" | "neither"; saveAbility: string; damage: string; damageType: string; classes?: string[]; damageAbilityModifier?: boolean };
  // homebrew free fields
  values?: string; effects?: string; related?: string; notes?: string;
}

// Homebrew persistence — separate key from characters, shared by all characters.
const KEY = "squire.catalog.v1";
let cache: CatalogEntry[] | null = null;
const listeners = new Set<() => void>();
function load(): CatalogEntry[] {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) ?? "[]") as CatalogEntry[]; } catch { cache = []; }
  return cache;
}
function save(next: CatalogEntry[]) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* keep in memory */ }
  listeners.forEach((l) => l());
}
export const homebrewStore = {
  subscribe(l: () => void) { listeners.add(l); return () => listeners.delete(l); },
  list: load,
  upsert(entry: CatalogEntry) {
    const e = { ...entry, source: "homebrew" as const, id: entry.id || `hb:${uid()}` };
    const list = load();
    save(list.some((x) => x.id === e.id) ? list.map((x) => (x.id === e.id ? e : x)) : [...list, e]);
    return e;
  },
  remove(id: string) { save(load().filter((x) => x.id !== id)); },
  /** test helper */
  reset() { cache = null; },
};
const EMPTY: CatalogEntry[] = [];
export const useHomebrew = () => useSyncExternalStore(homebrewStore.subscribe, load, () => EMPTY);

export function searchCatalog(all: CatalogEntry[], { categories, query, source }: { categories: CategoryId[]; query: string; source: "all" | Source }) {
  const q = query.trim().toLowerCase();
  return all.filter((e) => categories.includes(e.category) && (source === "all" || e.source === source) && (!q || e.name.toLowerCase().includes(q) || (e.parent ?? "").toLowerCase().includes(q)));
}
export const allEntries = (homebrew: CatalogEntry[]) => [...SRD, ...homebrew];

// ---- Applying entries to a character ------------------------------------------------------------
export interface Change { id: string; label: string; detail: string; defaultOn: boolean; apply: (c: Character) => Character }
type TextKey = { [K in keyof Dnd5eSheet]: Dnd5eSheet[K] extends string ? K : never }[keyof Dnd5eSheet];
const FIELD_LABEL: Partial<Record<TextKey, string>> = { race: "Race", speed: "Speed", alignment: "Alignment", hitDice: "Hit dice", languages: "Languages", tools: "Tool proficiencies", otherProficiencies: "Other proficiencies", background: "Background" };
const sheet = (c: Character, patch: Partial<Dnd5eSheet>): Character => ({ ...c, sheet: { ...c.sheet, ...patch } });
const abilityLabel = (k: AbilityKey) => ABILITIES.find((a) => a.key === k)!.label;
const bonusText = (b: Partial<Record<AbilityKey, number>>) => Object.entries(b).map(([k, v]) => `${abilityLabel(k as AbilityKey)} +${v}`).join(", ");

/** Replace a single-value field; off by default when it would overwrite something different. */
function setChange(c: Character, key: TextKey, value: string): Change {
  const cur = c.sheet[key];
  return { id: `set-${key}`, label: `${FIELD_LABEL[key]}: ${value}`, detail: cur.trim() && cur !== value ? `Replaces your current value “${cur}”.` : "Field is empty or already matches.", defaultOn: !cur.trim() || cur === value, apply: (x) => sheet(x, { [key]: value }) };
}
/** Add text to a list-like field, keeping existing text. */
function appendChange(c: Character, key: TextKey, value: string): Change {
  const cur = c.sheet[key];
  return { id: `add-${key}-${value}`, label: `${FIELD_LABEL[key]}: add “${value}”`, detail: cur.trim() ? "Added on a new line; your current text is kept." : "Field is empty.", defaultOn: !cur.includes(value),
    apply: (x) => { const now = x.sheet[key]; return now.includes(value) ? x : sheet(x, { [key]: now.trim() ? `${now}\n${value}` : value }); } };
}
const traitChange = (name: string, kind: string, description: string, origin: Origin, level?: string): Change => ({
  id: `trait-${kind}-${name}`, label: `Traits & Abilities: add “${name}”`, detail: kind, defaultOn: true,
  apply: (x) => sheet(x, { traits: [...x.sheet.traits, { id: uid(), name, kind, description, ...(level ? { level } : {}), origin }] }) });
const itemChange = (name: string, notes: string, origin: Origin): Change => ({
  id: `item-${name}`, label: `Backpack: add “${name}”`, detail: "Adds a new item; existing items are untouched.", defaultOn: true,
  apply: (x) => sheet(x, { items: [...x.sheet.items, { id: uid(), name, quantity: "1", notes, origin }] }) });
const skillChange = (key: string): Change => ({ id: `skill-${key}`, label: `Skills: mark ${SKILLS.find((s) => s.key === key)?.label} proficient`, detail: "Modifier value is not changed.", defaultOn: true,
  apply: (x) => sheet(x, { skills: { ...x.sheet.skills, [key]: { value: "+0", ...x.sheet.skills[key], proficient: true } } }) });
const saveChange = (key: AbilityKey): Change => ({ id: `save-${key}`, label: `Saving throws: mark ${abilityLabel(key)} proficient`, detail: "Modifier value is not changed.", defaultOn: true,
  apply: (x) => sheet(x, { saves: { ...x.sheet.saves, [key]: { ...x.sheet.saves[key], proficient: true } } }) });

export function changesFor(entry: CatalogEntry, c: Character): Change[] {
  const origin: Origin = { source: entry.source, entryId: entry.id };
  const kindOf = `${categoryLabel(entry.category).replace(/s$/, "")}${entry.source === "homebrew" ? " (homebrew)" : ""}`;
  const desc = [entry.description, entry.values, entry.effects, entry.related && `Related: ${entry.related}`, entry.notes, ...(entry.details ?? []).map(([label, value]) => `${label}: ${value}`)].filter(Boolean).join("\n");
  const out: Change[] = [];
  const cat = entry.category;
  if (cat === "race") out.push(setChange(c, "race", entry.name));
  if (cat === "subrace") out.push(setChange(c, "race", entry.parent ? `${entry.name}` : entry.name));
  if (cat === "background") out.push(setChange(c, "background", entry.name));
  if (cat === "alignment") out.push(setChange(c, "alignment", entry.name));
  if (cat === "class") out.push({ id: "class", label: `Classes: add ${entry.name} (level 1)`, detail: c.classes.some((k) => k.name === entry.name) ? "You already have this class; it would be listed twice." : "Your existing classes are kept.", defaultOn: !c.classes.some((k) => k.name === entry.name),
    apply: (x) => ({ ...x, classes: [...x.classes, { id: uid(), name: entry.name, level: "1", hitDie: entry.hitDie, origin }] }) });
  if (cat === "subclass") out.push(traitChange(entry.name, `Subclass${entry.parent ? ` of ${entry.parent}` : ""}`, desc, origin));
  if (entry.speed) out.push(setChange(c, "speed", entry.speed));
  if (entry.hitDie) out.push(setChange(c, "hitDice", `1${entry.hitDie}`));
  if (["race", "class", "background"].includes(cat) && (entry.size || entry.abilityBonuses || entry.details?.length || entry.description)) out.push(traitChange(`${entry.name} details`, kindOf, [entry.description, entry.size && `Size: ${entry.size}`, entry.abilityBonuses && `Ability score increase: ${bonusText(entry.abilityBonuses)}`, ...(entry.details ?? []).map(([label, value]) => `${label}: ${value}`)].filter(Boolean).join("\n"), origin));
  entry.saves?.forEach((k) => out.push(saveChange(k)));
  entry.skills?.forEach((k) => out.push(skillChange(k)));
  if (entry.skillChoices) out.push(traitChange(`${entry.name} skill choices`, kindOf, `${entry.skillChoices}. Mark your chosen skills in the Skills section.`, origin));
  if (entry.languages) out.push(appendChange(c, "languages", entry.languages));
  if (entry.tools) out.push(appendChange(c, "tools", entry.tools));
  if (entry.armorWeapons) out.push(appendChange(c, "otherProficiencies", entry.armorWeapons));
  entry.items?.forEach((i) => out.push(itemChange(i, "", origin)));
  entry.traits?.forEach((t) => out.push(traitChange(t.name, kindOf, t.description, origin, t.level)));
  if (entry.spellcasting) { const ab = abilityLabel(entry.spellcasting); out.push({ id: "spellcasting", label: `Magic: add ${entry.name} spellcasting (${ab})`, detail: "Save DC and attack bonus stay blank for you to fill in.", defaultOn: true,
    apply: (x) => sheet(x, { spellLists: [...x.sheet.spellLists, { id: uid(), className: entry.name, ability: ab, saveDC: "", attackBonus: "", abilityKey: entry.spellcasting, origin }] }) }); }
  if (GROUPS.equipment.includes(cat)) {
    const notes = [entry.damage && `${entry.damage} ${entry.damageType ?? ""}`.trim(), ...(entry.details ?? []).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), desc].filter(Boolean).join("; ");
    out.push(itemChange(entry.name, notes, origin));
    if (entry.damage) out.push({ id: "attack", label: `Combat: add “${entry.name}” as a saved attack`, detail: "Attack bonus stays blank for you to fill in.", defaultOn: false,
      apply: (x) => sheet(x, { attacks: [...x.sheet.attacks, { id: uid(), name: entry.name, bonus: "", damage: entry.damage!, damageType: entry.damageType ?? "", damageParts: entry.damageParts, effects: desc, saveRequired: false, saveAbility: "", saveDC: "", attackDie: "d20", rollMode: "attack", origin }] }) });
  }
  if (["classFeature", "racialTrait", "backgroundFeature", "feat", "ability"].includes(cat)) out.push(traitChange(entry.name, `${kindOf}${entry.parent ? ` – ${entry.parent}` : ""}`, desc, origin));
  if (cat === "spell") {
    const sp = entry.spell ?? { level: "0", rollMode: "neither" as const, saveAbility: "", damage: entry.damage ?? "", damageType: entry.damageType ?? "" };
    const lvl = Math.min(9, Math.max(0, Number.parseInt(sp.level, 10) || 0));
    const details = (entry.details ?? []).map(([k, v]) => `${k}: ${v}`).join("\n");
    out.push({ id: "spell", label: `Magic: add “${entry.name}” to ${lvl === 0 ? "Cantrips" : `Level ${lvl}`}`, detail: "Uses the existing spell list; you can edit it there.", defaultOn: true,
      apply: (x) => {
        const spellList = x.sheet.spellLists.find((list) => sp.classes?.includes(list.className));
        const spellId = uid();
        const abilityKey = spellList?.abilityKey ?? ABILITIES.find((a) => a.label.toLowerCase() === spellList?.ability.toLowerCase() || a.key === spellList?.ability.toLowerCase())?.key;
        const next = sheet(x, { spellLevels: x.sheet.spellLevels.map((L, i) => (i === lvl ? { ...L, spells: [...L.spells, { id: spellId, name: entry.name, description: [desc, details].filter(Boolean).join("\n"), level: String(lvl), castingAttribute: spellList?.ability ?? "", attackDie: "d20", rollMode: sp.rollMode, saveAbility: sp.saveAbility, damage: sp.damage, damageType: sp.damageType, damageAbilityModifier: sp.damageAbilityModifier, origin }] } : L)) });
        if (!next.statistics || !spellList || !abilityKey) return next;
        return { ...next, statistics: { ...next.statistics, links: { ...next.statistics.links, [spellId]: { ability: abilityKey, proficient: true, spellListId: spellList.id } } } };
      } });
  }
  if (!out.length) out.push(traitChange(entry.name, kindOf, desc, origin));
  return out;
}
export const applyChanges = (c: Character, changes: Change[]) => changes.reduce((x, ch) => ch.apply(x), c);

function trackCatalogFeatures(c: Character, entry: CatalogEntry, source: "class" | "subclass", level: number): Character {
  const earned = (entry.traits ?? []).filter((feature) => !feature.level || (Number.parseInt(feature.level, 10) || 0) <= level);
  if (!earned.length) return c;
  const existing = c.sheet.classFeatures ?? [];
  const additions = earned
    .filter((feature) => !existing.some((current) => current.name.toLowerCase() === feature.name.toLowerCase() && current.source === source))
    .map((feature) => ({
      id: uid(),
      name: feature.name,
      source,
      description: feature.description,
      activation: "",
      usesMax: 0,
      usesCurrent: 0,
      recharge: "none" as const,
    }));
  return additions.length ? { ...c, sheet: { ...c.sheet, classFeatures: [...existing, ...additions] } } : c;
}

/** Skip benefit changes whose trait (same name and kind) the character already has. */
export function dedupeTraitChanges(c: Character, changes: Change[]): Change[] {
  const existing = new Set(c.sheet.traits.map((t) => `${t.name}||${t.kind}`));
  return changes.filter((ch) => {
    const m = ch.label.match(/Traits & Abilities: add “(.+)”$/);
    if (!m) return true;
    const k = `${m[1]!}||${ch.detail}`;
    if (existing.has(k)) return false;
    existing.add(k);
    return true;
  });
}

// ---- Initial character setup (creation screen) --------------------------------------------------
export interface InitialSetup {
  name: string; race: string; subrace: string; className: string; classLevel: string; subclass: string; background: string; alignment?: string; classSkills?: string[]; startingEquipmentSelections?: Record<string, string[]>; additionalClasses?: { name: string; level: string; subclass?: string; entry?: CatalogEntry; subclassEntry?: CatalogEntry }[]; hitPoints?: { method: "average" | "rolling"; constitutionModifier: number; levels: { className: string; level: number; hitDie: string; rolls: number[]; hp: number }[]; total: number };
  raceEntry?: CatalogEntry | undefined; subraceEntry?: CatalogEntry | undefined; classEntry?: CatalogEntry | undefined;
  abilityScores?: Partial<Record<AbilityKey, number>>; abilityChoices?: AbilityKey[]; abilityMethod?: "manual" | "rolling" | "pointBuy" | "standardArray";
  subclassEntry?: CatalogEntry | undefined; backgroundEntry?: CatalogEntry | undefined;
}
/**
 * Writes the initial-setup choices straight into the character's existing sheet fields. Accepts
 * either a catalog name (looked up in SRD + homebrew) or a full custom CatalogEntry produced by the
 * dedicated custom content editors. Custom values are character-specific: they are never added to
 * the homebrew catalog here.
 */
export function applyInitialSetup(base: Character, setup: InitialSetup): Character {
  const name = setup.name.trim();
  if (!name) return base;
  const level = Math.min(20, Math.max(1, Number.parseInt(setup.classLevel, 10) || 1));
  const custom = (category: CategoryId, value: string): CatalogEntry =>
    ({ id: `initial:${category}:${value.toLowerCase()}`, source: "homebrew", category, name: value });
  // Read the local catalog once; repeated localStorage parsing during character creation
  // made the final confirmation unnecessarily expensive on larger homebrew collections.
  const catalogEntries = allEntries(homebrewStore.list());
  const entryFor = (category: CategoryId, value: string, customEntry?: CatalogEntry): CatalogEntry | undefined => {
    if (customEntry && customEntry.name.trim() && (value.startsWith("custom:") || customEntry.name.trim() === value.trim())) return { ...customEntry, category };
    if (value.startsWith("custom:")) {
      const n = value.slice("custom:".length).trim();
      return n ? custom(category, n) : undefined;
    }
    const v = value.trim();
    if (!v) return undefined;
    return catalogEntries.find((e) => e.category === category && e.name === v) ?? custom(category, v);
  };

  let c: Character = { ...base, name };
  const race = entryFor("race", setup.race, setup.raceEntry);
  if (race) c = applyChanges(c, changesFor(race, c));
  const subrace = entryFor("subrace", setup.subrace, setup.subraceEntry);
  if (subrace) {
    // changesFor(subrace) would overwrite the race field with the subrace name; keep it as a trait instead.
    c = applyChanges(c, changesFor(subrace, c).filter((ch) => !ch.id.startsWith("set-race")));
    const origin: Origin = { source: subrace.source, entryId: subrace.id };
    const desc = [subrace.description, ...[...(subrace.traits ?? []).map((t) => `${t.name}: ${t.description}`)]].filter(Boolean).join("\n");
    c = sheet(c, { traits: [...c.sheet.traits, { id: uid(), name: subrace.name, kind: `Subrace${race ? ` of ${race.name}` : ""}`, description: desc, origin }] });
  }
  const primaryClassEntry = setup.className.trim()
    ? entryFor("class", setup.className, setup.classEntry)
    : undefined;
  if (primaryClassEntry) {
    const cls = primaryClassEntry;
      // Apply proficiencies, equipment and spellcasting, then only the features earned by `level`.
      const clsChanges = changesFor(cls, c);
      const levelTagged = clsChanges.map((ch) => {
        const m = ch.label.match(/Traits & Abilities: add “(.+)”$/);
        const feat = m && cls.traits?.find((t) => t.name === m[1]!);
        return { ch, level: feat?.level };
      });
      c = applyChanges(c, levelTagged.filter(({ level: fl }) => !fl || Number.parseInt(fl, 10) <= level).map(({ ch }) => ch));
      const added = c.classes[c.classes.length - 1];
      if (added) c = { ...c, classes: [...c.classes.slice(0, -1), { ...added, level: String(level) }] };
      c = trackCatalogFeatures(c, cls, "class", level);
  }
  // Class skill choices belong to the starting class; multiclassing into another class does not grant its initial skill choices under 2014 rules.
  for (const key of setup.classSkills ?? []) { if (SKILLS.some((skill) => skill.key === key)) c = applyChanges(c, [skillChange(key)]); }

  // Starting equipment belongs to the character's first class only.
  if (primaryClassEntry?.startingEquipment) {
    const selectedItems = [...primaryClassEntry.startingEquipment.fixed];
    for (const choice of primaryClassEntry.startingEquipment.choices) {
      const selected = setup.startingEquipmentSelections?.[choice.id] ?? [];
      if (choice.options) {
        const option = choice.options.find((candidate) => candidate.label === selected[0]);
        if (option) { selectedItems.push(...option.items); if (option.pickFrom) for (const name of selected.slice(1, 1 + (option.pickCount ?? 1))) selectedItems.push({ name }); }
      } else if (choice.pickFrom) {
        for (const name of selected.slice(0, choice.pickCount ?? 1)) selectedItems.push({ name });
      }
    }
    const groupedItems = new Map<string, StartingEquipmentItem>();
    for (const item of selectedItems) {
      const key = item.name.toLowerCase();
      const previous = groupedItems.get(key);
      groupedItems.set(key, { name: item.name, quantity: (previous?.quantity ?? 0) + (item.quantity ?? 1) });
    }
    for (const selected of groupedItems.values()) {
      const itemEntry = catalogEntries.find((entry) => entry.name.toLowerCase() === selected.name.toLowerCase())
        ?? catalogEntries.find((entry) => entry.name.toLowerCase().startsWith(selected.name.toLowerCase() + " ("));
      const origin: Origin = itemEntry ? { source: itemEntry.source, entryId: itemEntry.id } : { source: primaryClassEntry.source, entryId: primaryClassEntry.id };
      const notes = itemEntry
        ? [itemEntry.damage && (itemEntry.damage + " " + (itemEntry.damageType ?? "")).trim(), ...(itemEntry.details ?? []).filter(([, value]) => value).map(([label, value]) => label + ": " + value), itemEntry.description].filter(Boolean).join("; ")
        : "";
      c = sheet(c, { items: [...c.sheet.items, { id: uid(), name: selected.name, quantity: String(Math.max(1, selected.quantity ?? 1)), notes, origin }] });
    }
  }

  // Additional class entries are applied independently; their levels and hit dice remain attached to each class.
  for (const extraClass of setup.additionalClasses ?? []) {
    const extraLevel = Math.min(20, Math.max(1, Number.parseInt(extraClass.level, 10) || 1));
    const extraEntry = entryFor("class", extraClass.name, extraClass.entry);
    if (!extraEntry || c.classes.some((entry) => entry.name === extraEntry.name)) continue;
    const extraChanges = changesFor(extraEntry, c);
    const tagged = extraChanges.map((ch) => {
      const m = ch.label.match(/Traits & Abilities: add “(.+)”$/);
      const feat = m && extraEntry.traits?.find((t) => t.name === m[1]!);
      return { ch, level: feat?.level };
    });
    c = applyChanges(c, tagged.filter(({ level: fl }) => !fl || Number.parseInt(fl, 10) <= extraLevel).map(({ ch }) => ch));
    const addedClass = c.classes[c.classes.length - 1];
    if (addedClass) c = { ...c, classes: [...c.classes.slice(0, -1), { ...addedClass, level: String(extraLevel), hitDie: extraEntry.hitDie }] };
    c = trackCatalogFeatures(c, extraEntry, "class", extraLevel);
    const requiredSubclassLevel = extraClass.entry?.source === "homebrew" ? 1 : SUBCLASS_LEVELS[extraClass.name] ?? 99;
    const extraSubclass = extraClass.subclass?.trim() && extraLevel >= requiredSubclassLevel
      ? entryFor("subclass", extraClass.subclass, extraClass.subclassEntry)
      : undefined;
    if (extraSubclass) {
      const subclassChanges = dedupeTraitChanges(c, changesFor(extraSubclass, c).filter((ch) => !ch.id.startsWith("set-race")));
      const eligible = subclassChanges.map((ch) => {
        const m = ch.label.match(/Traits & Abilities: add “(.+)”$/);
        const feat = m && extraSubclass.traits?.find((t) => t.name === m[1]!);
        return { ch, level: feat?.level };
      });
      c = applyChanges(c, eligible.filter(({ level: featureLevel }) => !featureLevel || Number.parseInt(featureLevel, 10) <= extraLevel).map(({ ch }) => ch));
      c = { ...c, classes: c.classes.map((classEntry) => classEntry.name === extraEntry.name ? { ...classEntry, subclass: extraSubclass.name } : classEntry) };
      c = trackCatalogFeatures(c, extraSubclass, "subclass", extraLevel);
    }
  }
  if (setup.subclass.trim() && primaryClassEntry) {
    // Custom classes may define their own progression; SRD classes gate on their catalog level.
    const requiredLevel = setup.className.startsWith("custom:") || setup.classEntry ? 1 : SUBCLASS_LEVELS[setup.className.trim()] ?? 1;
    const sub = level >= requiredLevel ? entryFor("subclass", setup.subclass, setup.subclassEntry) : undefined;
    if (sub) {
      const subChanges = dedupeTraitChanges(c, changesFor(sub, c).filter((ch) => !ch.id.startsWith("set-race")));
      const levelTagged = subChanges.map((ch) => {
        const m = ch.label.match(/Traits & Abilities: add “(.+)”$/);
        const feat = m && sub.traits?.find((t) => t.name === m[1]!);
        return { ch, level: feat?.level };
      });
      c = applyChanges(c, levelTagged.filter(({ level: fl }) => !fl || Number.parseInt(fl, 10) <= level).map(({ ch }) => ch));
      c = { ...c, classes: c.classes.map((classEntry) => classEntry.name === primaryClassEntry.name ? { ...classEntry, subclass: sub.name } : classEntry) };
      c = trackCatalogFeatures(c, sub, "subclass", level);
    }
  }
  const bg = entryFor("background", setup.background, setup.backgroundEntry);
  if (bg) {
    const bgChanges = changesFor(bg, c);
    c = applyChanges(c, bgChanges.filter((ch) => ch.id.startsWith("set-background")));
    if (bgChanges.some((ch) => ch.id.startsWith("set-background"))) c = applyChanges(c, bgChanges.filter((ch) => !ch.id.startsWith("set-background")));
  }
  const alignment = entryFor("alignment", setup.alignment ?? "");
  if (alignment) c = applyChanges(c, changesFor(alignment, c).filter((ch) => ch.id.startsWith("set-alignment")));
  const totalClassLevels = c.classes.reduce((sum, entry) => sum + Math.max(0, Number.parseInt(entry.level, 10) || 0), 0);
  if (totalClassLevels > 0) c = { ...c, level: String(totalClassLevels) };

  // Ability scores are generated once during creation. Keep base values and bonuses separately
  // so later manual edits to the sheet never trigger an automatic recalculation.
  const baseScores = Object.fromEntries(ABILITIES.map((a) => [a.key, Number.isFinite(setup.abilityScores?.[a.key]) ? Number(setup.abilityScores?.[a.key]) : 10])) as Record<AbilityKey, number>;
  const bonuses = Object.fromEntries(ABILITIES.map((a) => [a.key, (race?.abilityBonuses?.[a.key] ?? 0) + (subrace?.abilityBonuses?.[a.key] ?? 0) + ((setup.abilityChoices ?? []).includes(a.key) ? (race?.abilityBonusChoices?.amount ?? subrace?.abilityBonusChoices?.amount ?? 0) : 0)])) as Record<AbilityKey, number>;
  const finalScores = Object.fromEntries(ABILITIES.map((a) => [a.key, baseScores[a.key] + bonuses[a.key]])) as Record<AbilityKey, number>;
  c = {
    ...c,
    sheet: { ...c.sheet, abilities: Object.fromEntries(ABILITIES.map((a) => [a.key, { ...c.sheet.abilities[a.key], score: String(finalScores[a.key]) }])) as Dnd5eSheet["abilities"] },
    abilityScoreGeneration: { method: setup.abilityMethod ?? "manual", base: baseScores, bonuses, final: finalScores },
  };
  if (setup.hitPoints) {
    c = { ...c, sheet: { ...c.sheet, hpMax: String(setup.hitPoints.total), hpCurrent: String(setup.hitPoints.total), hitDice: c.classes.map((entry) => `${entry.level}${entry.hitDie ?? "d8"}`).join(" + ") }, hitPointGeneration: setup.hitPoints };
  }
  return c;
}
const clsNameOf = (c: Character) => c.classes[c.classes.length - 1]?.name ?? "";

// ---- Per-character assignment state (derived from the character; the catalog never changes) ----
export const PRIMARY: CategoryId[] = ["race", "subrace", "class", "subclass", "background"];
/** Current value(s) of each primary choice for this character; empty array = not chosen yet. */
export function assignments(c: Character, entries: CatalogEntry[]): Record<string, string[]> {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const fromOrigin = (cat: CategoryId) => c.sheet.traits.filter((t) => t.origin && byId.get(t.origin.entryId)?.category === cat);
  const subrace = [...new Set(fromOrigin("subrace").map((t) => byId.get(t.origin!.entryId)!.name))];
  return {
    race: c.sheet.race.trim() ? [c.sheet.race.trim()] : [],
    subrace,
    class: c.classes.map((k) => k.name.trim()).filter(Boolean),
    subclass: c.sheet.traits.filter((t) => t.kind.startsWith("Subclass")).map((t) => t.name),
    background: c.sheet.background.trim() ? [c.sheet.background.trim()] : [],
  };
}
