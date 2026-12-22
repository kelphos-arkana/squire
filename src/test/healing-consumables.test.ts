import { describe, expect, it } from "vitest";
import { healingConsumableFormula } from "@/lib/actions";

describe("healing consumable formulas", () => {
  it("recognizes the four standard 5e healing potions", () => {
    expect(healingConsumableFormula("Potion of Healing")).toBe("2d4+2");
    expect(healingConsumableFormula("Greater Potion of Healing")).toBe("4d4+4");
    expect(healingConsumableFormula("Superior Potion of Healing")).toBe("8d4+8");
    expect(healingConsumableFormula("Supreme Potion of Healing")).toBe("10d4+20");
  });
  it("prefers a custom formula and ignores unrelated items", () => {
    expect(healingConsumableFormula("Potion of Healing", "3d6+3")).toBe("3d6+3");
    expect(healingConsumableFormula("Potion of Invisibility")).toBe("");
  });
});
