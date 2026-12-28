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
});
