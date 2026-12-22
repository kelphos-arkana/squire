import { describe, expect, it } from "vitest";
import { newCharacter } from "@/lib/character";
import { synchronizeClassResources } from "@/lib/rest-rules";

describe("Paladin class resources", () => {
  it("tracks the Lay on Hands healing pool at five points per paladin level", () => {
    const character = newCharacter({ name: "Test", image: "" });
    const paladin = { ...character, classes: [{ id: "paladin-1", name: "Paladin", level: "5" }] };
    const synced = synchronizeClassResources(paladin);
    expect(synced.sheet.classResources).toContainEqual(expect.objectContaining({
      name: "Lay on Hands", max: 25, current: 25, recharge: "long",
    }));
  });
  it("preserves spent Lay on Hands points when resources synchronize", () => {
    const character = newCharacter({ name: "Test", image: "" });
    const paladin = { ...character, classes: [{ id: "paladin-1", name: "Paladin", level: "5" }] };
    const initial = synchronizeClassResources(paladin);
    const spent = { ...initial, sheet: { ...initial.sheet, classResources: initial.sheet.classResources?.map(r => r.name === "Lay on Hands" ? { ...r, current: 9 } : r) } };
    expect(synchronizeClassResources(spent).sheet.classResources?.find(r => r.name === "Lay on Hands")?.current).toBe(9);
  });
});
