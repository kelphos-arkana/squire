import { ABILITIES, SKILLS, type AbilityKey, type Character } from "./character";

export interface DerivedState {
  mode: "auto" | "manual";
  calculated: string | null;
  sources: string[];
  signature: string;
  overrideBehavior?: "keep" | "update";
}
export interface Statistics {
  version: 1;
  values: Record<string, DerivedState>;
  skills?: Record<string, { ability: AbilityKey; expertise: boolean }>;
  links?: Record<string, { ability: AbilityKey; proficient: boolean; spellListId?: string }>;
  hp?: { method: "average" | "rolled"; firstClassId: string; rolls: Record<string, string[]> };
  armor?: { rule: "unarmored" | "light" | "medium" | "heavy" | "custom"; base: string; shield: string; itemId: string; shieldItemId?: string; type?: string };
  modifiers?: { id: string; target: string; label: string; value: string; enabled: boolean }[];
  pending?: { affected: AffectedOverride[]; sources: string[] };
}
export interface Calculation { key: string; label: string; value: string | null; sources: string[]; signature: string }
export const numberValue = (s: string | undefined): number | null => {
  if (s === undefined || !s.trim() || !/^[+-]?\d+(?:\.\d+)?$/.test(s.trim())) return null;
  const n = Number(s); return Number.isFinite(n) ? n : null;
};
export const signed = (n: number) => n >= 0 ? `+${n}` : String(n);
export const abilityModifier = (score: number) => Math.floor((score - 10) / 2);
export const proficiencyBonus = (level: number) => 2 + Math.floor((level - 1) / 4);

// Stable IDs address list entries, not array positions; moving a spell never loses its override.
export function readValue(c: Character, key: string): string {
  const [kind, id, field] = key.split(":");
  if (kind === "level") return c.level;
  if (kind === "sheet") return String(c.sheet[id as keyof Character["sheet"]] ?? "");
  if (kind === "ability") return c.sheet.abilities[id as AbilityKey]?.mod ?? "";
  if (kind === "save") return c.sheet.saves[id as AbilityKey]?.value ?? "";
  if (kind === "skill") return c.sheet.skills[id ?? ""]?.value ?? "";
  if (kind === "list") return String(c.sheet.spellLists.find(x => x.id === id)?.[field as "attackBonus" | "saveDC"] ?? "");
  if (kind === "attack") return c.sheet.attacks.find(x => x.id === id)?.bonus ?? "";
  if (kind === "spell") return String(c.sheet.spellLevels.flatMap(x => x.spells).find(x => x.id === id)?.[field as "bonus" | "saveDC"] ?? "");
  return "";
}
export function writeValue(c: Character, key: string, value: string): Character {
  const [kind, id, field] = key.split(":");
  if (kind === "level") return { ...c, level: value };
  const s = c.sheet;
  if (kind === "sheet") return { ...c, sheet: { ...s, [id ?? ""]: value } };
  if (kind === "ability" && id) return { ...c, sheet: { ...s, abilities: { ...s.abilities, [id]: { ...s.abilities[id as AbilityKey], mod: value } } } };
  if (kind === "save" && id) return { ...c, sheet: { ...s, saves: { ...s.saves, [id]: { ...s.saves[id as AbilityKey], value } } } };
  if (kind === "skill" && id) return { ...c, sheet: { ...s, skills: { ...s.skills, [id]: { proficient: false, ...s.skills[id], value } } } };
  if (kind === "list" && field) return { ...c, sheet: { ...s, spellLists: s.spellLists.map(x => x.id === id ? { ...x, [field]: value } : x) } };
  if (kind === "attack") return { ...c, sheet: { ...s, attacks: s.attacks.map(x => x.id === id ? { ...x, bonus: value } : x) } };
  if (kind === "spell" && field) return { ...c, sheet: { ...s, spellLevels: s.spellLevels.map(l => ({ ...l, spells: l.spells.map(x => x.id === id ? { ...x, [field]: value } : x) })) } };
  return c;
}

export function calculations(character: Character): Calculation[] {
  let c = character;
  const result: Calculation[] = [];
  const stats = c.statistics;
  const fingerprints = new Map<string, string>();
  const effective = new Map<string, string | null>();
  const add = (key: string, label: string, base: number | null, sources: string[], inputs: unknown[], isSigned = true) => {
    const mods = (stats?.modifiers ?? []).filter(m => m.enabled && m.target === key);
    const nums = mods.map(m => numberValue(m.value));
    const value = base === null || nums.includes(null) ? null : (isSigned ? signed : String)(base + nums.reduce<number>((n, x) => n + (x ?? 0), 0));
    const signature = JSON.stringify([inputs, mods, sources.map(s => [fingerprints.get(s), effective.has(s) ? effective.get(s) : readValue(c, s)])]);
    const entry = { key, label, value, sources, signature };
    result.push(entry); fingerprints.set(key, signature);
    effective.set(key, stats?.values[key]?.mode === "manual" ? readValue(c, key) : value);
    if (value !== null && stats?.values[key]?.mode !== "manual") c = writeValue(c, key, value);
  };
  const get = (key: string) => effective.has(key) ? numberValue(effective.get(key) ?? undefined) : numberValue(readValue(c, key));
  const sum = (...nums: (number | null)[]) => nums.includes(null) ? null : nums.reduce<number>((n, x) => n + (x ?? 0), 0);
  ABILITIES.forEach(a => {
    const score = numberValue(c.sheet.abilities[a.key].score);
    add(`ability:${a.key}`, `${a.label} modifier`, score === null ? null : abilityModifier(score), [], [c.sheet.abilities[a.key].score]);
  });
  const levels = c.classes.map(k => numberValue(k.level));
  const total = levels.length && levels.every(n => n !== null && Number.isInteger(n) && n >= 1) ? sum(...levels) : null;
  add("level", "Total level", total, [], c.classes.map(k => [k.id, k.level]), false);
  const level = get("level");
  add("sheet:proficiency", "Proficiency bonus", level !== null && Number.isInteger(level) && level >= 1 && level <= 20 ? proficiencyBonus(level) : null, ["level"], [c.level]);
  const pb = get("sheet:proficiency");
  ABILITIES.forEach(a => add(`save:${a.key}`, `${a.label} saving throw`, sum(get(`ability:${a.key}`), c.sheet.saves[a.key].proficient ? pb : 0), [`ability:${a.key}`, ...(c.sheet.saves[a.key].proficient ? ["sheet:proficiency"] : [])], [c.sheet.saves[a.key].proficient]));
  SKILLS.forEach(skill => {
    const config = stats?.skills?.[skill.key];
    const ability = config?.ability ?? skill.ability;
    const mult = config?.expertise ? 2 : c.sheet.skills[skill.key]?.proficient ? 1 : 0;
    add(`skill:${skill.key}`, skill.label, sum(get(`ability:${ability}`), mult ? pb === null ? null : pb * mult : 0), [`ability:${ability}`, ...(mult ? ["sheet:proficiency"] : [])], [ability, mult]);
  });
  add("sheet:initiative", "Initiative", get("ability:dex"), ["ability:dex"], []);
  add("sheet:passivePerception", "Passive perception", sum(10, get("skill:perception")), ["skill:perception"], [], false);
  const hp = stats?.hp;
  const dice = c.classes.map(k => /^d(\d+)$/.exec(k.hitDie ?? "")?.[1]).map(s => numberValue(s));
  const complete = total !== null && dice.every(d => d !== null && Number.isInteger(d) && d >= 2 && d % 2 === 0);
  const hitDice = complete ? c.classes.map(k => `${k.level}${k.hitDie}`).join(" + ") : null;
  // Hit dice notation is not a numeric derived value.
  result.push({ key: "sheet:hitDice", label: "Hit dice", value: hitDice, sources: ["level"], signature: JSON.stringify(c.classes.map(k => [k.id, k.level, k.hitDie])) });
  let maxHP: number | null = null;
  const con = get("ability:con");
  if (hp && complete && con !== null && c.classes.some(k => k.id === hp.firstClassId)) {
    maxHP = 0;
    for (let i = 0; i < c.classes.length; i++) {
      const cls = c.classes[i], die = dice[i], count = levels[i];
      if (!cls || die === null || die === undefined || count === null || count === undefined) { maxHP = null; break; }
      for (let lv = 0; lv < count; lv++) {
        const initial = cls.id === hp.firstClassId && lv === 0;
        const roll = initial ? die : hp.method === "average" ? die / 2 + 1 : numberValue(hp.rolls[cls.id]?.[lv]);
        if (roll === null || (!initial && hp.method === "rolled" && (!Number.isInteger(roll) || roll < 1 || roll > die))) { maxHP = null; break; }
        maxHP += Math.max(1, roll + con);
      }
      if (maxHP === null) break;
    }
  }
  add("sheet:hpMax", "Maximum hit points", maxHP, ["ability:con", "level"], [hp, c.classes.map(k => [k.id, k.level, k.hitDie])], false);
  const armor = stats?.armor ?? { rule: "unarmored" as const, base: "10", shield: "0", itemId: "" };
  // Armor AC comes from the selected armor type, independently of backpack items.
  const armorRule = armor.rule;
  const hasArmorOfShadows = c.sheet.classChoices?.some((choice) => choice.category === "invocation" && choice.name.trim().toLowerCase() === "armor of shadows") ?? false;
  const mageArmorActive = hasArmorOfShadows && c.sheet.mageArmorActive === true && armorRule === "unarmored" && !armor.itemId;
  const armorBase = mageArmorActive ? "13" : armor.base;
  const dex = get("ability:dex");
  const armorDex = armorRule === "heavy" || armorRule === "custom" ? 0 : dex === null ? null : armorRule === "medium" ? Math.min(2, dex) : dex;
  const hasDefenseStyle = c.sheet.classChoices?.some((choice) => choice.category === "fighting-style" && choice.name.trim().toLowerCase() === "defense") ?? false;
  const defenseBonus = hasDefenseStyle && Boolean(armor.itemId) ? 1 : 0;
  add("sheet:ac", "Armor class", sum(numberValue(armorBase), armorDex, numberValue(armor.shield), defenseBonus), armorRule === "heavy" || armorRule === "custom" ? [] : ["ability:dex"], [armor, armorBase, armorRule, defenseBonus, mageArmorActive], false);
  c.sheet.spellLists.forEach(list => {
    const ability = list.abilityKey ?? ABILITIES.find(a => a.label.toLowerCase() === list.ability.toLowerCase() || a.key === list.ability.toLowerCase())?.key;
    const mod = ability ? get(`ability:${ability}`) : null;
    const sources = ability ? [`ability:${ability}`, "sheet:proficiency"] : ["sheet:proficiency"];
    add(`list:${list.id}:attackBonus`, `${list.className || "Spell list"} spell attack`, sum(pb, mod), sources, [list.ability, ability]);
    add(`list:${list.id}:saveDC`, `${list.className || "Spell list"} spell save DC`, sum(8, pb, mod), sources, [list.ability, ability], false);
  });
  const linkAction = (id: string, name: string, spell: boolean) => {
    const link = stats?.links?.[id];
    if (!link) return;
    const list = link.spellListId ? c.sheet.spellLists.find(l => l.id === link.spellListId) : undefined;
    const bonus = list ? get(`list:${list.id}:attackBonus`) : sum(get(`ability:${link.ability}`), link.proficient ? pb : 0);
    const sources = list ? [`list:${list.id}:attackBonus`] : [`ability:${link.ability}`, ...(link.proficient ? ["sheet:proficiency"] : [])];
    add(`${spell ? "spell" : "attack"}:${id}${spell ? ":bonus" : ""}`, `${name || "Action"} attack bonus`, bonus, sources, [link]);
    if (spell) add(`spell:${id}:saveDC`, `${name || "Spell"} save DC`, list ? get(`list:${list.id}:saveDC`) : sum(8, pb, get(`ability:${link.ability}`)), list ? [`list:${list.id}:saveDC`] : [`ability:${link.ability}`, "sheet:proficiency"], [link], false);
  };
  c.sheet.attacks.forEach(a => linkAction(a.id, a.name, false));
  c.sheet.spellLevels.forEach(l => l.spells.forEach(s => linkAction(s.id, s.name, true)));
  return result;
}

export function initializeStatistics(c: Character): Character {
  if (c.system !== "dnd5e") return c;
  if (c.statistics) return synchronize(c);
  const values: Statistics["values"] = {};
  // Legacy sheets: preserve every existing nonempty value, even when it matches a formula.
  calculations(c).forEach(d => { values[d.key] = { mode: readValue(c, d.key).trim() ? "manual" : "auto", calculated: d.value, sources: d.sources, signature: d.signature }; });
  return synchronize({ ...c, statistics: { version: 1, values } });
}
export function synchronize(c: Character): Character {
  if (!c.statistics || c.system !== "dnd5e") return c;
  let next = c;
  const values = { ...c.statistics.values };
  calculations(c).forEach(d => {
    if (!values[d.key] && /^(attack|spell|list):/.test(d.key) && readValue(c, d.key).trim()) values[d.key] = { mode: "manual", calculated: d.value, sources: d.sources, signature: d.signature };
  });
  calculations({ ...c, statistics: { ...c.statistics, values } }).forEach(d => {
    const previous = values[d.key];
    const linkedEntry = /^(attack|spell|list):/.test(d.key);
    const state: DerivedState = { ...previous, mode: previous?.mode ?? (linkedEntry && readValue(c, d.key).trim() ? "manual" : "auto"), calculated: d.value, sources: d.sources, signature: d.signature };
    values[d.key] = state;
    if (state.mode === "auto" && d.value !== null) next = writeValue(next, d.key, d.value);
  });
  return { ...next, statistics: { ...c.statistics, values } };
}
export function restoreAutomatic(c: Character, key: string): Character {
  const initialized = initializeStatistics(c);
  const stats = initialized.statistics;
  if (!stats) return c;
  const state = stats.values[key];
  if (!state) return c;
  return { ...initialized, statistics: { ...stats, values: { ...stats.values, [key]: { ...state, mode: "auto", overrideBehavior: "update" } } } };
}
export interface AffectedOverride { key: string; label: string; current: string; calculated: string | null }
export function prepareStatisticsChange(previous: Character, proposed: Character): { next: Character; affected: AffectedOverride[]; sources: string[] } {
  const before = initializeStatistics(previous);
  if (!before.statistics || proposed.system !== "dnd5e") return { next: proposed, affected: [], sources: [] };
  const values = { ...(proposed.statistics ?? before.statistics).values };
  const edited = new Set<string>();
  calculations(proposed).forEach(d => {
    if (readValue(proposed, d.key) !== readValue(before, d.key) && values[d.key]?.mode === before.statistics?.values[d.key]?.mode) {
      edited.add(d.key);
      const old = values[d.key];
      values[d.key] = { ...old, mode: "manual", calculated: old?.calculated ?? d.value, sources: old?.sources ?? d.sources, signature: old?.signature ?? d.signature };
    }
  });
  const candidate = { ...proposed, statistics: { ...(proposed.statistics ?? before.statistics), values } };
  const derived = calculations(candidate);
  const affected = derived.filter(d => values[d.key]?.mode === "manual" && !edited.has(d.key) && before.statistics?.values[d.key] && d.signature !== before.statistics.values[d.key]?.signature)
    .map(d => ({ key: d.key, label: d.label, current: readValue(candidate, d.key), calculated: d.value }));
  const previewValues = { ...values };
  affected.forEach(a => { const state = previewValues[a.key]; if (state) previewValues[a.key] = { ...state, mode: "auto" }; });
  const preview = calculations({ ...candidate, statistics: { ...candidate.statistics, values: previewValues } });
  affected.forEach(a => { a.calculated = preview.find(d => d.key === a.key)?.value ?? null; });
  const sources: string[] = [];
  ABILITIES.forEach(a => { if (before.sheet.abilities[a.key].score !== proposed.sheet.abilities[a.key].score) sources.push(`${a.label} score`); });
  if (JSON.stringify(before.classes) !== JSON.stringify(proposed.classes)) sources.push("Class information");
  if (before.level !== proposed.level) sources.push("Total level");
  if (!sources.length) sources.push("Statistics configuration or bonuses");
  return { next: synchronize(candidate), affected, sources };
}
export function resolveOverrides(c: Character, affected: AffectedOverride[], update: boolean): Character {
  const stats = c.statistics;
  if (!stats) return c;
  const values = { ...stats.values };
  affected.forEach(a => {
    const state = values[a.key];
    if (state) values[a.key] = { ...state, mode: update && a.calculated !== null ? "auto" : "manual", overrideBehavior: update && a.calculated !== null ? "update" : "keep" };
  });
  const { pending: _pending, ...rest } = stats;
  return synchronize({ ...c, statistics: { ...rest, values } });
}