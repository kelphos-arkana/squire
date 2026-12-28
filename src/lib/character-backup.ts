import type { Character } from "./character";

export const CHARACTER_BACKUP_TYPE = "squire-character-backup";
export const CHARACTER_BACKUP_VERSION = 1;

export interface CharacterBackup {
  type: typeof CHARACTER_BACKUP_TYPE;
  version: typeof CHARACTER_BACKUP_VERSION;
  exportedAt: string;
  characters: Character[];
}

export function createCharacterBackup(characters: Character[]): CharacterBackup {
  return {
    type: CHARACTER_BACKUP_TYPE,
    version: CHARACTER_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    characters: characters.map((character) => structuredClone(character)),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasStringFields(value: unknown, fields: string[]): boolean {
  return isRecord(value) && fields.every((field) => typeof value[field] === "string");
}

function isObjectList(value: unknown, fields: string[]): boolean {
  return Array.isArray(value) && value.every((entry) => hasStringFields(entry, fields));
}

function isCharacter(value: unknown): value is Character {
  if (!isRecord(value) || !isRecord(value["sheet"])) return false;
  const sheet = value["sheet"];
  const abilityKeys = ["str", "dex", "con", "int", "wis", "cha"];
  const validAbilityMap = (map: unknown, stringFields: string[], booleanFields: string[] = []) =>
    isRecord(map) && abilityKeys.every((key) =>
      isRecord(map[key]) && stringFields.every((field) => typeof map[key][field] === "string") &&
      booleanFields.every((field) => typeof map[key][field] === "boolean")
    );
  const validSpellLevels = Array.isArray(sheet["spellLevels"]) && sheet["spellLevels"].every((level) =>
    isRecord(level) && typeof level["max"] === "string" && typeof level["current"] === "string" &&
    isObjectList(level["spells"], ["id", "name", "description"])
  );
  return (
    typeof value["id"] === "string" && value["id"].trim().length > 0 &&
    typeof value["name"] === "string" && value["name"].trim().length > 0 &&
    typeof value["image"] === "string" &&
    (value["system"] === "dnd5e" || value["system"] === "other") &&
    typeof value["level"] === "string" &&
    isObjectList(value["classes"], ["id", "name", "level"]) &&
    typeof value["updatedAt"] === "number" && Number.isFinite(value["updatedAt"]) &&
    isObjectList(sheet["attacks"], ["id", "name", "bonus", "damage", "damageType"]) &&
    isObjectList(sheet["items"], ["id", "name", "quantity", "notes"]) &&
    isObjectList(sheet["traits"], ["id", "name", "description", "kind"]) &&
    isObjectList(sheet["spellLists"], ["id", "className", "ability", "saveDC", "attackBonus"]) &&
    validSpellLevels &&
    validAbilityMap(sheet["abilities"], ["score", "mod"]) &&
    validAbilityMap(sheet["saves"], ["value"], ["proficient"]) &&
    isRecord(sheet["skills"]) && Object.values(sheet["skills"]).every((skill) =>
      isRecord(skill) && typeof skill["value"] === "string" && typeof skill["proficient"] === "boolean"
    ) &&
    isRecord(sheet["currency"]) && ["cp", "sp", "ep", "gp", "pp"].every((coin) => typeof sheet["currency"][coin] === "string")
  );
}

export function parseCharacterBackup(input: unknown): Character[] {
  if (!isRecord(input)) throw new Error("The selected file is not a valid Squire backup.");
  if (input["type"] !== CHARACTER_BACKUP_TYPE) throw new Error("This file is not a Squire character backup.");
  if (input["version"] !== CHARACTER_BACKUP_VERSION) throw new Error("This backup version is not supported by this version of Squire.");
  if (!Array.isArray(input["characters"]) || input["characters"].length === 0) {
    throw new Error("The backup does not contain any characters.");
  }
  if (!input["characters"].every(isCharacter)) {
    throw new Error("The backup contains an incomplete or invalid character. Nothing was imported.");
  }

  const ids = new Set<string>();
  for (const character of input["characters"]) {
    if (ids.has(character.id)) throw new Error("The backup contains duplicate character IDs. Nothing was imported.");
    ids.add(character.id);
  }
  return input["characters"].map((character) => structuredClone(character));
}

export function getCharactersToImport(
  incoming: Character[],
  existing: Character[],
): { characters: Character[]; skipped: number } {
  const existingIds = new Set(existing.map((character) => character.id));
  const characters = incoming.filter((character) => {
    if (existingIds.has(character.id)) return false;
    existingIds.add(character.id);
    return true;
  });
  return { characters, skipped: incoming.length - characters.length };
}
