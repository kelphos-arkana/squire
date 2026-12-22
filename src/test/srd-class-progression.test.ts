import { describe, expect, it } from "vitest";
import { SRD, SUBCLASS_LEVELS } from "@/lib/srd";

describe("SRD class and subclass progression", () => {
  const classes = SRD.filter((entry) => entry.category === "class");
  const subclasses = SRD.filter((entry) => entry.category === "subclass");

  it("includes level-gated progression for all twelve SRD classes", () => {
    expect(classes).toHaveLength(12);
    for (const entry of classes) {
      expect(entry.traits?.some((trait) => Number(trait.level) === 1), entry.name).toBe(true);
      expect(entry.traits?.some((trait) => Number(trait.level) > 1), entry.name).toBe(true);
    }
  });

  it("gives each SRD subclass a feature at its class unlock level", () => {
    expect(subclasses).toHaveLength(12);
    for (const entry of subclasses) {
      const unlock = SUBCLASS_LEVELS[entry.parent ?? ""];
      expect(unlock, entry.name).toBeGreaterThan(0);
      expect(entry.traits?.some((trait) => Number(trait.level) === unlock), entry.name).toBe(true);
    }
  });

  it("includes the SRD Grappler feat with its prerequisite and pinning rule", () => {
    const grappler = SRD.find((entry) => entry.category === "feat" && entry.name === "Grappler");
    expect(grappler?.description).toContain("Strength 13");
    expect(grappler?.description).toContain("restrained");
  });
});
