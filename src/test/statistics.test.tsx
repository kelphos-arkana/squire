import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useState } from "react";
import { ABILITIES, SKILLS, characterStore, newCharacter, type Character } from "@/lib/character";
import { blankAction, toAttack } from "@/lib/actions";
import { abilityModifier, calculations, initializeStatistics, prepareStatisticsChange, readValue, resolveOverrides, restoreAutomatic, synchronize, writeValue } from "@/lib/statistics";
import { ConnectedSheet } from "@/components/squire/ConnectedSheet";

afterEach(cleanup);
const fresh = () => initializeStatistics({ ...newCharacter({ name: "Statistics test", image: "" }), level: "1", classes: [{ id: "fighter", name: "Fighter", level: "1" }] });
const score = (c: Character, key: typeof ABILITIES[number]["key"], value: string) => ({ ...c, sheet: { ...c.sheet, abilities: { ...c.sheet.abilities, [key]: { ...c.sheet.abilities[key], score: value } } } });
const change = (c: Character, next: Character) => prepareStatisticsChange(c, next).next;
const restore = (c: Character, key: string) => synchronize(restoreAutomatic(c, key));

describe("D&D 2014 connected statistics", () => {
  it.each([[8, -1], [10, 0], [14, 2], [16, 3], [20, 5]])("score %i produces modifier %i", (value, modifier) => {
    expect(abilityModifier(value)).toBe(modifier);
    const c = fresh(); expect(change(c, score(c, "str", String(value))).sheet.abilities.str.mod).toBe(modifier >= 0 ? `+${modifier}` : String(modifier));
  });
  it.each([[1, "+2"], [4, "+2"], [5, "+3"], [8, "+3"], [9, "+4"], [12, "+4"], [13, "+5"], [16, "+5"], [17, "+6"], [20, "+6"]])("level %i gives proficiency %s", (level, bonus) => {
    const c = fresh(); expect(change(c, { ...c, classes: c.classes.map(k => ({ ...k, level: String(level) })) }).sheet.proficiency).toBe(bonus);
  });
  it("sums multiclass levels before proficiency and keeps individual levels", () => {
    const c = fresh(); const next = change(c, { ...c, classes: [{ id: "f", name: "Fighter", level: "3", hitDie: "d10" }, { id: "w", name: "Wizard", level: "2", hitDie: "d6" }] });
    expect(next.level).toBe("5"); expect(next.sheet.proficiency).toBe("+3"); expect(next.classes.map(k => k.level)).toEqual(["3", "2"]);
  });
  it("connects every saving throw to its ability and actual proficiency", () => {
    let c = fresh(); ABILITIES.forEach((a, i) => { c = change(c, score(c, a.key, String(10 + 2 * i))); });
    ABILITIES.forEach((a, i) => { c = change(c, { ...c, sheet: { ...c.sheet, saves: { ...c.sheet.saves, [a.key]: { ...c.sheet.saves[a.key], proficient: i % 2 === 0 } } } }); });
    ABILITIES.forEach((a, i) => expect(c.sheet.saves[a.key].value).toBe(`+${i + (i % 2 === 0 ? 2 : 0)}`));
  });
  it("uses the correct ability for all 18 skills", () => {
    let c = fresh(); ABILITIES.forEach((a, i) => { c = change(c, score(c, a.key, String(10 + 2 * i))); });
    const expected = { str: "+0", dex: "+1", con: "+2", int: "+3", wis: "+4", cha: "+5" };
    expect(SKILLS).toHaveLength(18); SKILLS.forEach(k => expect(c.sheet.skills[k.key]?.value).toBe(expected[k.ability]));
  });
  it("doubles proficiency for expertise and permits a homebrew ability association", () => {
    let c = fresh(); c = change(c, score(c, "cha", "16"));
    const stats = c.statistics; if (!stats) throw new Error("Statistics missing");
    c = change(c, { ...c, statistics: { ...stats, skills: { athletics: { ability: "cha", expertise: true } } } });
    expect(c.sheet.skills["athletics"]?.value).toBe("+7");
  });
  it("Dexterity updates automatic initiative, but a manual +5 is protected", () => {
    let c = fresh(); c = change(c, score(c, "dex", "14")); expect(c.sheet.initiative).toBe("+2");
    c = change(c, writeValue(c, "sheet:initiative", "+5"));
    const p = prepareStatisticsChange(c, score(c, "dex", "16"));
    expect(p.affected).toEqual([expect.objectContaining({ key: "sheet:initiative", current: "+5", calculated: "+3" })]);
    const kept = resolveOverrides(p.next, p.affected, false); expect(kept.sheet.initiative).toBe("+5"); expect(kept.statistics?.values["sheet:initiative"]?.mode).toBe("manual");
    const updated = resolveOverrides(p.next, p.affected, true); expect(updated.sheet.initiative).toBe("+3"); expect(updated.statistics?.values["sheet:initiative"]?.mode).toBe("auto");
    expect(restore(kept, "sheet:initiative").sheet.initiative).toBe("+3");
  });
  it("lists recalculated downstream overrides using the proposed automatic parent", () => {
    let c = fresh(); c = change(c, writeValue(c, "ability:str", "+7")); c = change(c, writeValue(c, "save:str", "+9"));
    const p = prepareStatisticsChange(c, score(c, "str", "16"));
    expect(p.affected.find(a => a.key === "ability:str")?.calculated).toBe("+3");
    expect(p.affected.find(a => a.key === "save:str")?.calculated).toBe("+3");
    expect(resolveOverrides(p.next, p.affected, true).sheet.saves.str.value).toBe("+3");
  });
  it("proficiency changes ask before replacing saving throw overrides, not unrelated values", () => {
    let c = fresh(); c = change(c, writeValue(c, "save:str", "+8")); c = change(c, writeValue(c, "sheet:initiative", "+9"));
    const p = prepareStatisticsChange(c, { ...c, sheet: { ...c.sheet, saves: { ...c.sheet.saves, str: { ...c.sheet.saves.str, proficient: true } } } });
    expect(p.affected.map(a => a.key)).toEqual(["save:str"]); expect(p.affected[0]?.calculated).toBe("+2");
    expect(resolveOverrides(p.next, p.affected, true).sheet.initiative).toBe("+9");
  });
  it("calculates multiclass average HP without modifying current or temporary HP", () => {
    let c = fresh(); c = change(c, score(c, "con", "14"));
    const stats = c.statistics; if (!stats) throw new Error("Statistics missing");
    c = change(c, { ...c, classes: [{ id: "f", name: "Fighter", level: "2", hitDie: "d10" }, { id: "w", name: "Wizard", level: "2", hitDie: "d6" }], sheet: { ...c.sheet, hpCurrent: "7", hpTemp: "3" }, statistics: { ...stats, hp: { method: "average", firstClassId: "f", rolls: {} } } });
    expect(c.sheet.hpMax).toBe("32"); expect(c.sheet.hitDice).toBe("2d10 + 2d6");
    c = change(c, score(c, "con", "16")); expect(c.sheet.hpMax).toBe("36"); expect(c.sheet.hpCurrent).toBe("7"); expect(c.sheet.hpTemp).toBe("3");
  });
  it("uses entered HP rolls, maximum first die, and minimum 1 increase per level", () => {
    let c = fresh(); c = change(c, score(c, "con", "4")); const stats = c.statistics; if (!stats) throw new Error("Statistics missing");
    c = change(c, { ...c, classes: [{ id: "f", name: "Fighter", level: "3", hitDie: "d10" }], statistics: { ...stats, hp: { method: "rolled", firstClassId: "f", rolls: { f: ["", "2", "8"] } } } });
    expect(c.sheet.hpMax).toBe("13");
  });
  it("does not calculate HP for incomplete classes or missing rolled values", () => {
    let c = fresh(); const stats = c.statistics; if (!stats) throw new Error("Statistics missing");
    c = change(c, { ...c, statistics: { ...stats, hp: { method: "rolled", firstClassId: c.classes[0]?.id ?? "", rolls: {} } } });
    expect(calculations(c).find(d => d.key === "sheet:hpMax")?.value).toBeNull(); expect(c.sheet.hpMax).toBe("");
  });
  it("calculates separate Intelligence and Charisma multiclass spellcasting", () => {
    let c = fresh(); c = change(c, score(c, "int", "16")); c = change(c, score(c, "cha", "14"));
    c = change(c, { ...c, sheet: { ...c.sheet, spellLists: [{ id: "w", className: "Wizard", ability: "Intelligence", abilityKey: "int", attackBonus: "", saveDC: "" }, { id: "s", className: "Sorcerer", ability: "Charisma", abilityKey: "cha", attackBonus: "", saveDC: "" }] } });
    expect(c.sheet.spellLists.map(l => [l.attackBonus, l.saveDC])).toEqual([["+5", "13"], ["+4", "12"]]);
  });
  it.each([["unarmored", "10", "0", "15"], ["light", "12", "0", "17"], ["medium", "14", "2", "18"], ["heavy", "18", "2", "20"], ["custom", "17", "0", "17"]] as const)("calculates %s armor with configured shield", (rule, base, shield, expected) => {
    let c = fresh(); c = change(c, score(c, "dex", "20")); const stats = c.statistics; if (!stats) throw new Error("Statistics missing");
    c = change(c, { ...c, statistics: { ...stats, armor: { rule, base, shield, itemId: "" } } }); expect(c.sheet.ac).toBe(expected);
  });
  it("medium armor retains negative Dexterity, not a forced +2", () => {
    let c = fresh(); c = change(c, score(c, "dex", "8")); const stats = c.statistics; if (!stats) throw new Error("Statistics missing");
    c = change(c, { ...c, statistics: { ...stats, armor: { rule: "medium", base: "14", shield: "0", itemId: "" } } }); expect(c.sheet.ac).toBe("13");
  });
  it("links a proficient longsword without altering damage or rolling dice", () => {
    let c = fresh(); c = change(c, score(c, "str", "16")); const stats = c.statistics; if (!stats) throw new Error("Statistics missing");
    const a = toAttack({ ...blankAction(false), id: "sword", name: "Longsword", damage: "1d8+2", damageType: "slashing", effects: "Custom" });
    c = change(c, { ...c, sheet: { ...c.sheet, attacks: [a] }, statistics: { ...stats, links: { sword: { ability: "str", proficient: true } } } });
    expect(c.sheet.attacks[0]).toMatchObject({ bonus: "+5", damage: "1d8+2", damageType: "slashing", effects: "Custom" });
    c = change(c, writeValue(c, "attack:sword", "+10")); const p = prepareStatisticsChange(c, score(c, "str", "18"));
    expect(p.affected.find(x => x.key === "attack:sword")?.calculated).toBe("+6"); expect(p.next.sheet.attacks[0]?.bonus).toBe("+10");
  });
  it("preserves existing attack bonuses until the player restores automatic calculation", () => {
    let c = fresh(); const stats = c.statistics; if (!stats) throw new Error("Statistics missing");
    c = change(c, { ...c, sheet: { ...c.sheet, attacks: [toAttack({ ...blankAction(false), id: "a", bonus: "+12" })] }, statistics: { ...stats, links: { a: { ability: "str", proficient: true } } } });
    expect(c.sheet.attacks[0]?.bonus).toBe("+12"); expect(restore(c, "attack:a").sheet.attacks[0]?.bonus).toBe("+2");
  });
  it("keeps multiple active additional bonuses separate from the base", () => {
    let c = fresh(); c = change(c, score(c, "dex", "14")); const stats = c.statistics; if (!stats) throw new Error("Statistics missing");
    c = change(c, { ...c, statistics: { ...stats, modifiers: [{ id: "a", label: "Magic item", target: "sheet:initiative", value: "3", enabled: true }, { id: "b", label: "Effect", target: "sheet:initiative", value: "-1", enabled: true }, { id: "c", label: "Inactive", target: "sheet:initiative", value: "100", enabled: false }] } });
    expect(c.sheet.initiative).toBe("+4"); expect(c.sheet.abilities.dex.mod).toBe("+2"); expect(c.statistics?.modifiers).toHaveLength(3);
  });
  it("retains every nonempty legacy value, free text and unrelated sheet data", () => {
    const legacy = newCharacter({ name: "Old", image: "" });
    legacy.classes = [{ id: "legacy-class", name: "Custom", level: "7" }]; legacy.level = "7"; delete legacy.statistics;
    legacy.sheet.abilities.dex = { score: "14", mod: "+9" }; legacy.sheet.initiative = "+12"; legacy.sheet.hpMax = "many"; legacy.sheet.items = [{ id: "x", name: "Relic", quantity: "one", notes: "Unusual" }];
    const original = structuredClone(legacy); const c = initializeStatistics(legacy);
    expect(c.sheet.abilities.dex).toEqual(original.sheet.abilities.dex); expect(c.sheet.initiative).toBe("+12"); expect(c.sheet.hpMax).toBe("many"); expect(c.sheet.items).toEqual(original.sheet.items); expect(c.level).toBe("7");
    expect(c.statistics?.values["sheet:initiative"]?.mode).toBe("manual"); expect(legacy).toEqual(original);
  });
  it("persists calculations, settings and overrides separately per character", () => {
    let a = fresh(); a = change(a, score(a, "dex", "14")); a = change(a, writeValue(a, "sheet:initiative", "+5")); const b = fresh();
    characterStore.upsert(a); characterStore.upsert(b);
    const data = JSON.parse(localStorage.getItem("squire.characters.v1") ?? "[]") as Character[];
    const stored = data.find(c => c.id === a.id); if (!stored) throw new Error("Saved character missing");
    expect(initializeStatistics(stored).sheet.initiative).toBe("+5"); expect(stored.statistics?.values["sheet:initiative"]?.mode).toBe("manual"); expect(data.find(c => c.id === b.id)?.sheet.initiative).toBe("+0");
  });
  it("free-text invalid sources propagate unavailable calculations without NaN", () => {
    const c = fresh(); const p = prepareStatisticsChange(c, score(c, "dex", "special"));
    expect(calculations(p.next).find(d => d.key === "sheet:initiative")?.value).toBeNull(); expect(p.next.sheet.initiative).not.toContain("NaN");
  });
  it("editing an ability modifier asks about dependent manual values", () => {
    let c = fresh(); c = change(c, writeValue(c, "save:str", "+8"));
    const p = prepareStatisticsChange(c, writeValue(c, "ability:str", "+4"));
    expect(p.affected.map(a => a.key)).toEqual(["save:str"]); expect(p.affected[0]?.calculated).toBe("+4");
  });
  it("manual maximum HP is protected after a Constitution change", () => {
    let c = fresh(); const stats = c.statistics; if (!stats) throw new Error("Statistics missing");
    c = change(c, { ...c, classes: [{ id: "f", name: "Fighter", level: "2", hitDie: "d10" }], statistics: { ...stats, hp: { method: "average", firstClassId: "f", rolls: {} } } });
    c = change(c, writeValue(c, "sheet:hpMax", "99")); const p = prepareStatisticsChange(c, score(c, "con", "14"));
    expect(p.affected.find(a => a.key === "sheet:hpMax")).toMatchObject({ current: "99", calculated: "20" }); expect(p.next.sheet.hpMax).toBe("99");
  });
  it("linked spells use their own class values and protect spell overrides", () => {
    let c = fresh(); c = change(c, score(c, "int", "16")); const stats = c.statistics; if (!stats) throw new Error("Statistics missing");
    c = change(c, { ...c, sheet: { ...c.sheet, spellLists: [{ id: "w", className: "Wizard", ability: "Intelligence", attackBonus: "", saveDC: "" }], spellLevels: c.sheet.spellLevels.map((l, i) => i === 1 ? { ...l, spells: [{ id: "spell", name: "Hybrid", description: "Custom", rollMode: "both", damage: "2d6", damageType: "fire", saveAbility: "Dexterity" }] } : l) }, statistics: { ...stats, links: { spell: { ability: "int", proficient: true, spellListId: "w" } } } });
    expect(readValue(c, "spell:spell:bonus")).toBe("+5"); expect(readValue(c, "spell:spell:saveDC")).toBe("13");
    c = change(c, writeValue(c, "spell:spell:saveDC", "20")); const p = prepareStatisticsChange(c, score(c, "int", "18"));
    expect(p.affected.find(a => a.key === "spell:spell:saveDC")?.calculated).toBe("14"); expect(readValue(p.next, "spell:spell:saveDC")).toBe("20");
    expect(p.next.sheet.spellLevels[1]?.spells[0]).toMatchObject({ rollMode: "both", damage: "2d6", damageType: "fire", saveAbility: "Dexterity" });
  });
  it("protects total level overrides and allows voluntary recalculation", () => {
    let c = fresh(); c = change(c, writeValue(c, "level", "10")); const p = prepareStatisticsChange(c, { ...c, classes: c.classes.map(k => ({ ...k, level: "5" })) });
    expect(p.next.level).toBe("10"); expect(p.next.sheet.proficiency).toBe("+4"); expect(p.affected.find(a => a.key === "level")?.calculated).toBe("5");
    expect(restore(p.next, "level").level).toBe("5"); expect(restore(p.next, "level").sheet.proficiency).toBe("+3");
  });
  it("store edits preserve overrides and persist a decision for the sheet", () => {
    let c = fresh(); c = change(c, writeValue(c, "sheet:proficiency", "+10")); characterStore.upsert(c);
    characterStore.upsert({ ...c, classes: c.classes.map(k => ({ ...k, level: "5" })) });
    const data = JSON.parse(localStorage.getItem("squire.characters.v1") ?? "[]") as Character[]; const saved = data.find(x => x.id === c.id);
    expect(saved?.sheet.proficiency).toBe("+10"); expect(saved?.level).toBe("5"); expect(saved?.statistics?.pending?.affected.find(a => a.key === "sheet:proficiency")?.calculated).toBe("+3");
  });
});

describe("Source-change confirmation", () => {
  it("asks about +5 initiative, keeps it, then lets the player recalculate", () => {
    function Harness() { const [c, set] = useState(fresh()); return <ConnectedSheet character={c} onChange={set} />; }
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /^Status \(collapsed\)$/ }));
    fireEvent.change(screen.getByLabelText("Initiative", { exact: true }), { target: { value: "+5" } }); fireEvent.blur(screen.getByLabelText("Initiative", { exact: true }));
    fireEvent.click(screen.getByRole("button", { name: /^Attributes \(collapsed\)$/ }));
    const dex = screen.getByRole("heading", { name: "Dexterity" }).closest("li"); if (!dex) throw new Error("Dexterity missing");
    fireEvent.change(within(dex).getByLabelText("Score"), { target: { value: "14" } }); fireEvent.blur(within(dex).getByLabelText("Score"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Current: +5 · Calculated: +2");
    fireEvent.click(screen.getByRole("button", { name: "Keep my current values" })); expect(screen.getByLabelText("Initiative", { exact: true })).toHaveValue("+5");
    fireEvent.click(screen.getByRole("button", { name: "Recalculate Initiative" })); expect(screen.getByLabelText("Initiative", { exact: true })).toHaveValue("+2");
    expect(readValue(fresh(), "sheet:initiative")).toBe("+0");
  });
});