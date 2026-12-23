import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SUBCLASS_LEVELS } from "@/lib/srd";
import { SKILLS } from "@/lib/character";
import type { CatalogEntry } from "@/lib/catalog";
import type { HitPointResult } from "./HitPointSetup";
import { allEntries, homebrewStore } from "@/lib/catalog";
import { getSpellcastingProgress } from "@/lib/spell-progression";
import { abilityModifier } from "@/lib/statistics";
import type { InitialSpellSelectionData } from "./InitialSpellSelection";
import { CustomRaceForm, CustomSubraceForm, CustomClassForm, CustomSubclassForm, CustomBackgroundForm } from "./CustomContentForms";
import { useAppLanguage } from "@/lib/app-language";
import { localizeVoiceMessage } from "@/lib/voice-localization";
import { CustomContentManager } from "./CustomContentManager";

type AbilityKey = "str" | "dex" | "con" | "int" | "wis" | "cha";
type AbilityMethod = "manual" | "rolling" | "pointBuy" | "standardArray";
type CustomCategory = "race" | "subrace" | "class" | "subclass" | "background";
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
  class: "Your class defines your character's main abilities, combat role, and special features. The available list contains SRD options. To use another class, say Create custom class.",
  race: "Your race describes your character's ancestry and grants traits such as movement, senses, and other features. The available list contains SRD options. To use another race, say Create custom race.",
  subrace: "Your subrace is a more specific lineage within your race and can grant additional traits and ability bonuses. The available list contains SRD options. To use another subrace, say Create custom subrace.",
  background: "Your background describes what your character did before becoming an adventurer. It can grant skills and other proficiencies. The available list contains SRD options. To use another background, say Create custom background.",
  alignment: "Alignment describes your character moral outlook and attitude toward order and chaos.", level: "Your class level determines which features and spells your character has. The total character level cannot exceed 20.", subclass: "Your subclass specializes your class and grants additional features. The available list contains SRD options. To use another subclass, say Create custom subclass.", skills: "Your class grants proficiency in a number of skills. Choose each one from the available list. These proficiencies improve your skill checks.", equipment: "Choose the equipment your class provides. Fixed equipment is added automatically; you only need to make the listed choices.", racialChoices: "Your ancestry grants additional bonuses to selected ability scores. Choose the required number of different abilities.", hitPointMethod: "Your first character level receives the maximum value of its hit die. Later levels use either the average or a roll, plus your Constitution modifier.", spellSelection: "Choose the spells your character knows, prepares, or records in a spellbook. Squire will enforce the number of choices allowed by your class and level.",
  abilityMethod: "Choose how to generate your six ability scores. Manual lets you say each score. Standard array assigns 15, 14, 13, 12, 10 and 8 once each. Point buy uses 27 points. Rolling generates six rolls using four six-sided dice and discards the lowest die.",
  str: "Strength measures physical power. Say a score between 3 and 20, or one of the available values for your chosen method.",
  dex: "Dexterity measures agility, reflexes and balance. Say a score between 3 and 20, or one of the available values for your chosen method.",
  con: "Constitution measures endurance and resilience. Say a score between 3 and 20, or one of the available values for your chosen method.",
  int: "Intelligence measures reasoning, memory and knowledge. Say a score between 3 and 20, or one of the available values for your chosen method.",
  wis: "Wisdom measures awareness, intuition and insight. Say a score between 3 and 20, or one of the available values for your chosen method.",
  cha: "Charisma measures confidence, presence and force of personality. Say a score between 3 and 20, or one of the available values for your chosen method.",
};
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const catalogEntries = () => allEntries(homebrewStore.list());
const choicesFor = (step: Step, draft?: VoiceCreationDraft) => step === "class" || step === "race" || step === "background"
  ? catalogEntries().filter((entry) => entry.category === step).map((entry) => entry.name).sort((a, b) => a.localeCompare(b))
  : step === "subrace" ? catalogEntries().filter((entry) => entry.category === "subrace" && entry.parent === draft?.race).map((entry) => entry.name).sort()
  : step === "subclass" ? catalogEntries().filter((entry) => entry.category === "subclass" && entry.parent === draft?.className).map((entry) => entry.name).sort()
  : step === "racialChoices" ? (() => { const bonus = draft ? racialChoiceInfo(draft) : undefined; return ["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"].filter((label) => !(bonus?.exclude ?? []).includes(({ Strength: "str", Dexterity: "dex", Constitution: "con", Intelligence: "int", Wisdom: "wis", Charisma: "cha" } as Record<string, AbilityKey>)[label])); })()
  : step === "skills" ? (() => { const raw = catalogEntries().find((entry) => entry.category === "class" && entry.name === draft?.className)?.skillChoices ?? ""; const listed = raw.includes(":") ? raw.slice(raw.indexOf(":") + 1).trim().split(",").map((name) => name.trim()) : []; return (listed.length ? listed.map((name) => SKILLS.find((skill) => skill.label.toLowerCase() === name.toLowerCase())?.label).filter((name): name is string => !!name) : SKILLS.map((skill) => skill.label)); })()
  : step === "alignment" ? ALIGNMENTS : step === "abilityMethod" ? METHODS.map((method) => method.label) : [];
const spellProgressFor = (draft: VoiceCreationDraft) => { const cls = catalogEntries().find((entry) => entry.category === "class" && entry.name === draft.className); const ability = cls?.spellcasting ?? getSpellcastingProgress(draft.className, draft.level, 0).ability; const race = catalogEntries().find((entry) => entry.category === "race" && entry.name === draft.race); const subrace = catalogEntries().find((entry) => entry.category === "subrace" && entry.name === draft.subrace); const bonus = racialChoiceInfo(draft); const score = draft.abilityScores[ability] + (race?.abilityBonuses?.[ability] ?? 0) + (subrace?.abilityBonuses?.[ability] ?? 0) + (draft.abilityChoices.includes(ability) ? (bonus?.amount ?? 0) : 0); return getSpellcastingProgress(draft.className, draft.level, abilityModifier(score)); };
const spellCatalogFor = (draft: VoiceCreationDraft) => allEntries(homebrewStore.list()).filter((entry) => entry.category === "spell" && (entry.spell?.classes?.some((name) => name.toLowerCase() === draft.className.toLowerCase()) || (entry.source === "homebrew" && (entry.parent ?? "").toLowerCase() === draft.className.toLowerCase())));
const racialChoiceInfo = (draft: VoiceCreationDraft) => { const race = catalogEntries().find((entry) => entry.category === "race" && entry.name === draft.race); const subrace = catalogEntries().find((entry) => entry.category === "subrace" && entry.name === draft.subrace); return race?.abilityBonusChoices ?? subrace?.abilityBonusChoices; };
const SKILL_CHOICE_FALLBACK: Record<string, number> = { Barbarian: 2, Bard: 3, Cleric: 2, Druid: 2, Fighter: 2, Monk: 2, Paladin: 2, Ranger: 3, Rogue: 4, Sorcerer: 2, Warlock: 2, Wizard: 2 };
const skillChoiceCount = (draft: VoiceCreationDraft) => { const raw = catalogEntries().find((entry) => entry.category === "class" && entry.name === draft.className)?.skillChoices ?? ""; const match = raw.match(/(?:choose|select|pick)\s+(?:any\s+)?(\d+)/i) ?? raw.match(/any\s+(\d+)\s+skills?/i); return Number(match?.[1] ?? SKILL_CHOICE_FALLBACK[draft.className] ?? 0); };
const equipmentChoicesFor = (draft: VoiceCreationDraft) => catalogEntries().find((entry) => entry.category === "class" && entry.name === draft.className)?.startingEquipment?.choices ?? [];
const subclassLevelFor = (className: string) => {
  const customLevels = catalogEntries().filter((entry) => entry.category === "subclass" && entry.parent === className)
    .map((entry) => Number.parseInt(entry.details?.find(([label]) => label === "Subclass selection level")?.[1] ?? "1", 10))
    .filter((level) => Number.isFinite(level) && level >= 1 && level <= 20);
  if (customLevels.length) return Math.min(...customLevels);
  return catalogEntries().find((entry) => entry.category === "class" && entry.name === className)?.source === "homebrew" ? 1 : SUBCLASS_LEVELS[className] ?? 3;
};
const currentEquipmentState = (draft: VoiceCreationDraft) => { const choice = equipmentChoicesFor(draft)[draft.equipmentIndex]; if (!choice) return null; const selected = draft.equipmentSelections[choice.id] ?? []; const option = choice.options?.find((item) => item.label === selected[0]); const pickFrom = option?.pickFrom ?? choice.pickFrom; const pickCount = option?.pickCount ?? choice.pickCount ?? 1; if (choice.options && !selected[0]) return { choice, selected, options: choice.options.map((item) => item.label), prompt: choice.prompt, offset: 0, needed: 1 }; if (pickFrom && selected.slice(choice.options ? 1 : 0).length < pickCount) return { choice, selected, options: pickFrom, prompt: "Choose " + (pickCount > 1 ? pickCount + " items" : "one item") + " for " + choice.prompt, offset: choice.options ? 1 : 0, needed: pickCount }; return { choice, selected, options: [], prompt: choice.prompt, offset: 0, needed: 0 }; };
const costs: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const remainingAbilityOptions = (draft: VoiceCreationDraft, current: AbilityKey) => {
  const assignedElsewhere = draft.abilityAssigned.filter((key) => key !== current);
  if (draft.abilityMethod === "standardArray") {
    return [15, 14, 13, 12, 10, 8].filter((score) => !assignedElsewhere.some((key) => draft.abilityScores[key] === score));
  }
  if (draft.abilityMethod === "rolling") {
    const remaining = [...draft.abilityRollTotals];
    for (const key of assignedElsewhere) {
      const index = remaining.indexOf(draft.abilityScores[key]);
      if (index >= 0) remaining.splice(index, 1);
    }
    return remaining;
  }
  if (draft.abilityMethod === "pointBuy") {
    const spentElsewhere = assignedElsewhere.reduce((sum, key) => sum + (costs[draft.abilityScores[key]] ?? 99), 0);
    return Object.keys(costs).map(Number).filter((score) => spentElsewhere + costs[score] <= 27);
  }
  return Array.from({ length: 18 }, (_, index) => index + 3);
};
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
const numberedOptions = (items: string[]) => items.map((item, index) => `${index + 1}. ${item}`).join(". ");
const spokenOptionIndex = (text: string, count: number) => { const digit = text.match(/(?:option|number|choice|numero|opcion)?\s*(\d+)/i)?.[1]; const word = text.split(" ").find((part) => spokenNumbers[part] !== undefined); const value = digit ? Number(digit) : word ? spokenNumbers[word] : NaN; return Number.isInteger(value) && value >= 1 && value <= count ? value - 1 : -1; };
const rollAbilityScores = () => Array.from({ length: 6 }, () => {
  const dice = Array.from({ length: 4 }, () => Math.floor(Math.random() * 6) + 1);
  return dice.reduce((sum, die) => sum + die, 0) - Math.min(...dice);
});
type SpeechResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type SpeechErrorEvent = { error: string };
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: SpeechResultEvent) => void) | null; onerror: ((event: SpeechErrorEvent) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void; abort: () => void };
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

export function VoiceCharacterCreation({ open, onOpenChange, onComplete }: Props) {
  const [srdNoticeAccepted, setSrdNoticeAccepted] = useState(false);
  useEffect(() => {
    if (!open) setSrdNoticeAccepted(false);
  }, [open]);
  const [step, setStep] = useState<Step>("name");
  const [customCategory, setCustomCategory] = useState<CustomCategory | null>(null);
  const [customManagerOpen, setCustomManagerOpen] = useState(false);
  const [draft, setDraft] = useState<VoiceCreationDraft>({
    name: "", className: "", race: "", subrace: "", background: "", alignment: "", level: 1, subclass: "", classSkills: [], equipmentSelections: {}, equipmentIndex: 0, abilityChoices: [], spellSelections: [], spellStage: "cantrips", abilityAssigned: [], abilityMethod: "standardArray",
    abilityScores: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }, abilityRollTotals: [],
  });
  const [notice, setNotice] = useState("Creating character. Name?");
  const [heard, setHeard] = useState("");
  const [typedName, setTypedName] = useState("");
  const [error, setError] = useState("");
  const { language } = useAppLanguage();
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<Recognition | null>(null);
  const stepRef = useRef<Step>("name");
  const draftRef = useRef(draft);
  const options = useMemo(() => choicesFor(step, draft), [step, draft]);

  useEffect(() => {
    if (listening) recognitionRef.current?.abort();
    setListening(false);
    setNotice(language === "es-MX" ? "Creando personaje. ¿Nombre?" : "Creating character. Name?");
  }, [language]);

  useEffect(() => {
    if (!open || !srdNoticeAccepted || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(language === "es-MX" ? "Creando personaje. ¿Nombre?" : "Creating character. Name?");
    utterance.lang = language;
    window.speechSynthesis.speak(utterance);
    return () => window.speechSynthesis.cancel();
  }, [open, language, srdNoticeAccepted]);

  const speak = (message: string) => {
    const localizedMessage = localizeVoiceMessage(message, language);
    setNotice(localizedMessage);
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(localizedMessage);
    utterance.lang = language;
    window.speechSynthesis.speak(utterance);
  };
  const updateDraft = (next: VoiceCreationDraft) => { draftRef.current = next; setDraft(next); };
  const dynamicSteps = (value = draftRef.current): Step[] => ["name", "class", "race", ...(choicesFor("subrace", value).length ? ["subrace" as Step] : []), "background", "alignment", "level", ...(value.level >= subclassLevelFor(value.className) && choicesFor("subclass", value).length ? ["subclass" as Step] : []), ...(skillChoiceCount(value) > 0 ? ["skills" as Step] : []), ...(equipmentChoicesFor(value).length ? ["equipment" as Step] : []), "abilityMethod", "str", "dex", "con", "int", "wis", "cha", ...(racialChoiceInfo(value)?.count ? ["racialChoices" as Step] : []), "hitPointMethod", ...(spellProgressFor(value).mode !== "none" ? ["spellSelection" as Step] : [])];
  const nextStep = (current: Step) => { const list = dynamicSteps(); return list[Math.min(list.length - 1, list.indexOf(current) + 1)]; };
  const previousStep = (current: Step) => { const list = dynamicSteps(); return list[Math.max(0, list.indexOf(current) - 1)]; };
  const prompt = (next: Step) => {
    stepRef.current = next;
    setStep(next);
    if (next === "abilityMethod") speak("Ability score method? Say Manual assignment, Standard array, Point buy, or Roll 4d6 drop the lowest.");
    else if (next === "equipment") { const state = currentEquipmentState(draftRef.current); speak(state ? state.prompt + " Say Options to hear the numbered choices." : "Starting equipment complete."); }
    else if (next === "skills") { const count = skillChoiceCount(draftRef.current); const selected = draftRef.current.classSkills.map((key) => SKILLS.find((skill) => skill.key === key)?.label).filter((label): label is string => !!label); speak("Choose " + count + " class skills. Already selected: " + (selected.join(", ") || "none") + ". You need " + Math.max(0, count - selected.length) + " more. Say Options to hear the numbered list."); }
    else if (next === "level") speak("Class level? Say a number from 1 to 20.");
    else if (next === "hitPointMethod") speak("Hit point method? Say Average or Roll hit dice.");
    else if (next === "spellSelection") { const progress = spellProgressFor(draftRef.current); const stage = draftRef.current.spellStage; const count = stage === "cantrips" ? progress.cantrips : stage === "main" ? progress.mode === "known" ? progress.spellsKnown : progress.mode === "spellbook" ? 6 + Math.max(0, draftRef.current.level - 1) * 2 : progress.preparedLimit : progress.preparedLimit; speak((stage === "cantrips" ? "Choose " + count + " cantrips." : stage === "main" ? "Choose " + count + " spells." : "Choose up to " + count + " spells to prepare from your spellbook.") + " Say Options to hear the available spells. Say Done when finished if the choice is optional."); }
    else if (ABILITIES.some((ability) => ability.key === next)) {
      const currentDraft = draftRef.current;
      const method = currentDraft.abilityMethod;
      const available = remainingAbilityOptions(currentDraft, next);
      const spent = currentDraft.abilityAssigned.filter((key) => key !== next).reduce((sum, key) => sum + (costs[currentDraft.abilityScores[key]] ?? 99), 0);
      const extra = method === "standardArray" ? " Remaining scores: " + available.join(", ") + "."
        : method === "pointBuy" ? " Available scores: " + available.join(", ") + ". Points remaining before this score: " + (27 - spent) + "."
        : method === "rolling" ? " Remaining rolls: " + available.join(", ") + "."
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
    const spellCount = next.spellSelections.reduce((sum, selection) => sum + selection.spellIds.length + selection.cantripIds.length, 0);
    const message = next.name + ". Level " + next.level + " " + next.race + " " + next.className + ". " + (next.subclass ? next.subclass + ". " : "") + "Hit points: " + (next.hitPoints?.total ?? "not set") + ". " + (spellCount ? spellCount + " spell choices entered. " : "") + "Your choices are ready. Review the remaining details, then create your character.";
    const localizedMessage = localizeVoiceMessage(message, language);
    setNotice(localizedMessage);
    if ("speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined") {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(localizedMessage);
      utterance.lang = language;
      utterance.onend = () => { onComplete(next); close(); };
      window.speechSynthesis.speak(utterance);
    } else { onComplete(next); close(); }
  };
  const handleTranscript = (raw: string) => {
    const text = normalize(raw);
    const englishCommand = /^(please|can you|could you|show|open|close|what|how|who|which|where|tell me|list|use|create|new|cancel|stop|repeat|again|back|previous|information|info|options|option|help|choose|say|roll|cast|equip|add|remove|confirm|yes|no)\b/;
    const spanishCommand = /^(por favor|puedes|podrias|muestra|abre|cierra|que|como|quien|cual|donde|dime|lista|usa|crear|nueva|nuevo|cancelar|cancela|repite|repetir|atras|regresar|anterior|informacion|opciones|opcion|ayuda|elige|di|tira|lanza|equipa|agrega|quita|confirmar|si|no)\b/;
    if (language === "es-MX" && englishCommand.test(text) && !spanishCommand.test(text)) { speak("Squire is set to Spanish. Please give the command in Spanish."); return; }
    if (language === "en-US" && spanishCommand.test(text) && !englishCommand.test(text)) { speak("Squire is set to English. Please give the command in English."); return; }
    setHeard(raw);
    setError("");
    if (!srdNoticeAccepted) {
      if (/^(lo entiendo|entiendo|continuar|continue|i understand|understood|got it|okay|ok)$/.test(text)) {
        setSrdNoticeAccepted(true);
        return;
      }
      speak(language === "es-MX" ? "Di Lo entiendo para continuar, o toca el botón." : "Say I understand to continue, or tap the button.");
      return;
    }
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
      else if (current === "skills") { const selected = draftRef.current.classSkills.map((key) => SKILLS.find((skill) => skill.key === key)?.label).filter((label): label is string => !!label); const count = skillChoiceCount(draftRef.current); const remainingOptions = choicesFor(current, draftRef.current).filter((skill) => !selected.includes(skill)); const remaining = Math.max(0, count - selected.length); speak("Available skills: " + numberedOptions(remainingOptions) + ". Already selected: " + (selected.join(", ") || "none") + ". Choose " + remaining + " more."); }
      else if (current === "racialChoices") speak("Available abilities are: " + numberedOptions(choicesFor(current, draftRef.current).filter((label) => !draftRef.current.abilityChoices.some((key) => key === ({ Strength: "str", Dexterity: "dex", Constitution: "con", Intelligence: "int", Wisdom: "wis", Charisma: "cha" } as Record<string, AbilityKey>)[label]))));
      else if (current === "hitPointMethod") speak("Choose Average or Roll hit dice.");
      else if (current === "spellSelection") { const stage = draftRef.current.spellStage; const selected = draftRef.current.spellSelections[0]; const catalog = spellCatalogFor(draftRef.current); const spellOptions = stage === "cantrips" ? catalog.filter((entry) => Number(entry.spell?.level ?? 0) === 0) : stage === "prepared" ? catalog.filter((entry) => selected?.spellIds.includes(entry.id) && Number(entry.spell?.level ?? 0) > 0) : catalog.filter((entry) => Number(entry.spell?.level ?? 0) > 0 && Number(entry.spell?.level ?? 0) <= spellProgressFor(draftRef.current).maxSpellLevel); speak("Available spells: " + numberedOptions(spellOptions.map((entry) => entry.name))); }
      else if (current === "equipment") { const state = currentEquipmentState(draftRef.current); speak(state ? "Available choices are: " + numberedOptions(state.options) : "Starting equipment complete."); }
      else speak("Available options are: " + numberedOptions(choicesFor(current, draftRef.current)) + ". Say the option number or its name.");
      return;
    }
    if (/^(help|ayuda)$/.test(text)) { speak("You can say your choice, Information, Options, Repeat, Go back, or Cancel creation."); return; }

    const customMatch = text.match(/^(?:create|new|crear|nueva?) custom (race|subrace|class|subclass|background)$|^(?:crear|nueva?) (raza|subraza|clase|subclase|trasfondo) personalizada$/);
    if (customMatch) {
      const aliases: Record<string, CustomCategory> = { race: "race", subrace: "subrace", class: "class", subclass: "subclass", background: "background", raza: "race", subraza: "subrace", clase: "class", subclase: "subclass", trasfondo: "background" };
      const category = aliases[customMatch[1] ?? customMatch[2] ?? ""];
      if (category && stepRef.current === category) {
        setCustomCategory(category);
        speak("Opening the custom " + category + " editor.");
      } else {
        speak("You can create a custom entry for the current step by saying Create custom " + stepRef.current + ".");
      }
      return;
    }

    const current = stepRef.current;
    const remainingSkillOptions = choicesFor("skills", draftRef.current).filter((skill) => !draftRef.current.classSkills.some((key) => SKILLS.find((entry) => entry.key === key)?.label === skill));
    const remainingRacialOptions = choicesFor("racialChoices", draftRef.current).filter((label) => !draftRef.current.abilityChoices.includes(({ Strength: "str", Dexterity: "dex", Constitution: "con", Intelligence: "int", Wisdom: "wis", Charisma: "cha" } as Record<string, AbilityKey>)[label]));
    const optionCount = current === "skills" ? remainingSkillOptions.length : current === "racialChoices" ? remainingRacialOptions.length : current === "equipment" ? (currentEquipmentState(draftRef.current)?.options.length ?? 0) : choicesFor(current, draftRef.current).length;
    const optionIndex = spokenOptionIndex(text, optionCount);
    if (current === "name") {
      if (!raw.trim()) { speak("I didn't hear a name. Name?"); return; }
      const next = { ...draftRef.current, name: raw.trim() };
      updateDraft(next); prompt("class"); return;
    }
    if (current === "abilityMethod") {
      const method = (optionIndex >= 0 ? METHODS[optionIndex] : undefined) ?? METHODS.find((item) => normalize(item.label) === text || normalize(item.key) === text || (item.key === "rolling" && text.includes("roll")) || (item.key === "standardArray" && text.includes("standard")) || (item.key === "pointBuy" && text.includes("point")) || (item.key === "manual" && text.includes("manual")));
      if (!method) { speak("Please choose Manual assignment, Standard array, Point buy, or Roll 4d6 drop the lowest."); return; }
      const rolls = method.key === "rolling" ? rollAbilityScores() : [];
      const scores = method.key === "standardArray" ? { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }
        : method.key === "pointBuy" ? { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }
        : method.key === "rolling" ? { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 }
        : { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
      const next = { ...draftRef.current, abilityMethod: method.key, abilityScores: scores, abilityRollTotals: rolls };
      updateDraft(next); prompt("str"); return;
    }
    if (current === "skills") { const count = skillChoiceCount(draftRef.current); const skillOptions = choicesFor("skills", draftRef.current); const selectedLabels = draftRef.current.classSkills.map((key) => SKILLS.find((skill) => skill.key === key)?.label).filter((label): label is string => !!label); const remainingSkillOptions = skillOptions.filter((choice) => !selectedLabels.includes(choice)); const selected = (optionIndex >= 0 ? remainingSkillOptions[optionIndex] : undefined) ?? skillOptions.find((choice) => normalize(choice) === text || normalize(choice).includes(text)); if (/^(done|finished|listo|terminado)$/.test(text)) { if (draftRef.current.classSkills.length !== count) { speak("Choose " + count + " skills. Already selected: " + (selectedLabels.join(", ") || "none") + ". You still need " + (count - draftRef.current.classSkills.length) + "."); return; } prompt(nextStep(current)); return; } if (!selected) { speak("Say one skill from the options, or say Options."); return; } const key = SKILLS.find((skill) => skill.label === selected)?.key; if (!key) return; if (draftRef.current.classSkills.includes(key)) { speak(selected + " is already selected."); return; } const nextSkills = [...draftRef.current.classSkills, key]; if (nextSkills.length > count) { speak("You can choose only " + count + " skills."); return; } const next = { ...draftRef.current, classSkills: nextSkills }; updateDraft(next); if (nextSkills.length === count) { speak("Class skills selected."); prompt(nextStep(current)); } else { const chosenLabels = nextSkills.map((skillKey) => SKILLS.find((skill) => skill.key === skillKey)?.label).filter((label): label is string => !!label); speak(selected + " selected. Already selected: " + chosenLabels.join(", ") + ". Choose " + (count - nextSkills.length) + " more."); } return; }
    if (current === "racialChoices") {
      const bonus = racialChoiceInfo(draftRef.current);
      const count = bonus?.count ?? 0;
      const labels: Record<string, AbilityKey> = { strength: "str", fuerza: "str", dexterity: "dex", destreza: "dex", constitution: "con", constitucion: "con", intelligence: "int", inteligencia: "int", wisdom: "wis", sabiduria: "wis", charisma: "cha", carisma: "cha" };
      const remainingAbilities = choicesFor(current, draftRef.current).filter((label) => !draftRef.current.abilityChoices.includes(({ Strength: "str", Dexterity: "dex", Constitution: "con", Intelligence: "int", Wisdom: "wis", Charisma: "cha" } as Record<string, AbilityKey>)[label])); const selectedLabel = optionIndex >= 0 ? remainingAbilities[optionIndex] : undefined; const key = selectedLabel ? ({ Strength: "str", Dexterity: "dex", Constitution: "con", Intelligence: "int", Wisdom: "wis", Charisma: "cha" } as Record<string, AbilityKey>)[selectedLabel] : labels[text];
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
      const chosen = (optionIndex >= 0 ? state.options[optionIndex] : undefined) ?? state.options.find((option) => normalize(option) === text || normalize(option).includes(text));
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
    if (current === "hitPointMethod") {
      const method = /^(average|use average|promedio|usar promedio)$/.test(text)
        ? "average"
        : /^(roll|rolling|roll hit dice|roll dice|tirar|tirar dados|tirar dados de golpe)$/.test(text) || text.includes("roll")
          ? "rolling"
          : null;
      if (!method) { speak("Please choose Average or Roll hit dice."); return; }
      const classEntry = catalogEntries().find((entry) => entry.category === "class" && entry.name === draftRef.current.className);
      const hitDie = classEntry?.hitDie ?? "d8";
      const dieSides = Math.max(2, Number.parseInt(hitDie.replace(/[^0-9]/g, ""), 10) || 8);
      const raceEntry = catalogEntries().find((entry) => entry.category === "race" && entry.name === draftRef.current.race);
      const subraceEntry = catalogEntries().find((entry) => entry.category === "subrace" && entry.name === draftRef.current.subrace);
      const bonusInfo = racialChoiceInfo(draftRef.current);
      const conScore = draftRef.current.abilityScores.con
        + (raceEntry?.abilityBonuses?.con ?? 0)
        + (subraceEntry?.abilityBonuses?.con ?? 0)
        + (draftRef.current.abilityChoices.includes("con") ? (bonusInfo?.amount ?? 0) : 0);
      const constitutionModifier = Math.floor((conScore - 10) / 2);
      const levels = Array.from({ length: draftRef.current.level }, (_, index) => {
        const dieValue = index === 0
          ? dieSides
          : method === "average"
            ? Math.ceil(dieSides / 2) + 1
            : Math.floor(Math.random() * dieSides) + 1;
        return {
          className: draftRef.current.className,
          level: index + 1,
          hitDie,
          rolls: [dieValue],
          hp: Math.max(1, dieValue + constitutionModifier),
        };
      });
      const hitPoints: HitPointResult = {
        method,
        constitutionModifier,
        levels,
        total: levels.reduce((sum, entry) => sum + entry.hp, 0),
      };
      const next = { ...draftRef.current, hitPoints };
      updateDraft(next);
      speak("Hit points set using " + (method === "average" ? "average" : "rolled hit dice") + ". Total: " + hitPoints.total + " hit points.");
      if (spellProgressFor(next).mode !== "none") prompt("spellSelection");
      else finish(next);
      return;
    }
    if (current === "level") { const level = parseSpokenScore(text); if (!Number.isInteger(level) || level < 1 || level > 20) { speak("Choose a class level from 1 to 20."); return; } const next = { ...draftRef.current, level, subclass: "" }; updateDraft(next); prompt(nextStep("level")); return; }
    if (current === "class" || current === "race" || current === "subrace" || current === "background" || current === "alignment" || current === "subclass") {
      const choices = choicesFor(current, draftRef.current);
      const selected = (optionIndex >= 0 ? choices[optionIndex] : undefined) ?? choices.find((choice) => normalize(choice) === text)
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
      if (method === "standardArray") {
        const available = remainingAbilityOptions(draftRef.current, current);
        if (!available.includes(score)) {
          speak("That score is already assigned or unavailable. Remaining scores are: " + available.join(", "));
          return;
        }
      }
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
        speak("Ability scores saved.");
        prompt(nextStep(current));
      } else {
        prompt(nextStep(current));
      }
      return;
    }
  };

  const submitTypedName = () => {
    const name = typedName.trim();
    if (!name) { setError("Please enter a character name."); return; }
    setError("");
    const next = { ...draftRef.current, name };
    updateDraft(next);
    prompt("class");
  };

  const saveCustomEntry = (entry: CatalogEntry) => {
    const category = customCategory;
    if (!category) return;
    homebrewStore.upsert({ ...entry, category });
    const key = category === "class" ? "className" : category;
    const next = { ...draftRef.current, [key]: entry.name, ...(category === "class" ? { subclass: "" } : {}) };
    updateDraft(next);
    setCustomCategory(null);
    prompt(nextStep(category));
  };

  const startListening = () => {
    const Constructor = (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;
    if (!Constructor) { setError("Speech recognition is unavailable. Try the latest Chrome on Android."); return; }
    // Release any previous recognition session before starting a fresh attempt.
    const previousRecognition = recognitionRef.current;
    recognitionRef.current = null;
    previousRecognition?.abort();
    window.speechSynthesis?.cancel();
    const recognition = new Constructor();
    recognition.lang = language;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => handleTranscript(event.results[0]?.[0]?.transcript ?? "");
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      recognition.abort();
      setListening(false);
      setError(event.error === "not-allowed" ? "Microphone permission was denied." : "I couldn't understand that. You can try again now.");
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setListening(false);
    };
    recognitionRef.current = recognition;
    try { setListening(true); recognition.start(); } catch { setListening(false); setError("I couldn't start the microphone. Please try again."); }
  };

  return (
    <>
    <Dialog open={open && !srdNoticeAccepted} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent onInteractOutside={(event) => event.preventDefault()} onEscapeKeyDown={(event) => event.preventDefault()} className="w-[calc(100vw-2rem)] max-w-2xl rounded-none border-4 border-foreground p-6 sm:p-8">
        <DialogHeader>
          <DialogTitle className="font-display text-4xl sm:text-5xl leading-tight">Antes de crear tu personaje</DialogTitle>
          <DialogDescription className="text-2xl sm:text-3xl font-medium leading-relaxed">
            Las opciones incluidas son las del D&amp;D 5e SRD. ¿No encuentras una raza, clase u otra opción? Puedes crearla como <strong>Custom</strong>. Se guardará para reutilizarla con otros personajes.
          </DialogDescription>
        </DialogHeader>
        <p className="text-xl sm:text-2xl font-medium leading-relaxed">Di <strong>«Lo entiendo»</strong> o toca el botón para continuar.</p>
        <button type="button" onClick={startListening} className="squire-btn min-h-16 justify-center text-xl sm:text-2xl" disabled={listening}>
          <Mic aria-hidden className="size-5" /> {listening ? "Escuchando…" : "Decir «Lo entiendo»"}
        </button>
        <button type="button" className="squire-btn squire-btn-primary min-h-16 justify-center text-xl sm:text-2xl" onClick={() => setSrdNoticeAccepted(true)}>Lo entiendo</button>
      </DialogContent>
    </Dialog>
    <Dialog open={open && srdNoticeAccepted} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent onInteractOutside={(event) => event.preventDefault()} onEscapeKeyDown={(event) => event.preventDefault()} className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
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
          {(["class", "race", "subrace", "subclass", "background"] as const).includes(step as CustomCategory) && (
            <button type="button" className="squire-btn self-start" onClick={() => setCustomCategory(step as CustomCategory)}>
              Create custom {step}
            </button>
          )}
          {step === "name" && (
            <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
              <label htmlFor="voice-character-name" className="font-semibold">Or type the character name</label>
              <input id="voice-character-name" type="text" autoComplete="off" value={typedName} onChange={(event) => setTypedName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") submitTypedName(); }} placeholder="Character name" className="min-h-12 w-full rounded-md border border-input bg-background px-3 text-lg text-foreground" />
              <button type="button" onClick={submitTypedName} className="squire-btn min-h-12 justify-center">Continue with typed name</button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="squire-btn" onClick={() => prompt(previousStep(step))} disabled={step === "name"}>Back</button>
            <button type="button" className="squire-btn" onClick={() => speak(INFORMATION[step])}>Information</button>
            <button type="button" className="squire-btn" onClick={() => step === "name" ? speak("Say the name you want for your character.") : ABILITIES.some((ability) => ability.key === step) ? prompt(step) : speak("Available options are: " + numberedOptions(options) + ". Say the option number or its name.")}>Options</button>
            <button type="button" className="squire-btn" onClick={() => prompt(step)}>Repeat</button>
          </div>
          <button type="button" className="squire-btn self-start" onClick={() => setCustomManagerOpen(true)}>Manage saved custom content</button>
          <button type="button" className="squire-btn self-start" onClick={close}>Cancel creation</button>
        </div>
      </DialogContent>
    </Dialog>
    <CustomContentManager open={customManagerOpen} onOpenChange={setCustomManagerOpen} />
    <Dialog open={!!customCategory} onOpenChange={(nextOpen) => { if (!nextOpen) setCustomCategory(null); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">Create custom {customCategory ?? "content"}</DialogTitle>
          <DialogDescription>This entry will be saved to your shared Squire homebrew catalog and can be reused for other characters.</DialogDescription>
        </DialogHeader>
        {customCategory === "race" && <CustomRaceForm onCancel={() => setCustomCategory(null)} onSave={saveCustomEntry} />}
        {customCategory === "subrace" && <CustomSubraceForm parentRaces={catalogEntries().filter((entry) => entry.category === "race").map((entry) => entry.name)} initialParent={draftRef.current.race} onCancel={() => setCustomCategory(null)} onSave={saveCustomEntry} />}
        {customCategory === "class" && <CustomClassForm onCancel={() => setCustomCategory(null)} onSave={saveCustomEntry} />}
        {customCategory === "subclass" && <CustomSubclassForm parentClasses={catalogEntries().filter((entry) => entry.category === "class").map((entry) => entry.name)} initialParent={draftRef.current.className} onCancel={() => setCustomCategory(null)} onSave={saveCustomEntry} />}
        {customCategory === "background" && <CustomBackgroundForm onCancel={() => setCustomCategory(null)} onSave={saveCustomEntry} />}
      </DialogContent>
    </Dialog>
    </>
  );
}
