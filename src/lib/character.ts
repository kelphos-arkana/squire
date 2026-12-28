// Squire character data model. Generic envelope (id, system, identity) + per-system sheet data.
// D&D 5e is the first system; add new systems by extending GameSystemId and SheetData.
import { useSyncExternalStore } from "react";
import { prepareStatisticsChange, type Statistics } from "./statistics";

export type GameSystemId = "dnd5e" | "other";
export const GAME_SYSTEMS: { id: GameSystemId; label: string }[] = [
  { id: "dnd5e", label: "D&D 5e" },
  { id: "other", label: "Other" },
];

export const ABILITIES = [
  { key: "str", label: "Strength", short: "Str" },
  { key: "dex", label: "Dexterity", short: "Dex" },
  { key: "con", label: "Constitution", short: "Con" },
  { key: "int", label: "Intelligence", short: "Int" },
  { key: "wis", label: "Wisdom", short: "Wis" },
  { key: "cha", label: "Charisma", short: "Cha" },
] as const;
export type AbilityKey = (typeof ABILITIES)[number]["key"];

export const SKILLS: { key: string; label: string; ability: AbilityKey }[] = [
  ["acrobatics", "Acrobatics", "dex"], ["animal", "Animal Handling", "wis"], ["arcana", "Arcana", "int"],
  ["athletics", "Athletics", "str"], ["deception", "Deception", "cha"], ["history", "History", "int"],
  ["insight", "Insight", "wis"], ["intimidation", "Intimidation", "cha"], ["investigation", "Investigation", "int"],
  ["medicine", "Medicine", "wis"], ["nature", "Nature", "int"], ["perception", "Perception", "wis"],
  ["performance", "Performance", "cha"], ["persuasion", "Persuasion", "cha"], ["religion", "Religion", "int"],
  ["sleight", "Sleight of Hand", "dex"], ["stealth", "Stealth", "dex"], ["survival", "Survival", "wis"],
].map(([key = "", label = "", ability]) => ({ key, label, ability: ability as AbilityKey }));

/** Link from a character's copy back to the catalog entry it came from (copy is independent). */
export interface Origin { source: "official" | "homebrew"; entryId: string }
export interface ClassEntry { id: string; name: string; level: string; hitDie?: string | undefined; subclass?: string | undefined; origin?: Origin }
export interface Attack { id: string; name: string; sourceItemId?: string; offhandAttack?: boolean; bonus: string; damage: string; damageType: string; damageParts?: { damage: string; damageType: string }[]; effects: string; saveRequired: boolean; saveAbility: string; saveDC: string; attackDie?: string; rollMode?: "attack" | "save" | "both" | "neither"; attackModifier?: string; damageModifier?: string; origin?: Origin }
export interface Item { id: string; name: string; quantity: string; notes: string; origin?: Origin; equipped?: boolean; wieldedTwoHanded?: boolean; weaponAbility?: AbilityKey; requiresAttunement?: boolean; attuned?: boolean; charges?: number; maxCharges?: number; weight?: number; consumable?: boolean; healingFormula?: string; recoverChargesOnLongRest?: boolean }
export interface NamedEntry { id: string; name: string; description: string }
export interface ClassFeature { id: string; name: string; source: "class" | "subclass" | "feat" | "racial" | "other"; description: string; activation: string; usesMax: number; usesCurrent: number; recharge: "short" | "long" | "none"; }
export type ClassChoiceCategory = "fighting-style" | "metamagic" | "pact-boon" | "invocation";
export interface ClassChoice { id: string; category: ClassChoiceCategory; name: string; description: string; }
export interface Spell { id: string; name: string; description: string; level?: string; castingAttribute?: string; attackDie?: string; bonus?: string; saveAbility?: string; saveDC?: string; damage?: string; damageType?: string; rollMode?: "attack" | "save" | "both" | "neither"; attackModifier?: string; damageModifier?: string; damageAbilityModifier?: boolean; spellcastingClass?: string; spellKind?: "known" | "prepared" | "spellbook"; prepared?: boolean; origin?: Origin }
export interface SpellList { id: string; className: string; ability: string; saveDC: string; attackBonus: string; abilityKey?: AbilityKey | undefined; origin?: Origin }
export interface SpellLevel { max: string; current: string; spells: Spell[] }

export interface ClassResource { id: string; classId: string; className: string; name: string; current: number; max: number; recharge: "short" | "long"; }
export interface RollHistoryEntry { id: string; label: string; die: number; modifier: number; total: number; mode: "normal" | "advantage" | "disadvantage"; rolls: number[]; timestamp: number; }

export interface Dnd5eSheet {
  background: string; race: string; alignment: string; xp: string; trackCarryingCapacity?: boolean;
  hpCurrent: string; hpMax: string; hpTemp: string; ac: string; speed: string; initiative: string;
  hitDice: string; hitDiceRemaining?: Record<string, number>; classResources?: ClassResource[]; conditions: string; activeConditions?: string[]; exhaustionLevel?: number; concentrationSpell?: string; mageArmorActive?: boolean; rollHistory?: RollHistoryEntry[]; proficiency: string; passivePerception: string; inspiration: boolean;
  deathSuccesses: number; deathFailures: number;
  abilities: Record<AbilityKey, { score: string; mod: string }>;
  saves: Record<AbilityKey, { value: string; proficient: boolean }>;
  skills: Record<string, { value: string; proficient: boolean }>;
  attacks: Attack[];
  items: Item[];
  currency: { cp: string; sp: string; ep: string; gp: string; pp: string };
  languages: string; tools: string; kits: string; otherProficiencies: string;
  traits: (NamedEntry & { kind: string; level?: string; origin?: Origin })[];
  classFeatures?: ClassFeature[];
  classChoices?: ClassChoice[];
  spellLists: SpellList[];
  spellLevels: SpellLevel[]; // index 0 = cantrips, 1..9
  pactSlots?: { level: string; max: string; current: string };
  appearance: string; personality: string; ideals: string; bonds: string; flaws: string;
}

export interface HitPointGeneration { method: "average" | "rolling"; constitutionModifier: number; levels: { className: string; level: number; hitDie: string; rolls: number[]; hp: number }[]; total: number; }

export interface AbilityScoreGeneration { method: "manual" | "rolling" | "pointBuy" | "standardArray"; base: Record<AbilityKey, number>; bonuses: Record<AbilityKey, number>; final: Record<AbilityKey, number>; }

export interface Character {
  id: string; system: GameSystemId; name: string; image: string;
  classes: ClassEntry[]; level: string; sheet: Dnd5eSheet; updatedAt: number; dead?: boolean; statistics?: Statistics;
  abilityScoreGeneration?: AbilityScoreGeneration;
  hitPointGeneration?: HitPointGeneration;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function emptySheet(): Dnd5eSheet {
  const abilities = {} as Dnd5eSheet["abilities"];
  const saves = {} as Dnd5eSheet["saves"];
  for (const a of ABILITIES) { abilities[a.key] = { score: "10", mod: "+0" }; saves[a.key] = { value: "+0", proficient: false }; }
  return {
    background: "", race: "", alignment: "", xp: "0",
    hpCurrent: "", hpMax: "", hpTemp: "0", ac: "", speed: "", initiative: "+0", hitDice: "", conditions: "", activeConditions: [], exhaustionLevel: 0, concentrationSpell: "", mageArmorActive: false, rollHistory: [],
    proficiency: "+2", passivePerception: "10", inspiration: false, deathSuccesses: 0, deathFailures: 0,
    abilities, saves,
    skills: Object.fromEntries(SKILLS.map((s) => [s.key, { value: "+0", proficient: false }])),
    attacks: [], items: [], currency: { cp: "0", sp: "0", ep: "0", gp: "0", pp: "0" },
    languages: "", tools: "", kits: "", otherProficiencies: "", traits: [], classFeatures: [], classChoices: [],
    spellLists: [], spellLevels: Array.from({ length: 10 }, () => ({ max: "0", current: "0", spells: [] })),
    appearance: "", personality: "", ideals: "", bonds: "", flaws: "",
  };
}

export function newCharacter(input: { name: string; image: string; system?: GameSystemId }): Character {
  const system = input.system ?? "dnd5e";
  return {
    id: uid(), system, name: input.name, image: input.image, level: "",
    classes: [], sheet: emptySheet(), updatedAt: Date.now(),
    ...(system === "dnd5e" ? { statistics: { version: 1 as const, values: {} } } : {}),
  };
}

// Persistence: browser localStorage (prototype requirement: no external services).
const KEY = "squire.characters.v1";
let cache: Character[] | null = null;
const listeners = new Set<() => void>();

export interface StorageWarning {
  kind: "corrupt" | "unavailable" | "write";
  message: string;
  recoveryData?: string;
}

let storageWarning: StorageWarning | null = null;

function notify() {
  listeners.forEach((listener) => listener());
}

function setStorageWarning(next: StorageWarning | null) {
  storageWarning = next;
}

function load(): Character[] {
  if (cache) return cache;

  let raw: string | null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    cache = [];
    setStorageWarning({
      kind: "unavailable",
      message: "Squire cannot access this device's saved character storage. Changes may not be saved after you close the app.",
    });
    return cache;
  }

  if (raw === null) {
    cache = [];
    return cache;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    cache = [];
    setStorageWarning({
      kind: "corrupt",
      message: "Squire could not read the saved character file. The original data has been left untouched; do not clear app data. You can download a recovery copy below. Any new changes cannot be saved until the storage problem is resolved.",
      recoveryData: raw,
    });
    return cache;
  }

  if (!Array.isArray(parsed)) {
    cache = [];
    setStorageWarning({
      kind: "corrupt",
      message: "Squire could not read the saved character list. The original data has been left untouched; do not clear app data. You can download a recovery copy below. Any new changes cannot be saved until the storage problem is resolved.",
      recoveryData: raw,
    });
    return cache;
  }

  const defaults = emptySheet();
  const coinAliases: Record<string, keyof typeof defaults.currency> = {
    cp: "cp", copper: "cp", "copper piece": "cp", "copper pieces": "cp", "copper coin": "cp", "copper coins": "cp",
    sp: "sp", silver: "sp", "silver piece": "sp", "silver pieces": "sp", "silver coin": "sp", "silver coins": "sp",
    ep: "ep", electrum: "ep", "electrum piece": "ep", "electrum pieces": "ep", "electrum coin": "ep", "electrum coins": "ep",
    gp: "gp", gold: "gp", "gold piece": "gp", "gold pieces": "gp", "gold coin": "gp", "gold coins": "gp",
    pp: "pp", platinum: "pp", "platinum piece": "pp", "platinum pieces": "pp", "platinum coin": "pp", "platinum coins": "pp",
  };

  const validCharacters: Character[] = [];
  const seenIds = new Set<string>();
  let skipped = 0;

  for (const candidate of parsed) {
    try {
      if (
        typeof candidate !== "object" || candidate === null || Array.isArray(candidate) ||
        typeof candidate.id !== "string" || !candidate.id.trim() ||
        typeof candidate.name !== "string" || typeof candidate.sheet !== "object" || candidate.sheet === null ||
        Array.isArray(candidate.sheet)
      ) {
        skipped += 1;
        continue;
      }
      if (seenIds.has(candidate.id)) {
        skipped += 1;
        continue;
      }

      const sheet = candidate.sheet as Partial<Dnd5eSheet>;
      const rawItems = sheet.items ?? [];
      if (!Array.isArray(rawItems) || rawItems.some((item) =>
        typeof item !== "object" || item === null || Array.isArray(item) ||
        typeof item.name !== "string" || typeof item.quantity !== "string"
      )) {
        skipped += 1;
        continue;
      }

      const currency = { ...defaults.currency, ...(sheet.currency ?? {}) };
      const retainedItems = rawItems.filter((item) => {
        const key = item.name.trim().toLowerCase().replace(/\\s+/g, " ");
        const denomination = coinAliases[key];
        const quantity = Number(item.quantity);
        if (!denomination || !Number.isSafeInteger(quantity) || quantity < 0) return true;
        currency[denomination] = String((Number(currency[denomination]) || 0) + quantity);
        return false;
      });

      // Normalize each record independently: one damaged character must not hide the others.
      validCharacters.push({
        ...candidate,
        sheet: { ...defaults, ...sheet, items: retainedItems, currency },
      } as Character);
      seenIds.add(candidate.id);
    } catch {
      skipped += 1;
    }
  }

  cache = validCharacters;
  if (skipped > 0) {
    setStorageWarning({
      kind: "corrupt",
      message: `Squire loaded ${validCharacters.length} character(s) and skipped ${skipped} damaged or duplicate record(s). The original file has not been changed. Download the recovery copy below before attempting repairs. New changes cannot be saved until the damaged data is resolved.`,
      recoveryData: raw,
    });
  }
  return cache;
}

function save(next: Character[]) {
  cache = next;
  if (storageWarning?.kind === "corrupt" || storageWarning?.kind === "unavailable") {
    notify();
    return;
  }

  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    setStorageWarning(null);
  } catch {
    setStorageWarning({
      kind: "write",
      message: "Squire could not save your latest changes to this device. They are available only until you close the app. Check available storage and permissions, then try saving again.",
    });
  }
  notify();
}
export const characterStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getStorageWarning() {
    load();
    return storageWarning;
  },
  getAll() {
    return load();
  },
  upsert(character: Character) {
    const list = load();
    const index = list.findIndex((entry) => entry.id === character.id);
    const previous = list[index];
    let saved = character;
    // Preserve manual statistics edits when older editors submit unchanged metadata.
    if (previous?.statistics && JSON.stringify(previous.statistics) === JSON.stringify(character.statistics)) {
      const prepared = prepareStatisticsChange(previous, character);
      saved = prepared.next;
      if (prepared.affected.length && saved.statistics) {
        saved = { ...saved, statistics: { ...saved.statistics, pending: { affected: prepared.affected, sources: prepared.sources } } };
      }
    }
    const next = { ...saved, updatedAt: Date.now() };
    save(index === -1 ? [...list, next] : list.map((entry) => entry.id === character.id ? next : entry));
  },
  setDead(id: string, dead: boolean) {
    save(load().map((character) => character.id === id ? { ...character, dead, updatedAt: Date.now() } : character));
  },
  remove(id: string) {
    save(load().filter((character) => character.id !== id));
  },
  importMany(characters: Character[]) {
    const current = load();
    const ids = new Set(current.map((character) => character.id));
    const additions = characters.filter((character) => {
      if (ids.has(character.id)) return false;
      ids.add(character.id);
      return true;
    });
    if (additions.length) save([...current, ...additions]);
    return { imported: additions.length, skipped: characters.length - additions.length };
  },
};

/** Returns null during SSR / before hydration. */
export function useCharacters(): Character[] | null {
  return useSyncExternalStore(characterStore.subscribe, load, () => null as unknown as Character[]) ?? null;
}

export function useStorageWarning(): StorageWarning | null {
  return useSyncExternalStore(characterStore.subscribe, characterStore.getStorageWarning, () => null);
}

export const classLabel = (c: Character) => c.classes.map((k) => k.name).filter(Boolean).join(" / ") || "—";
export const systemLabel = (id: GameSystemId) => GAME_SYSTEMS.find((s) => s.id === id)?.label ?? id;
