import { describe, expect, it } from "vitest";
import { parseCharacterStatusVoiceCommand } from "@/lib/voice-assistant";

describe("spoken character status commands", () => {
  it("understands active condition questions in English and Spanish", () => {
    expect(parseCharacterStatusVoiceCommand("What are my active conditions")).toEqual({ kind: "conditions" });
    expect(parseCharacterStatusVoiceCommand("¿Qué condiciones tengo?")).toEqual({ kind: "conditions" });
  });

  it("adds and removes named conditions", () => {
    expect(parseCharacterStatusVoiceCommand("Add poisoned")).toEqual({ kind: "condition", operation: "add", name: "poisoned" });
    expect(parseCharacterStatusVoiceCommand("Quita frightened")).toEqual({ kind: "condition", operation: "remove", name: "frightened" });
  });

  it("reads and changes exhaustion from zero through six", () => {
    expect(parseCharacterStatusVoiceCommand("What is my exhaustion level")).toEqual({ kind: "exhaustion" });
    expect(parseCharacterStatusVoiceCommand("Set exhaustion to 3")).toEqual({ kind: "setExhaustion", level: 3 });
    expect(parseCharacterStatusVoiceCommand("Pon agotamiento a seis")).toEqual({ kind: "setExhaustion", level: 6 });
  });

  it("reads, sets, and ends concentration", () => {
    expect(parseCharacterStatusVoiceCommand("What am I concentrating on")).toEqual({ kind: "concentration" });
    expect(parseCharacterStatusVoiceCommand("Concentrate on Bless")).toEqual({ kind: "setConcentration", spell: "bless" });
    expect(parseCharacterStatusVoiceCommand("Termina concentración")).toEqual({ kind: "endConcentration" });
  });

  it("does not interpret unrelated speech as a status command", () => {
    expect(parseCharacterStatusVoiceCommand("How many arrows do I have")).toBeNull();
  });
});
