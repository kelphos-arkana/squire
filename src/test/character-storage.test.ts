import { afterEach, describe, expect, it, vi } from "vitest";

describe("character storage warnings", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("preserves malformed saved data and blocks writes until it is recovered", async () => {
    const original = "{ this is not valid JSON";
    const getItem = vi.fn(() => original);
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { getItem, setItem });

    const { characterStore, newCharacter } = await import("@/lib/character");
    expect(characterStore.getStorageWarning()).toMatchObject({ kind: "corrupt", recoveryData: original });

    characterStore.upsert(newCharacter({ name: "New hero", image: "" }));

    expect(setItem).not.toHaveBeenCalled();
    expect(characterStore.getStorageWarning()).toMatchObject({ kind: "corrupt", recoveryData: original });
  });

  it("warns when saving fails and clears the warning after a successful save", async () => {
    const getItem = vi.fn(() => null);
    const setItem = vi.fn().mockImplementationOnce(() => { throw new Error("quota exceeded"); });
    vi.stubGlobal("localStorage", { getItem, setItem });

    const { characterStore, newCharacter } = await import("@/lib/character");
    characterStore.upsert(newCharacter({ name: "Mira", image: "" }));
    expect(characterStore.getStorageWarning()).toMatchObject({ kind: "write" });

    characterStore.upsert(newCharacter({ name: "Tarin", image: "" }));
    expect(characterStore.getStorageWarning()).toBeNull();
    expect(setItem).toHaveBeenCalledTimes(2);
  });

  it("reports when saved storage cannot be accessed", async () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => { throw new Error("storage disabled"); }),
      setItem: vi.fn(),
    });

    const { characterStore, newCharacter } = await import("@/lib/character");
    expect(characterStore.getStorageWarning()).toMatchObject({ kind: "unavailable" });
    characterStore.upsert(newCharacter({ name: "Mira", image: "" }));
    expect(characterStore.getStorageWarning()).toMatchObject({ kind: "unavailable" });
  });

  it("loads healthy characters while preserving and skipping a damaged record", async () => {
    const { newCharacter } = await import("@/lib/character");
    const healthy = newCharacter({ name: "Mira", image: "" });
    const damaged = { ...newCharacter({ name: "Broken", image: "" }), sheet: { ...newCharacter({ name: "Broken", image: "" }).sheet, items: [null] } };
    const original = JSON.stringify([healthy, damaged]);
    const getItem = vi.fn(() => original);
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { getItem, setItem });

    vi.resetModules();
    const { characterStore } = await import("@/lib/character");
    expect(characterStore.getAll().map((character) => character.name)).toEqual(["Mira"]);
    expect(characterStore.getStorageWarning()).toMatchObject({
      kind: "corrupt",
      recoveryData: original,
      message: expect.stringContaining("skipped 1"),
    });

    characterStore.upsert(newCharacter({ name: "New hero", image: "" }));
    expect(setItem).not.toHaveBeenCalled();
    expect(getItem).toHaveBeenCalledTimes(1);
  });

  it("skips a malformed character without discarding other valid records", async () => {
    const { newCharacter } = await import("@/lib/character");
    const first = newCharacter({ name: "Arin", image: "" });
    const second = newCharacter({ name: "Bela", image: "" });
    const malformed = { ...newCharacter({ name: "Damaged", image: "" }), sheet: null };
    const raw = JSON.stringify([first, malformed, second]);
    vi.stubGlobal("localStorage", { getItem: vi.fn(() => raw), setItem: vi.fn() });

    vi.resetModules();
    const { characterStore } = await import("@/lib/character");
    expect(characterStore.getAll().map((character) => character.name)).toEqual(["Arin", "Bela"]);
    expect(characterStore.getStorageWarning()).toMatchObject({ kind: "corrupt", recoveryData: raw });
  });

});