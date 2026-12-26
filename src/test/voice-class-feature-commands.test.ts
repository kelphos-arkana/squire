import { describe, expect, it } from "vitest";
import { parseClassFeatureVoiceCommand } from "@/lib/voice-assistant";

describe("spoken class feature commands", () => {
  it("lists features and class choices", () => {
    expect(parseClassFeatureVoiceCommand("List my class features")).toEqual({ kind: "list" });
    expect(parseClassFeatureVoiceCommand("¿Qué dotes tengo?")).toEqual({ kind: "list" });
    expect(parseClassFeatureVoiceCommand("Show my class choices")).toEqual({ kind: "choices" });
  });

  it("uses and restores a named feature in English and Spanish", () => {
    expect(parseClassFeatureVoiceCommand("Use Second Wind")).toEqual({ kind: "use", name: "second wind" });
    expect(parseClassFeatureVoiceCommand("Activa Action Surge")).toEqual({ kind: "use", name: "action surge" });
    expect(parseClassFeatureVoiceCommand("Usa inspiración bárdica")).toEqual({ kind: "use", name: "inspiracion bardica" });
    expect(parseClassFeatureVoiceCommand("Restore one use of Bardic Inspiration")).toEqual({ kind: "restore", name: "bardic inspiration" });
    expect(parseClassFeatureVoiceCommand("Recupera Second Wind")).toEqual({ kind: "restore", name: "second wind" });
  });

  it("ignores unrelated speech", () => {
    expect(parseClassFeatureVoiceCommand("How many arrows do I have")).toBeNull();
  });
});
