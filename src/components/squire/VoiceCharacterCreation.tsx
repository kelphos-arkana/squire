import { useEffect, useMemo, useRef, useState } from "react";
import { Languages, Mic, Square } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SRD, SUBCLASS_LEVELS } from "@/lib/srd";
import { SKILLS } from "@/lib/character";
import type { CatalogEntry } from "@/lib/catalog";
import type { HitPointResult } from "./HitPointSetup";
import { allEntries, homebrewStore } from "@/lib/catalog";
import { getSpellcastingProgress } from "@/lib/spell-progression";
import { abilityModifier } from "@/lib/statistics";
import type { InitialSpellSelectionData } from "./InitialSpellSelection";

type AbilityKey = "str" | "dex" | "con" | "int" | "wis" | "cha";
type AbilityMethod = "manual" | "rolling" | "pointBuy" | "standardArray";
type Step = "name" | "class" | "race" | "subrace" | "background" | "alignment" | "level" | "subclass" | "skills" | "equipment" | "racialChoices" | "hitPointMethod" | "spellSelection" | "abilityMethod" | AbilityKey;
export type VoiceCreationDraft = {
  name: string; className: string; race: string; subrace: string; background: string; alignment: string; level: number; subclass: string; classSkills: string[]; equipmentSelections: Record<string, string[]>; equipmentIndex: number; abilityChoices: AbilityKey[]; hitPoints?: HitPointResult; spellSelections: InitialSpellSelectionData[]; spellStage: "cantrips" | "main" | "prepared"; abilityAssigned: AbilityKey[];
  abilityMethod: AbilityMethod; abilityScores: Record<AbilityKey, number>; abilityRollTotals: number[];
};
type Props = { open: boolean; onOpenChange: (open: boolean) => void; onComplete: (draft: VoiceCreationDraft) => void };

const ALIGNMENTS = ["Lawful Good", "Neutral Good", "Chaotic Good", "Lawful Neutral", "True Neutral", "Chaotic Neutral", "Lawful Evil", "Neutral Evil", "Chaotic Evil", "Unaligned"];
const ABILITIES: { key: AbilityKey; label: string }[] = [
  { key: "str", label: "Strength" }, { key: "dex", label: "Dexterity" }, { key: "con", label: "Constitution" },
  { key: "int", label: "Intelligence" }, { key: "wis", label: "Wisdom" }, { key: "cha", label: "Charisma" },
];
const METHODS: { key: AbilityMethod; label: string }[] = [
  { key: "manual", label: "Manual assignment" }, { key: "standardArray", label: "Standard array" },
  { key: "pointBuy", label: "Point buy" }, { key: "rolling", label: "Roll 4d6, drop the lowest" },
];
const LABELS: Record<Step, string> = {
  name: "Name", class: "Class", race: "Race", subrace: "Subrace", background: "Background", alignment: "Alignment", level: "Class level", subclass: "Subclass", skills: "Class skill proficiencies", equipment: "Starting equipment", racialChoices: "Racial ability bonuses", hitPointMethod: "Hit point method", spellSelection: "Spell selection",
  abilityMethod: "Ability score method", str: "Strength", dex: "Dexterity", con: "Constitution",
  int: "Intelligence", wis: "Wisdom", cha: "Charisma",
};
const INFORMATION: Record<Step, string> = {
  name: "Your character's name. Say the name you want to use.",
  class: "Your class defines your character's main abilities, combat role, and special features.",
  race: "Your race describes your character's ancestry and grants traits such as movement, senses, and other features.",
  subrace: "Your subrace is a more specific lineage within your race and can grant additional traits and ability bonuses.",
  background: "Your background describes what your character did before becoming an adventurer. It can grant skills and other proficiencies.",
  alignment: "Alignment describes your character moral outlook and attitude toward order and chaos.", level: "Your class level determines which features and spells your character has. The total character level cannot exceed 20.", subclass: "Your subclass specializes your class and grants additional features.", skills: "Your class grants proficiency in a number of skills. Choose each one from the available list. These proficiencies improve your skill checks.", equipment: "Choose the equipment your class provides. Fixed equipment is added automatically; you only need to make the listed choices.", racialChoices: "Your ancestry grants additional bonuses to selected ability scores. Choose the required number of different abilities.", hitPointMethod: "Your first character level receives the maximum value of its hit die. Later levels use either the average or a roll, plus your Constitution modifier.", spellSelection: "Choose the spells your character knows, prepares, or records in a spellbook. Squire will enforce the number of choices allowed by your class and level.",
  abilityMethod: "Choose how to generate your six ability scores. Manual lets you say each score. Standard array assigns 15, 14, 13, 12, 10 and 8 once each. Point buy uses 27 points. Rolling generates six rolls using four six-sided dice and discards the lowest die.",
  str: "Strength measures physical power. Say a score between 3 and 20, or one of the available values for your chosen method.",
  dex: "Dexterity measures agility, reflexes and balance. Say a score between 3 and 20, or one of the available values for your chosen method.",
  con: "Constitution measures endurance and resilience. Say a score between 3 and 20, or one of the available values for your chosen method.",
  int: "Intelligence measures reasoning, memory and knowledge. Say a score between 3 and 20, or one of the available values for your chosen method.",
  wis: "Wisdom measures awareness, intuition and insight. Say a score between 3 and 20, or one of the available values for your chosen method.",
  cha: "Charisma measures confidence, presence and force of personality. Say a score between 3 and 20, or one of the available values for your chosen method.",
};
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const choicesFor = (step: Step, draft?: VoiceCreationDraft) => step === "class" || step === "race" || step === "background"
  ? SRD.filter((entry) => entry.category === step).map((entry) => entry.name).sort((a, b) => a.localeCompare(b))
  : step === "subrace" ? SRD.filter((entry) => entry.category === "subrace" && entry.parent === draft?.race).map((entry) => entry.name).sort()
  : step === "subclass" ? SRD.filter((entry) => entry.category === "subclass" && entry.parent === draft?.className).map((entry) => entry.name).sort()
  : step === "racialChoices" ? (() => { const bonus = draft ? racialChoiceInfo(draft) : undefined; return SKILLS.length ? ["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"].filter((label) => !(bonus?.exclude ?? []).includes(({ Strength: "str", Dexterity: "dex", Constitution: "con", Intelligence: "int", Wisdom: "wis", Charisma: "cha" } as Record<string, AbilityKey>)[label])); })()
  : step === "skills" ? (() => { const raw = SRD.find((entry) => entry.category === "class" && entry.name === draft?.className)?.skillChoices ?? ""; const listed = raw.includes(":") ? raw.slice(raw.indexOf(":") + 1).trim().split(",").map((name) => name.trim()) : []; return (listed.length ? listed.map((name) => SKILLS.find((skill) => skill.label.toLowerCase() === name.toLowerCase())?.label).filter((name): name is string => !!name) : SKILLS.map((skill) => skill.label)); })()
  : step === "alignment" ? ALIGNMENTS : step === "abilityMethod" ? METHODS.map((method) => method.label) : [];
const spellProgressFor = (draft: VoiceCreationDraft) => { const cls = SRD.find((entry) => entry.category === "class" && entry.name === draft.className); const ability = cls?.spellcasting ?? getSpellcastingProgress(draft.className, draft.level, 0).ability; const race = SRD.find((entry) => entry.category === "race" && entry.name === draft.race); const subrace = SRD.find((entry) => entry.category === "subrace" && entry.name === draft.subrace); const bonus = racialChoiceInfo(draft); const score = draft.abilityScores[ability] + (race?.abilityBonuses?.[ability] ?? 0) + (subrace?.abilityBonuses?.[ability] ?? 0) + (draft.abilityChoices.includes(ability) ? (bonus?.amount ?? 0) : 0); return getSpellcastingProgress(draft.className, draft.level, abilityModifier(score)); };
const spellCatalogFor = (draft: VoiceCreationDraft) => allEntries(homebrewStore.list()).filter((entry) => entry.category === "spell" && (entry.spell?.classes?.some((name) => name.toLowerCase() === draft.className.toLowerCase()) || (entry.source === "homebrew" && (entry.parent ?? "").toLowerCase() === draft.className.toLowerCase())));
const racialChoiceInfo = (draft: VoiceCreationDraft) => { const race = SRD.find((entry) => entry.category === "race" && entry.name === draft.race); const subrace = SRD.find((entry) => entry.category === "subrace" && entry.name === draft.subrace); return race?.abilityBonusChoices ?? subrace?.abilityBonusChoices; };
const skillChoiceCount = (draft: VoiceCreationDraft) => Number((SRD.find((entry) => entry.category === "class" && entry.name === draft.className)?.skillChoices ?? "").match(/choose\s+(?:any\s+)?(\d+)/i)?.[1] ?? 0);
const equipmentChoicesFor = (draft: VoiceCreationDraft) => SRD.find((entry) => entry.category === "class" && entry.name === draft.className)?.startingEquipment?.choices ?? [];
const currentEquipmentState = (draft: VoiceCreationDraft) => { const choice = equipmentChoicesFor(draft)[draft.equipmentIndex]; if (!choice) return null; const selected = draft.equipmentSelections[choice.id] ?? []; const option = choice.options?.find((item) => item.label === selected[0]); const pickFrom = option?.pickFrom ?? choice.pickFrom; const pickCount = option?.pickCount ?? choice.pickCount ?? 1; if (choice.options && !selected[0]) return { choice, selected, options: choice.options.map((item) => item.label), prompt: choice.prompt, offset: 0, needed: 1 }; if (pickFrom && selected.slice(choice.options ? 1 : 0).length < pickCount) return { choice, selected, options: pickFrom, prompt: "Choose " + (pickCount > 1 ? pickCount + " items" : "one item") + " for " + choice.prompt, offset: choice.options ? 1 : 0, needed: pickCount }; return { choice, selected, options: [], prompt: choice.prompt, offset: 0, needed: 0 }; };
const costs: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const spokenNumbers: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16,
  diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20,
};
const parseSpokenScore = (text: string) => {
  const digit = text.match(/\d+/)?.[0];
  if (digit) return Number(digit);
  const word = text.split(" ").find((part) => spokenNumbers[part] !== undefined);
  return word ? spokenNumbers[word] : NaN;
};
const rollAbilityScores = () => Array.from({ length: 6 }, () => {
  const dice = Array.from({ length: 4 }, () => Math.floor(Math.random() * 6) + 1);
  return dice.reduce((sum, die) => sum + die, 0) - Math.min(...dice);
});
type SpeechResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type SpeechErrorEvent = { error: string };
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: SpeechResultEvent) => void) | null; onerror: ((event: SpeechErrorEvent) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void; abort: () => void };
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

export function VoiceCharacterCreation({ open, onOpenChange, onComplete }: Props) {
  const [step, setStep] = useState<Step>("name");
  const [draft, setDraft] = useState<VoiceCreationDraft>({
    name: "", className: "", race: "", subrace: "", background: "", alignment: "", level: 1, subclass: "", classSkills: [], equipmentSelections: {}, equipmentIndex: 0, abilityChoices: [], spellSelections: [], spellStage: "cantrips", abilityAssigned: [], abilityMethod: "standardArray",
    abilityScores: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }, abilityRollTotals: [],
  });
  const [notice, setNotice] = useState("Creating character. Name?");
  const [heard, setHeard] = useState("");
  const [error, setError] = useState("");
  const [language, setLanguage] = useState<"en-US" | "es-MX">(() => typeof window !== "undefined" && window.localStorage.getItem("squire.voice-language") === "es-MX" ? "es-MX" : "en-US");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<Recognition | null>(null);
  const stepRef = useRef<Step>("name");
  const draftRef = useRef(draft);
  const options = useMemo(() => choicesFor(step, draft), [step, draft]);

  useEffect(() => {
    if (!open || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance("Creating character. Name?");
    utterance.lang = language;
    window.speechSynthesis.speak(utterance);
    return () => window.speechSynthesis.cancel();
  }, [open, language]);

  const speak = (message: string) => {
    setNotice(message);
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = language;
    window.speechSynthesis.speak(utterance);
  };
  const updateDraft = (next: VoiceCreationDraft) => { draftRef.current = next; setDraft(next); };
  const dynamicSteps = (value = draftRef.current): Step[] => ["name", "class", "race", ...(choicesFor("subrace", value).length ? ["subrace" as Step] : []), "background", "alignment", "level", ...(value.level >= (SUBCLASS_LEVELS[value.className] ?? 3) && choicesFor("subclass", value).length ? ["subclass" as Step] : []), ...(skillChoiceCount(value) > 0 ? ["skills" as Step] : []), ...(equipmentChoicesFor(value).length ? ["equipment" as Step] : []), "abilityMethod", "str", "dex", "con", "int", "wis", "cha", ...(racialChoiceInfo(value)?.count ? ["racialChoices" as Step] : []), "hitPointMethod", ...(spellProgressFor(value).mode !== "none" ? ["spellSelection" as Step] : [])];
  const nextStep = (current: Step) => { const list = dynamicSteps(); return list[Math.min(list.length - 1, list.indexOf(current) + 1)]; };
  const previousStep = (current: Step) => { const list = dynamicSteps(); return list[Math.max(0, list.indexOf(current) - 1)]; };
  const prompt = (next: Step) => {
    stepRef.current = next;
    setStep(next);
    if (next === "abilityMethod") speak("Ability score method? Say Manual assignment, Standard array, Point buy, or Roll 4d6 drop the lowest.");
    else if (next === "equipment") { const state = currentEquipmentState(draftRef.current); speak(state ? state.prompt + " Say Options to hear the choices." : "Starting equipment complete."); }
    else if (next === "level") speak("Class level? Say a number from 1 to 20.");
    else if (next === "hitPointMethod") speak("Hit point method? Say Average or Roll hit dice.");
    else if (next === "spellSelection") { const progress = spellProgressFor(draftRef.current); const stage = draftRef.current.spellStage; const count = stage === "cantrips" ? progress.cantrips : stage === "main" ? progress.mode === "known" ? progress.spellsKnown : progress.mode === "spellbook" ? 6 + Math.max(0, draftRef.current.level - 1) * 2 : progress.preparedLimit : progress.preparedLimit; speak((stage === "cantrips" ? "Choose " + count + " cantrips." : stage === "main" ? "Choose " + count + " spells." : "Choose up to " + count + " spells to prepare from your spellbook.") + " Say Options to hear the available spells. Say Done when finished if the choice is optional."); }
    else if (ABILITIES.some((ability) => ability.key === next)) {
      const method = draftRef.current.abilityMethod;
      const extra = method === "standardArray" ? " Available scores: 15, 14, 13, 12, 10, 8."
        : method === "pointBuy" ? " Choose a score from 8 to 15. You have 27 points in total."
        : method === "rolling" ? " Your rolls are: " + draftRef.current.abilityRollTotals.join(", ") + ". Assign one roll to this ability."
        : " Say a score from 3 to 20.";
      speak(LABELS[next] + "?" + extra);
    } else speak(LABELS[next] + "?");
  };
  const close = () => {
    recognitionRef.current?.abort();
    window.speechSynthesis?.cancel();
    setListening(false);
    onOpenChange(false);
  };
  const finish = (next: VoiceCreationDraft) => {
    const message = "Character creation choices entered. Continue to the final review and confirm your character.";
    setNotice(message);
    if ("speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined") {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(message);
      utterance.lang = language;
      utterance.onend = () => { onComplete(next); close(); };
      window.speechSynthesis.speak(utterance);
    } else { onComplete(next); close(); }
  };
  const handleTranscript = (raw: string) => {
    const text = normalize(raw);
    setHeard(raw);
    setError("");
    if (/^(cancel|cancel creation|stop|cancelar|cancela)$/.test(text)) { speak("Creation cancelled."); close(); return; }
    if (/^(repeat|again|repite|repetir)$/.test(text)) { prompt(stepRef.current); return; }
    if (/^(go back|back|previous|atras|regresar|anterior)$/.test(text)) {
      const previous = previousStep(stepRef.current);
      if (previous !== stepRef.current) prompt(previous); else speak("This is the first step. Name?");
      return;
    }
    if (/^(information|info|informacion)$/.test(text)) { speak(INFORMATION[stepRef.current]); return; }
    if (/^(options|option|opciones|opcion)$/.test(text)) {
      const current = stepRef.current;
      if (current === "name") speak("Say the name you want for your character.");
      else if (ABILITIES.some((ability) => ability.key === current)) prompt(current);
      else if (current === "level") speak("Choose a class level from 1 to 20.");
      else if (current === "skills") speak("Available skills are: " + choicesFor(current, draftRef.current).join(", "));
      else if (current === "racialChoices") speak("Available abilities are: " + choicesFor(current, draftRef.current).join(", "));
      else if (current === "hitPointMethod") speak("Choose Average or Roll hit dice.");
      else if (current === "spellSelection") { const stage = draftRef.current.spellStage; const selected = draftRef.current.spellSelections[0]; const catalog = spellCatalogFor(draftRef.current); const options = stage === "cantrips" ? catalog.filter((entry) => Number(entry.spell?.level ?? 0) === 0) : stage === "prepared" ? catalog.filter((entry) => selected?.spellIds.includes(entry.id) && Number(entry.spell?.level ?? 0) > 0) : catalog.filter((entry) => Number(entry.spell?.level ?? 0) > 0 && Number(entry.spell?.level ?? 0) <= spellProgressFor(draftRef.current).maxSpellLevel); speak("Available spells: " + options.map((entry) => entry.name).join(", ")); }
      else if (current === "equipment") { const state = currentEquipmentState(draftRef.current); speak(state ? "Available choices are: " + state.options.join(", ") : "Starting equipment complete."); }
      else speak("Available options are: " + choicesFor(current, draftRef.current).join(", ") + ".");
      return;
    }
    if (/^(help|ayuda)$/.test(text)) { speak("You can say your choice, Information, Options, Repeat, Go back, or Cancel creation."); return; }

    const current = stepRef.current;
    if (current === "name") {
      if (!raw.trim()) { speak("I didn't hear a name. Name?"); return; }
      const next = { ...draftRef.current, name: raw.trim() };
      updateDraft(next); prompt("class"); return;
    }
    if (current === "abilityMethod") {
      const method = METHODS.find((item) => normalize(item.label) === text || normalize(item.key) === text || (item.key === "rolling" && text.includes("roll")) || (item.key === "standardArray" && text.includes("standard")) || (item.key === "pointBuy" && text.includes("point")) || (item.key === "manual" && text.includes("manual")));
      if (!method) { speak("Please choose Manual assignment, Standard array, Point buy, or Roll 4d6 drop the lowest."); return; }
      const rolls = method.key === "rolling" ? rollAbilityScores() : [];
      const scores = method.key === "standardArray" ? { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }
        : method.key === "pointBuy" ? { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }
        : method.key === "rolling" ? { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 }
        : { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
      const next = { ...draftRef.current, abilityMethod: method.key, abilityScores: scores, abilityRollTotals: rolls };
      updateDraft(next); prompt("str"); return;
    }
    if (current === "skills") { const raw = SRD.find((entry) => entry.category === "class" && entry.name === draftRef.current.className)?.skillChoices ?? ""; const count = Number(raw.match(/choose\\s+(?:any\\s+)?(\\d+)/i)?.[1] ?? 0); const selected = choicesFor("skills", draftRef.current).find((choice) => normalize(choice) === text || normalize(choice).includes(text)); if (/^(done|finished|listo|terminado)$/.test(text)) { if (draftRef.current.classSkills.length !== count) { speak("Choose " + count + " skills. You have selected " + draftRef.current.classSkills.length + "."); return; } prompt(nextStep(current)); return; } if (!selected) { speak("Say one skill from the options, or say Options."); return; } const key = SKILLS.find((skill) => skill.label === selected)?.key; if (!key) return; if (draftRef.current.classSkills.includes(key)) { speak(selected + " is already selected."); return; } const nextSkills = [...draftRef.current.classSkills, key]; if (nextSkills.length > count) { speak("You can choose only " + count + " skills."); return; } const next = { ...draftRef.current, classSkills: nextSkills }; updateDraft(next); if (nextSkills.length === count) { speak("Class skills selected."); prompt(nextStep(current)); } else speak(selected + " selected. Choose " + (count - nextSkills.length) + " more."); return; }
    if (current === "hitPointMethod") {
      const rolling = text.includes("roll") || text.includes("tirar") || text.includes("tirada");
      const average = text.includes("average") || text.includes("promedio") || text.includes("media");
      if (!rolling && !average) { speak("Say Average or Roll hit dice."); return; }
      const classEntry = SRD.find((entry) => entry.category === "class" && entry.name === draftRef.current.className);
      const die = Number(classEntry?.hitDie?.replace(/[^0-9]/g, "") || 8);
      const race = SRD.find((entry) => entry.category === "race" && entry.name === draftRef.current.race);
      const subrace = SRD.find((entry) => entry.category === "subrace" && entry.name === draftRef.current.subrace);
      const choiceBonus = racialChoiceInfo(draftRef.current);
      const conScore = draftRef.current.abilityScores.con + (race?.abilityBonuses?.con ?? 0) + (subrace?.abilityBonuses?.con ?? 0) + (draftRef.current.abilityChoices.includes("con") ? (choiceBonus?.amount ?? 0) : 0);
      const conMod = Math.floor((conScore - 10) / 2);
      const levels = Array.from({ length: draftRef.current.level }, (_, index) => {
        const dieValue = index === 0 ? die : rolling ? Math.floor(Math.random() * die) + 1 : Math.ceil(die / 2) + 1;
        return { className: draftRef.current.className, level: index + 1, hitDie: "d" + die, rolls: [dieValue], hp: Math.max(1, dieValue + conMod) };
      });
      const hitPoints: HitPointResult = { method: rolling ? "rolling" : "average", constitutionModifier: conMod, levels, total: levels.reduce((sum, entry) => sum + entry.hp, 0) };
      const next = { ...draftRef.current, hitPoints };
      updateDraft(next);
      if (spellProgressFor(next).mode !== "none") { speak("Hit points calculated. Total: " + hitPoints.total + ". Now choose your spells."); prompt("spellSelection"); }
      else { speak("Hit points calculated. Total: " + hitPoints.total + ". Your character setup is ready."); finish(next); }
      return;
    }
    if (current === "spellSelection") {
      const progress = spellProgressFor(draftRef.current);
      const stage = draftRef.current.spellStage;
      const existing = draftRef.current.spellSelections[0] ?? { className: draftRef.current.className, mode: progress.mode === "none" ? "known" : progress.mode, spellIds: [], cantripIds: [], preparedIds: [] };
      const catalog = spellCatalogFor(draftRef.current);
      if (/^(done|finished|listo|terminado)$/.test(text)) {
        if (stage === "cantrips" && existing.cantripIds.length < progress.cantrips) { speak("Choose " + progress.cantrips + " cantrips before continuing."); return; }
        if (stage === "main" && progress.mode === "known" && existing.spellIds.length < progress.spellsKnown) { speak("Choose " + progress.spellsKnown + " spells before continuing."); return; }
        if (stage === "main" && progress.mode === "spellbook" && existing.spellIds.length < 6 + Math.max(0, draftRef.current.level - 1) * 2) { speak("Choose the required number of spells for your spellbook."); return; }
        if (stage === "cantrips") { const next = { ...draftRef.current, spellStage: "main" as const, spellSelections: [existing] }; updateDraft(next); prompt("spellSelection"); return; }
        if (stage === "main" && progress.mode === "spellbook") { const next = { ...draftRef.current, spellStage: "prepared" as const, spellSelections: [existing] }; updateDraft(next); prompt("spellSelection"); return; }
        finish({ ...draftRef.current, spellSelections: [existing] }); return;
      }
      const options = stage === "cantrips" ? catalog.filter((entry) => Number(entry.spell?.level ?? 0) === 0) : stage === "prepared" ? catalog.filter((entry) => existing.spellIds.includes(entry.id) && Number(entry.spell?.level ?? 0) > 0) : catalog.filter((entry) => Number(entry.spell?.level ?? 0) > 0 && Number(entry.spell?.level ?? 0) <= progress.maxSpellLevel);
      const chosen = options.find((entry) => normalize(entry.name) === text || normalize(entry.name).includes(text));
      if (!chosen) { speak("I couldn't find that spell in the available list. Say Options to hear the names."); return; }
      const key = stage === "cantrips" ? "cantripIds" : stage === "prepared" ? "preparedIds" : "spellIds";
      const currentIds = existing[key];
      if (currentIds.includes(chosen.id)) { speak(chosen.name + " is already selected."); return; }
      const limit = stage === "cantrips" ? progress.cantrips : stage === "main" ? progress.mode === "known" ? progress.spellsKnown : progress.mode === "spellbook" ? 6 + Math.max(0, draftRef.current.level - 1) * 2 : progress.preparedLimit : progress.preparedLimit;
      if (currentIds.length >= limit) { speak("You have already selected the maximum number for this group."); return; }
      const updated = { ...existing, [key]: [...currentIds, chosen.id] };
      const next = { ...draftRef.current, spellSelections: [updated] };
      updateDraft(next);
      if (updated[key].length >= limit && limit > 0) {
        if (stage === "cantrips") { const following = { ...next, spellStage: "main" as const }; updateDraft(following); prompt("spellSelection"); return; }
        if (stage === "main" && progress.mode === "spellbook") { const following = { ...next, spellStage: "prepared" as const }; updateDraft(following); prompt("spellSelection"); return; }
        finish(next); return;
      }
      speak(chosen.name + " selected. Choose " + (limit - updated[key].length) + " more, or say Done if optional.");
      return;
    }
    if (current === "hitPointMethod") {
      const rolling = text.includes("roll") || text.includes("tirar") || text.includes("tirada");
      const average = text.includes("average") || text.includes("promedio") || text.includes("media");
      if (!rolling && !average) { speak("Say Average or Roll hit dice."); return; }
      const classEntry = SRD.find((entry) => entry.category === "class" && entry.name === draftRef.current.className);
      const die = Number(classEntry?.hitDie?.replace(/[^0-9]/g, "") || 8);
      const race = SRD.find((entry) => entry.category === "race" && entry.name === draftRef.current.race);
      const subrace = SRD.find((entry) => entry.category === "subrace" && entry.name === draftRef.current.subrace);
      const choiceBonus = racialChoiceInfo(draftRef.current);
      const conScore = draftRef.current.abilityScores.con + (race?.abilityBonuses?.con ?? 0) + (subrace?.abilityBonuses?.con ?? 0) + (draftRef.current.abilityChoices.includes("con") ? (choiceBonus?.amount ?? 0) : 0);
      const conMod = Math.floor((conScore - 10) / 2);
      const levels = Array.from({ length: draftRef.current.level }, (_, index) => {
        const dieValue = index === 0 ? die : rolling ? Math.floor(Math.random() * die) + 1 : Math.ceil(die / 2) + 1;
        return { className: draftRef.current.className, level: index + 1, hitDie: "d" + die, rolls: [dieValue], hp: Math.max(1, dieValue + conMod) };
      });
      const hitPoints: HitPointResult = { method: rolling ? "rolling" : "average", constitutionModifier: conMod, levels, total: levels.reduce((sum, entry) => sum + entry.hp, 0) };
      const next = { ...draftRef.current, hitPoints };
      updateDraft(next);
      speak("Hit points calculated. Total hit points: " + hitPoints.total + ".");
      finish(next);
      return;
    }
    if (current === "racialChoices") {
      const bonus = racialChoiceInfo(draftRef.current);
      const count = bonus?.count ?? 0;
      const labels: Record<string, AbilityKey> = { strength: "str", dexterity: "dex", constitution: "con", intelligence: "int", wisdom: "wis", charisma: "cha" };
      const key = labels[text];
      if (!key || (bonus?.exclude ?? []).includes(key)) { speak("Choose a different ability from the available options."); return; }
      if (draftRef.current.abilityChoices.includes(key)) { speak("That ability is already selected."); return; }
      const nextChoices = [...draftRef.current.abilityChoices, key];
      const next = { ...draftRef.current, abilityChoices: nextChoices };
      updateDraft(next);
      if (nextChoices.length === count) { speak("Racial bonuses selected."); prompt(nextStep(current)); }
      else speak("Selected. Choose " + (count - nextChoices.length) + " more abilities.");
      return;
    }
    if (current === "equipment") {
      const state = currentEquipmentState(draftRef.current);
      if (!state) { prompt(nextStep(current)); return; }
      const chosen = state.options.find((option) => normalize(option) === text || normalize(option).includes(text));
      if (!chosen) { speak("I couldn't match that equipment choice. Say Options to hear the available choices."); return; }
      const nextSelection = [...state.selected];
      nextSelection[state.offset + nextSelection.slice(state.offset).length] = chosen;
      const nextSelections = { ...draftRef.current.equipmentSelections, [state.choice.id]: nextSelection };
      let nextDraft = { ...draftRef.current, equipmentSelections: nextSelections };
      updateDraft(nextDraft);
      const afterChoice = currentEquipmentState(nextDraft);
      if (afterChoice && afterChoice.needed > 0) { speak(afterChoice.prompt + " Say Options to hear the choices."); return; }
      nextDraft = { ...nextDraft, equipmentIndex: nextDraft.equipmentIndex + 1 };
      updateDraft(nextDraft);
      if (currentEquipmentState(nextDraft)) { prompt("equipment"); return; }
      prompt(nextStep("equipment"));
      return;
    }
    if (current === "level") { const level = parseSpokenScore(text); if (!Number.isInteger(level) || level < 1 || level > 20) { speak("Choose a class level from 1 to 20."); return; } const next = { ...draftRef.current, level, subclass: "" }; updateDraft(next); const subclassLevel = SUBCLASS_LEVELS[next.className] ?? 3; prompt(level >= subclassLevel && choicesFor("subclass", next).length ? "subclass" : "abilityMethod"); return; }
    if (current === "class" || current === "race" || current === "subrace" || current === "background" || current === "alignment" || current === "subclass") {
      const choices = choicesFor(current, draftRef.current);
      const selected = choices.find((choice) => normalize(choice) === text)
        ?? choices.find((choice) => text.includes(normalize(choice)) || normalize(choice).includes(text));
      if (!selected) { speak("I couldn't match that to an available " + LABELS[current].toLowerCase() + ". Say Options to hear the list, or try again."); return; }
      const key = current === "class" ? "className" : current;
      const next = { ...draftRef.current, [key]: selected, ...(current === "class" ? { subclass: "" } : {}) };
      updateDraft(next);
      prompt(nextStep(current));
      return;
    }

    if (ABILITIES.some((ability) => ability.key === current)) {
      const score = parseSpokenScore(text);
      if (!Number.isInteger(score)) { speak("Please say a number for " + LABELS[current] + "."); return; }
      const method = draftRef.current.abilityMethod;
      const scores = draftRef.current.abilityScores;
      if (method === "manual" && (score < 3 || score > 20)) { speak("Manual scores must be between 3 and 20. Try again."); return; }
      if (method === "standardArray" && (![15, 14, 13, 12, 10, 8].includes(score) || draftRef.current.abilityAssigned.some((key) => key !== current && scores[key] === score))) { speak("Use each standard array score once: 15, 14, 13, 12, 10, and 8."); return; }
      if (method === "pointBuy") {
        if (score < 8 || score > 15) { speak("Point buy scores must be between 8 and 15."); return; }
        const nextScores = { ...scores, [current]: score };
        const spent = Object.values(nextScores).reduce((sum, value) => sum + (costs[value] ?? 99), 0);
        if (spent > 27) { speak("That would exceed the 27 point budget. Choose a lower score."); return; }
      }
      if (method === "rolling") {
        const remaining = [...draftRef.current.abilityRollTotals];
        for (const key of draftRef.current.abilityAssigned) if (key !== current) {
          const index = remaining.indexOf(scores[key]);
          if (index >= 0) remaining.splice(index, 1);
        }
        const index = remaining.indexOf(score);
        if (index < 0) { speak("That number is not one of your remaining rolls. Your remaining rolls are: " + remaining.join(", ")); return; }
      }
      const nextScores = { ...scores, [current]: score };
      const next = { ...draftRef.current, abilityScores: nextScores, abilityAssigned: draftRef.current.abilityAssigned.includes(current) ? draftRef.current.abilityAssigned : [...draftRef.current.abilityAssigned, current] };
      updateDraft(next);
      if (current === "cha") {
        if (racialChoiceInfo(next)?.count) prompt("racialChoices");
        else { speak("Charisma saved. Your ability scores are ready."); finish(next); }
      } else {
        prompt(nextStep(current));
      }
      return;
    }
  };

  const startListening = () => {
    const Constructor = (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;
    if (!Constructor) { setError("Speech recognition is unavailable. Try the latest Chrome on Android."); return; }
    window.speechSynthesis?.cancel();
    const recognition = new Constructor();
    recognition.lang = language;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => handleTranscript(event.results[0]?.[0]?.transcript ?? "");
    recognition.onerror = (event) => { setListening(false); setError(event.error === "not-allowed" ? "Microphone permission was denied." : "I couldn't understand that. Please try again."); };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try { setListening(true); recognition.start(); } catch { setListening(false); setError("I couldn't start the microphone. Please try again."); }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">Create new character</DialogTitle>
          <DialogDescription>Voice-guided character creation. Say your choice, Information, or Options. You can also use Repeat, Go back, and Cancel creation.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4" aria-live="polite">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Current section</p>
          <p className="font-display text-3xl font-bold">{LABELS[step]}</p>
          <p className="text-lg">{notice}</p>
          {heard && <p className="text-sm text-muted-foreground">Heard: “{heard}”</p>}
          {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
          <button type="button" onClick={startListening} className="squire-btn squire-btn-primary min-h-16 justify-center text-2xl">
            {listening ? <Square aria-hidden className="size-6" /> : <Mic aria-hidden className="size-6" />}
            {listening ? "Listening" : "A la orden"}
          </button>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="squire-btn" onClick={() => speak(INFORMATION[step])}>Information</button>
            <button type="button" className="squire-btn" onClick={() => speak(step === "name" ? "Say the name you want for your character." : "Available options are: " + options.join(", "))}>Options</button>
            <button type="button" className="squire-btn" onClick={() => prompt(step)}>Repeat</button>
          </div>
          <button type="button" className="squire-btn self-start" onClick={close}>Cancel creation</button>
          <button type="button" aria-label="Change voice language" className="squire-btn self-start" onClick={() => { const next = language === "en-US" ? "es-MX" : "en-US"; setLanguage(next); window.localStorage.setItem("squire.voice-language", next); }}>
            <Languages aria-hidden className="size-4" /> {language === "en-US" ? "English" : "Español"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
