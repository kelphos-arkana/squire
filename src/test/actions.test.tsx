import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActionDialog } from "@/components/squire/ActionDialog";
import { ManagedActions } from "@/components/squire/ManagedActions";
import { blankAction, fromAttack, fromSpell, rollDice, saveSpell, toAttack, toSpell, upsertAction } from "@/lib/actions";
import { characterStore, emptySheet, newCharacter } from "@/lib/character";
import { DiceRoll } from "@dice-roller/rpg-dice-roller";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe("Combat and spell rules", () => {
  it("adds +5 to a d20 result of 14 without rolling damage", () => {
    const engine = vi.fn(() => [14]);
    expect(rollDice("d20", ["+5"], engine)).toEqual({ expression: "d20", dice: [{ notation: "d20", values: [14] }], modifier: 5, total: 19 });
    expect(engine).toHaveBeenCalledTimes(1);
    expect(engine).toHaveBeenCalledWith("d20");
  });
  it("reports individual 2d6 results and applies +2 once", () => {
    expect(rollDice("2d6+2", [], () => [4, 5])).toEqual({ expression: "2d6+2", dice: [{ notation: "2d6", values: [4, 5] }], modifier: 2, total: 11 });
  });
  it("validates all modifiers before generating any results", () => {
    const engine = vi.fn(() => [4]);
    expect(() => rollDice("2d6", ["player note"], engine)).toThrow();
    expect(engine).not.toHaveBeenCalled();
  });
  it("updates an attack by ID instead of duplicating it", () => {
    const action = toAttack({ ...blankAction(false), name: "Sword", bonus: "+5" });
    const updated = upsertAction([action], { ...action, bonus: "+7" });
    expect(updated).toHaveLength(1);
    expect(updated[0]?.bonus).toBe("+7");
  });
  it("moves an edited spell to its chosen level without duplicating or discarding slots", () => {
    const levels = emptySheet().spellLevels;
    const action = { ...blankAction(true, "1"), name: "Burning Hands", rollMode: "save" as const, saveAbility: "Dexterity", saveDC: "15", damage: "2d6", damageType: "fire" };
    const saved = saveSpell(levels, 1, action);
    const changed = saveSpell(saved, 1, { ...action, level: "2", damage: "3d6" });
    expect(changed[1]?.spells).toHaveLength(0);
    expect(changed[2]?.spells).toHaveLength(1);
    expect(changed[2]?.spells[0]?.damage).toBe("3d6");
    expect(changed[2]?.max).toBe("0");
  });
  it("retains free-text spell levels and legacy spell descriptions", () => {
    const legacy = fromSpell({ id: "old", name: "Light", description: "Glows" }, 0);
    expect(legacy.effects).toBe("Glows");
    expect(legacy.rollMode).toBe("neither");
    const saved = saveSpell(emptySheet().spellLevels, 0, { ...legacy, level: "custom tier" });
    expect(saved[0]?.spells[0]?.level).toBe("custom tier");
  });
  it("preserves legacy attack saving-throw configuration", () => {
    const a = toAttack(blankAction(false));
    delete a.rollMode;
    expect(fromAttack({ ...a, saveRequired: true }).rollMode).toBe("save");
  });
  it("does not save an editor draft until Save Attack, then updates its existing ID", () => {
    const onSave = vi.fn();
    const action = { ...blankAction(false), name: "Sword" };
    render(<ManagedActions actions={[action]} onSave={onSave} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Show controls for Sword" }));
    fireEvent.change(screen.getByLabelText("Attack name"), { target: { value: "Longsword" } });
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save Attack" }));
    expect(onSave).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: action.id, name: "Longsword" }));
  });
  it("selection and Cancel produce zero dice rolls", () => {
    const engine = vi.spyOn(DiceRoll.prototype, "roll");
    const action = { ...blankAction(false), name: "Sword", damage: "2d6" };
    render(<ManagedActions actions={[action]} onSave={vi.fn()} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Attack number 1 Sword" }));
    expect(engine).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(engine).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("requires separate attack and damage confirmations and allows repeats", () => {
    const engine = vi.spyOn(DiceRoll.prototype, "roll");
    render(<ActionDialog action={{ ...blankAction(false), name: "Sword", bonus: "+5", damage: "2d6+2", damageType: "fire" }} spell={false} onClose={vi.fn()} />);
    expect(engine).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Roll fire for Sword" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Roll attack with Sword" }));
    expect(engine).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Roll fire for Sword" }));
    expect(engine).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "Roll fire for Sword" }));
    expect(engine).toHaveBeenCalledTimes(3);
  });
  it("Burning Hands communicates Dexterity DC 15 and rolls only 2d6 fire when confirmed", () => {
    const engine = vi.spyOn(DiceRoll.prototype, "roll");
    render(<ActionDialog action={{ ...blankAction(true, "1"), name: "Burning Hands", rollMode: "save", saveAbility: "Dexterity", saveDC: "15", damage: "2d6", damageType: "fire" }} spell onClose={vi.fn()} />);
    expect(screen.getByText(/Dexterity/)).toBeInTheDocument();
    expect(screen.getByText(/15/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Roll attack with Burning Hands" })).not.toBeInTheDocument();
    expect(engine).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Roll fire for Burning Hands" }));
    expect(engine).toHaveBeenCalledTimes(1);
  });
  it("both mechanics show the saving throw while rolling the attack separately", () => {
    const engine = vi.spyOn(DiceRoll.prototype, "roll");
    render(<ActionDialog action={{ ...blankAction(true), name: "Hybrid", rollMode: "both", saveAbility: "Wisdom", saveDC: "13" }} spell onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Roll attack with Hybrid" }));
    expect(engine).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Wisdom/)).toBeInTheDocument();
  });
  it("a non-damaging spell with neither mechanic never offers a roll", () => {
    const engine = vi.spyOn(DiceRoll.prototype, "roll");
    render(<ActionDialog action={{ ...blankAction(true), name: "Light", effects: "The object glows." }} spell onClose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /Roll/ })).not.toBeInTheDocument();
    expect(engine).not.toHaveBeenCalled();
  });
  it("a spell with neither mechanic can confirm damage without an attack", () => {
    const engine = vi.spyOn(DiceRoll.prototype, "roll");
    render(<ActionDialog action={{ ...blankAction(true), name: "Pulse", damage: "1d8" }} spell onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Roll damage for Pulse" }));
    expect(engine).toHaveBeenCalledTimes(1);
  });
  it("persists and deletes attacks and spells without mixing characters", () => {
    const a = newCharacter({ name: "A", image: "" });
    const b = newCharacter({ name: "B", image: "" });
    a.sheet.attacks = [toAttack({ ...blankAction(false), name: "Sword" })];
    const firstLevel = a.sheet.spellLevels[1];
    if (!firstLevel) throw new Error("Missing level 1");
    firstLevel.spells = [toSpell({ ...blankAction(true, "1"), name: "Burning Hands" })];
    characterStore.upsert(a); characterStore.upsert(b);
    const stored = JSON.parse(localStorage.getItem("squire.characters.v1") ?? "[]") as typeof a[];
    expect(stored.find((x) => x.id === a.id)?.sheet.attacks[0]?.name).toBe("Sword");
    expect(stored.find((x) => x.id === a.id)?.sheet.spellLevels[1]?.spells[0]?.name).toBe("Burning Hands");
    expect(stored.find((x) => x.id === b.id)?.sheet.attacks).toEqual([]);
    expect(stored.find((x) => x.id === b.id)?.sheet.spellLevels[1]?.spells).toEqual([]);
    a.sheet.attacks = []; firstLevel.spells = []; characterStore.upsert(a);
    const after = JSON.parse(localStorage.getItem("squire.characters.v1") ?? "[]") as typeof a[];
    expect(after.find((x) => x.id === a.id)?.sheet.attacks).toEqual([]);
    expect(after.find((x) => x.id === a.id)?.sheet.spellLevels[1]?.spells).toEqual([]);
  });
});
