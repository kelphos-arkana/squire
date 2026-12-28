import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { SpeechRecognition as NativeSpeechRecognition } from "@capacitor-community/speech-recognition";
import { TextToSpeech as NativeTextToSpeech } from "@capacitor-community/text-to-speech";
import { Ear, Loader2, Mic, Square } from "lucide-react";
import { ABILITIES, uid, type AbilityKey, type Character } from "@/lib/character";
import { SRD } from "@/lib/srd";
import { getSpellcastingProgress } from "@/lib/spell-progression";
import { abilityModifier } from "@/lib/statistics";
import { rollDice } from "@/lib/actions";
import { canSpendMetamagic, chooseLowestSpellSlot, metamagicPointCost, spellRequiresConcentration, classChoiceEligibility, eldritchInvocationDescription, pactBoonDescription } from "@/lib/class-choice-rules";
import { applyLongRest, applyShortRestHealing, applyShortRestResources, classHitDiceAvailable, totalHitDiceAvailable, synchronizeClassResources, changeClassResource } from "@/lib/rest-rules";
import { ammoError, ammoTypeForWeapon, consumeWeaponAmmo, equipmentCompatibilityError, normalizeAmmoType } from "@/lib/weapon-actions";
import { homebrewStore } from "@/lib/catalog";
import { VoiceCustomItemCreation } from "./VoiceCustomItemCreation";
import { localizeVoiceMessage } from "@/lib/voice-localization";
import { useAppLanguage } from "@/lib/app-language";
import { answerCharacterQuestion, answerBackpackCategory, isBackpackSummaryQuestion, parseBackpackCategory, isDamageRollCommand, parseAttackCommand, parseSkillCommand, parseSpellCommand, parseHitPointCommand, parseInventoryCommand, parseEquipmentCommand, parseSectionNavigationCommand, parseCharacterStatusVoiceCommand, parseCharacterTrackingVoiceCommand, parseClassFeatureVoiceCommand, parseClassChoiceVoiceCommand, parseSpellManagementVoiceCommand, voiceSpellNameMatches, parseAbilityRollCommand, parseSimpleDiceCommand, isDeathSaveRollCommand, isInitiativeRollCommand, findUnequippedWeaponForAttack, type AttackCommand, type SpellCommand, type HitPointCommand, type InventoryCommand } from "@/lib/voice-assistant";

type VoiceState = "idle" | "listening" | "processing" | "speaking";

type SpeechResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type SpeechErrorEvent = { error: string };
type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;
type SpeechWindow = Window & {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
};

export function VoiceButton({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const [state, setState] = useState<VoiceState>("idle");
  const [notice, setNotice] = useState("Tap the button and ask about your character.");
  const [heardTranscript, setHeardTranscript] = useState("");
  const [error, setError] = useState("");
  const [customItemOpen, setCustomItemOpen] = useState(false);
  const [customItemVoiceMode, setCustomItemVoiceMode] = useState(true);
  const [attentiveMode, setAttentiveMode] = useState(false);
  const attentiveModeRef = useRef(false);
  const waitingForCommandRef = useRef(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);
  const { language: voiceLanguage } = useAppLanguage();
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const microphoneGrantedRef = useRef(false);
  const nativeSpeechStartRef = useRef(false);
  const nativeSpeechCancelledRef = useRef(false);
  const microphoneRequestRef = useRef<Promise<MediaStream> | null>(null);
  const stateRef = useRef<VoiceState>("idle");
  const pendingRef = useRef<InventoryCommand | null>(null);
  const pendingBackpackCategoryRef = useRef(false);
  const pendingHpRef = useRef<HitPointCommand | null>(null);
  const pendingConcentrationSaveRef = useRef<{ dc: number; spell: string } | null>(null);
  const pendingAttackRef = useRef<AttackCommand | null>(null);
  const pendingSpellRef = useRef<SpellCommand | null>(null);
  const pendingConcentrationRef = useRef<string | null>(null);
  const pendingSpellConcentrationRef = useRef<SpellCommand | null>(null);
  const confirmedConcentrationReplacementRef = useRef<string | null>(null);
  const pendingEmpoweredSpellRef = useRef<{ spellId: string; rerolls: number } | null>(null);
  const pendingWeaponAbilityRef = useRef<{ itemId: string; itemName: string } | null>(null);
  const lastAttackRef = useRef<string | null>(null);
  const lastSpellRef = useRef<string | null>(null);
  const pendingRestRef = useRef<{ type: "short" | "long"; step: "class" | "count" | "confirm"; classId?: string; count?: number } | null>(null);

  const updateState = (next: VoiceState) => {
    stateRef.current = next;
    setState(next);
  };

  const stopSpeaking = () => {
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
      void NativeTextToSpeech.stop().catch(() => undefined);
    }
    window.speechSynthesis?.cancel();
  };

  const speak = (message: string) => {
    const spokenMessage = localizeVoiceMessage(message, voiceLanguage);
    setNotice(spokenMessage);
    updateState("speaking");

    // On Android, use the device's default Text-to-Speech engine. If Google
    // Speech Services is selected in Android settings, its installed voice is used.
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
      void NativeTextToSpeech.speak({
        text: spokenMessage,
        lang: voiceLanguage,
        rate: 1,
        pitch: 1,
        volume: 1,
      }).then(() => {
        updateState("idle");
        if (attentiveModeRef.current) startListening(true);
      }).catch(() => {
        // Keep a browser fallback for devices where the native TTS engine is unavailable.
        if ("speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined") {
          const utterance = new SpeechSynthesisUtterance(spokenMessage);
          utterance.lang = voiceLanguage;
          utterance.onend = () => { updateState("idle"); if (attentiveModeRef.current) startListening(true); };
          utterance.onerror = () => { updateState("idle"); if (attentiveModeRef.current) startListening(true); };
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(utterance);
        } else {
          setError(voiceLanguage === "es-MX" ? "No se pudo reproducir la respuesta de voz. Revisa el motor de texto a voz de Android." : "Speech output failed. Check Android's text-to-speech engine.");
          updateState("idle");
        }
      });
      return;
    }

    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      setNotice(spokenMessage);
      updateState("idle");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(spokenMessage);
    utterance.lang = voiceLanguage;
    utterance.rate = 1;
    utterance.onend = () => { updateState("idle"); if (attentiveModeRef.current) startListening(true); };
    utterance.onerror = () => { updateState("idle"); if (attentiveModeRef.current) startListening(true); };
    window.speechSynthesis.speak(utterance);
  };

  const clearPending = () => {
    pendingRef.current = null;
  };

  const handleTranscript = (transcript: string) => {
    updateState("processing");
    setError("");
    setHeardTranscript(transcript);
    setNotice(voiceLanguage === "es-MX" ? `Dijiste: “${transcript}”` : `You said: “${transcript}”`);

    const normalizedTranscript = transcript.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const englishCommand = /^(please|can you|could you|show|open|close|hide|display|expand|collapse|what|how|who|which|where|tell me|list|use|activate|spend|restore|recover|regain|cast|attack|roll|equip|unequip|add|remove|take|heal|prepare|end|set|mark|create|change|go to|yes|yeah|no|nope|confirm|cancel)\b/;
    const spanishCommand = /^(por favor|puedes|podrias|muestra|abre|abrir|cierra|cerrar|oculta|ocultar|despliega|desplegar|que|como|quien|cual|donde|dime|lista|usa|utiliza|activa|gasta|recupera|restaura|lanza|ataca|tira|equipar|equipa|agrega|anade|quita|elimina|recibe|cura|prepara|termina|establece|marca|crea|cambia|ve a|descanso|toma|tomar|inicia|iniciar|tengo|si|no|confirmar|cancelar)\b/;
    if (voiceLanguage === "es-MX" && englishCommand.test(normalizedTranscript) && !spanishCommand.test(normalizedTranscript)) {
      speak("Squire is set to Spanish. Please give the command in Spanish.");
      return;
    }
    if (voiceLanguage === "en-US" && spanishCommand.test(normalizedTranscript) && !englishCommand.test(normalizedTranscript)) {
      speak("Squire is set to English. Please give the command in English.");
      return;
    }
    const pendingConcentration = pendingConcentrationRef.current;
    if (pendingConcentration) {
      if (/^(yes|yeah|confirm|correct|si|confirmo|correcto)$/.test(normalizedTranscript)) {
        pendingConcentrationRef.current = null;
        const pendingCast = pendingSpellConcentrationRef.current;
        pendingSpellConcentrationRef.current = null;
        if (pendingCast) {
          confirmedConcentrationReplacementRef.current = pendingConcentration;
          pendingSpellRef.current = pendingCast;
          speak("Replacement confirmed. Your current concentration will change only if the spell is successfully cast. Say yes to cast " + pendingCast.spellName + ", or no to cancel.");
        } else {
          onChange({ ...character, sheet: { ...character.sheet, concentrationSpell: pendingConcentration } });
          speak("Concentration replaced. You are now concentrating on " + pendingConcentration + ".");
        }
        return;
      }
      if (/^(no|nope|cancel|cancelar)$/.test(normalizedTranscript)) {
        pendingConcentrationRef.current = null;
        pendingSpellConcentrationRef.current = null;
        confirmedConcentrationReplacementRef.current = null;
        speak("Cancelled. Your previous concentration is unchanged.");
        return;
      }
      speak("Please say yes to replace your current concentration, or no to keep it.");
      return;
    }
    const pendingRest = pendingRestRef.current;
    if (pendingRest) {
      if (/^(no|nope|cancel|cancelar)$/.test(normalizedTranscript)) {
        pendingRestRef.current = null;
        speak("Cancelled. Your character was not changed.");
        return;
      }
      if (pendingRest.step === "class") {
        const chosen = character.classes.find((entry) => normalizedTranscript.includes(entry.name.toLowerCase()));
        if (!chosen) { speak("Please say one of your class names, or say cancel."); return; }
        const available = classHitDiceAvailable(character, chosen);
        if (available < 1) { pendingRestRef.current = null; speak("You have no Hit Dice remaining for that class."); return; }
        pendingRestRef.current = { ...pendingRest, step: "count", classId: chosen.id };
        speak(`You have ${available} ${chosen.name} Hit Dice available. How many do you want to roll?`);
        return;
      }
      if (pendingRest.step === "count") {
        const count = Number(normalizedTranscript.match(/^(\d+)$/)?.[1]);
        const entry = character.classes.find((item) => item.id === pendingRest.classId);
        if (!entry || !Number.isInteger(count) || count < 1 || count > classHitDiceAvailable(character, entry)) {
          speak("Please say a valid number of Hit Dice you have available, or say cancel."); return;
        }
        pendingRestRef.current = { ...pendingRest, step: "confirm", count };
        speak(`Please confirm: roll ${count} ${entry.name} Hit Dice for healing? Say yes to confirm or no to cancel.`);
        return;
      }
      if (/^(yes|yeah|confirm|correct|si|sí|confirmo|correcto)$/.test(normalizedTranscript) && pendingRest.type === "long") {
        pendingRestRef.current = null;
        try {
          onChange(applyLongRest(character));
          const message = "Long rest complete. Your hit points, spell slots, Pact Magic slots, and long-rest class resources have been restored. You also regained up to half of your total Hit Dice.";
          setNotice(message); speak(message);
        } catch { speak("I couldn't complete the long rest because your hit point maximum is invalid. Nothing was changed."); }
        return;
      }
      if (/^(yes|yeah|confirm|correct|si|sí|confirmo|correcto)$/.test(normalizedTranscript)) {
        pendingRestRef.current = null;
        const entry = character.classes.find((item) => item.id === pendingRest.classId);
        if (!entry || !pendingRest.count) { speak("I couldn't complete that rest. Nothing was changed."); return; }
        try {
          const result = applyShortRestHealing(character, entry.id, pendingRest.count);
          onChange(applyShortRestResources(result.character));
          const message = `Short rest complete. You recovered ${result.healing} hit points. You have ${result.remaining} ${entry.name} Hit Dice remaining. Short-rest class resources and Warlock Pact Magic slots have been restored when applicable.`;
          setNotice(message); speak(message);
        } catch { speak("I couldn't complete the short rest because your hit point or Hit Die values are invalid. Nothing was changed."); }
        return;
      }
      speak("Please say yes to confirm or no to cancel.");
      return;
    }

    if (/^(?:i took a )?long rest$|^(?:take a )?long rest$|^(?:tom[eé]|he tomado) un descanso largo$|^(?:toma|tomar|inicia|iniciar) (?:un )?descanso largo$|^descanso largo$/.test(normalizedTranscript)) {
      pendingRestRef.current = { type: "long", step: "confirm" };
      speak("Please confirm: take a long rest? This restores hit points, spell slots, Pact Magic slots, long-rest class resources, and up to half your total Hit Dice. Say yes to confirm or no to cancel.");
      return;
    }
    if (/^(?:i took a )?short rest$|^(?:take a )?short rest$|^(?:tom[eé]|he tomado) un descanso corto$|^(?:toma|tomar|inicia|iniciar) (?:un )?descanso corto$|^descanso corto$/.test(normalizedTranscript)) {
      const available = totalHitDiceAvailable(character);
      if (available < 1) {
        onChange(applyShortRestResources(character));
        speak("You have no Hit Dice available to spend. Short-rest class resources and Warlock Pact Magic slots have been restored when applicable.");
        return;
      }
      if (character.classes.length > 1) {
        pendingRestRef.current = { type: "short", step: "class" };
        speak("Which class Hit Die do you want to use? " + character.classes.map((entry) => entry.name).join(", ") + ".");
      } else {
        const entry = character.classes[0];
        const count = entry ? classHitDiceAvailable(character, entry) : 0;
        if (!entry || count < 1) { speak("You have no Hit Dice available to spend."); return; }
        pendingRestRef.current = { type: "short", step: "count", classId: entry.id };
        speak(`You have ${count} Hit Dice available. How many do you want to roll for healing?`);
      }
      return;
    }

    if (pendingBackpackCategoryRef.current) {
      const selectedCategory = parseBackpackCategory(transcript);
      if (!selectedCategory) {
        speak("Please choose weapons, armor, shields, magic items, consumables, other equipment, or everything.");
        return;
      }
      pendingBackpackCategoryRef.current = false;
      const categoryAnswer = answerBackpackCategory(character, selectedCategory);
      setNotice(categoryAnswer.text);
      speak(categoryAnswer.text);
      return;
    }
    
    if (/^(?:please\s+)?(?:new item|i got a new item|i have a new item|create (?:a )?new item|crear (?:un )?objeto nuevo|nuevo objeto|tengo un objeto nuevo)$/i.test(transcript.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim())) {
      setCustomItemOpen(true);
      speak(voiceLanguage === "es-MX" ? "Vamos a crear un objeto personalizado." : "Let's create a custom item.");
      return;
    }

    // The most recent attack can receive a damage roll only as the very next voice command.
    // Any other command abandons that opportunity and is handled normally below.
    if (lastAttackRef.current || lastSpellRef.current) {
      if (isDamageRollCommand(transcript)) {
        const lastAttackId = lastAttackRef.current;
        const lastSpellId = lastSpellRef.current;
        lastAttackRef.current = null;
        lastSpellRef.current = null;
        const attack = lastAttackId ? character.sheet.attacks.find((entry) => entry.id === lastAttackId) : undefined;
        const spellEntry = lastSpellId ? character.sheet.spellLevels.flatMap((level, index) => level.spells.map((spell) => ({ spell, level: index }))).find(({ spell }) => spell.id === lastSpellId) : undefined;
        const action = attack ?? spellEntry?.spell;
        if (!action || !(action.damage ?? "").trim()) {
          speak("I couldn't find damage dice for your last action. Nothing was rolled.");
          return;
        }
        try {
          let abilityModifier = "";
          if (attack) {
            const ability = character.statistics?.links?.[attack.id]?.ability;
            abilityModifier = ability ? character.sheet.abilities[ability]?.mod ?? "" : "";
          } else if (spellEntry?.spell.damageAbilityModifier) {
            const spell = spellEntry.spell;
            const link = character.statistics?.links?.[spell.id];
            const fallback = character.sheet.spellLists.find((list) => list.className.toLowerCase() === (spell.spellcastingClass ?? "").toLowerCase())?.abilityKey
              ?? ({ strength: "str", dexterity: "dex", constitution: "con", intelligence: "int", wisdom: "wis", charisma: "cha" } as Record<string, "str" | "dex" | "con" | "int" | "wis" | "cha">)[spell.castingAttribute?.toLowerCase() ?? ""]
              ?? (["str", "dex", "con", "int", "wis", "cha"].includes(spell.castingAttribute?.toLowerCase() ?? "") ? spell.castingAttribute?.toLowerCase() as "str" | "dex" | "con" | "int" | "wis" | "cha" : undefined);
            const ability = link?.ability ?? fallback;
            abilityModifier = ability ? character.sheet.abilities[ability]?.mod ?? "" : "";
          }
          let result = rollDice(action.damage ?? "", [action.damageModifier ?? "", abilityModifier]);
          const empowered = lastSpellId ? pendingEmpoweredSpellRef.current : null;
          if (empowered && empowered.spellId === lastSpellId) {
            const candidates = result.dice.flatMap((die, dieIndex) => die.values.map((value, valueIndex) => ({ dieIndex, valueIndex, value })))
              .sort((a, b) => a.value - b.value)
              .slice(0, empowered.rerolls);
            const dice = result.dice.map((die, dieIndex) => ({
              ...die,
              values: die.values.map((value, valueIndex) => {
                const selected = candidates.some((candidate) => candidate.dieIndex === dieIndex && candidate.valueIndex === valueIndex);
                if (!selected) return value;
                const sides = Number(/d(\d+)/i.exec(die.notation)?.[1] ?? 0);
                return sides > 0 ? (rollDice("d" + sides).dice[0]?.values[0] ?? value) : value;
              }),
            }));
            const total = dice.reduce((sum, die) => sum + die.values.reduce((subtotal, value) => subtotal + value, 0), 0) + result.modifier;
            result = { ...result, dice, total };
            pendingEmpoweredSpellRef.current = null;
          }
          const message = `Damage roll with ${action.name}: ${result.total}${action.damageType ? ` ${action.damageType}` : ""}.`;
          setNotice(message);
          speak(message);
        } catch {
          pendingEmpoweredSpellRef.current = null;
          speak("I couldn't roll this damage because its dice or modifiers are invalid. Nothing was changed.");
        }
        return;
      }
      lastAttackRef.current = null;
      lastSpellRef.current = null;
      pendingEmpoweredSpellRef.current = null;
    }

    const pendingWeaponAbility = pendingWeaponAbilityRef.current;
    if (pendingWeaponAbility) {
      const answer = transcript.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      const abilityAliases: Record<string, AbilityKey> = { strength: "str", str: "str", fuerza: "str", dexterity: "dex", dex: "dex", destreza: "dex" };
      const ability = abilityAliases[answer];
      if (ability) {
        const items = character.sheet.items.map(item => item.id === pendingWeaponAbility.itemId ? { ...item, weaponAbility: ability } : item);
        onChange({ ...character, sheet: { ...character.sheet, items } });
        pendingWeaponAbilityRef.current = null;
        speak(pendingWeaponAbility.itemName + " will use " + (ability === "str" ? "Strength" : "Dexterity") + " for attack and damage.");
        return;
      }
      if (/^(no|nope|cancel|cancelar|default)$/.test(answer)) {
        pendingWeaponAbilityRef.current = null;
        speak("Keeping the default ability for " + pendingWeaponAbility.itemName + ".");
        return;
      }
      speak("Please say Strength or Dexterity, or say cancel to keep the default.");
      return;
    }
    const pendingSpell = pendingSpellRef.current;
    if (pendingSpell) {
      const answer = transcript.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      if (/^(yes|yeah|confirm|correct|si|confirmo|correcto)$/.test(answer)) {
        const entry = character.sheet.spellLevels.flatMap((level, index) => level.spells.map((spell) => ({ spell, level: index }))).find(({ spell }) => spell.id === pendingSpell.spellId);
        pendingSpellRef.current = null;
        if (!entry) {
          speak("I can no longer find that spell in your combat list. Nothing was rolled.");
          return;
        }
        const spell = entry.spell;
        const requiresConcentration = spellRequiresConcentration(spell.description ?? "");
        const currentConcentration = character.sheet.concentrationSpell ?? "";
        const replacementConfirmed = confirmedConcentrationReplacementRef.current?.toLowerCase() === spell.name.toLowerCase();
        if (requiresConcentration && currentConcentration && currentConcentration.toLowerCase() !== spell.name.toLowerCase() && !replacementConfirmed) {
          pendingSpellConcentrationRef.current = pendingSpell;
          pendingConcentrationRef.current = spell.name;
          speak("You are already concentrating on " + currentConcentration + ". Replace it with " + spell.name + "? Say yes to confirm replacement, or no to cancel casting. No spell slot has been spent.");
          return;
        }
        if (replacementConfirmed) confirmedConcentrationReplacementRef.current = null;
        const mode = spell.rollMode ?? "neither";
        const metamagicName = pendingSpell.metamagicName;
        const metamagicCost = metamagicName ? metamagicPointCost(metamagicName, entry.level) : null;
        if (metamagicName) {
          const known = (character.sheet.classChoices ?? []).some((choice) => choice.category === "metamagic" && choice.name.toLowerCase() === metamagicName.toLowerCase());
          if (!known || metamagicCost === null || !canSpendMetamagic(character, metamagicName, entry.level)) {
            speak("You do not have that Metamagic option recorded or enough Sorcery Points. No spell slot or Sorcery Points were spent.");
            return;
          }
          if (metamagicName === "Empowered Spell" && !(spell.damage ?? "").trim()) {
            speak("Empowered Spell requires a spell with damage dice. No resources were spent.");
            return;
          }
          if ((metamagicName === "Heightened Spell" || metamagicName === "Careful Spell") && mode !== "save" && mode !== "both") {
            speak(metamagicName + " requires a spell that calls for a saving throw. No resources were spent.");
            return;
          }
        }
        const baseLevel = pendingSpell.spellLevel;
        let slotToSpend: { type: "regular" | "pact"; level: number } | null = null;
        if (baseLevel > 0) {
          const pact = character.sheet.pactSlots;
          const pactLevel = Number.parseInt(pact?.level ?? "0", 10) || 0;
          const pactCurrent = Number.parseInt(pact?.current ?? "0", 10) || 0;
          if (pendingSpell.requestedSlotLevel !== null) {
            const chosen = pendingSpell.requestedSlotLevel;
            if (chosen < baseLevel) {
              speak(spell.name + " requires a level " + baseLevel + " slot or higher. No slot was spent.");
              return;
            }
            if (pendingSpell.requestedPactSlot) {
              if (pactLevel !== chosen || pactCurrent < 1) {
                speak("You don't have an available level " + chosen + " Pact Magic slot. No slot was spent.");
                return;
              }
              slotToSpend = { type: "pact", level: chosen };
            } else {
              const regular = character.sheet.spellLevels[chosen];
              if (regular && (Number.parseInt(regular.current, 10) || 0) > 0) {
                slotToSpend = { type: "regular", level: chosen };
              } else if (pactLevel === chosen && pactCurrent > 0) {
                slotToSpend = { type: "pact", level: chosen };
              } else {
                speak("You don't have an available level " + chosen + " spell slot. No slot was spent.");
                return;
              }
            }
          } else {
            slotToSpend = chooseLowestSpellSlot(
              baseLevel,
              character.sheet.spellLevels.map((level, index) => ({
                level: index,
                current: Number.parseInt(level.current, 10) || 0,
              })),
              { level: pactLevel, current: pactCurrent },
            );
            if (!slotToSpend) {
              speak("You don't have an available spell slot for " + spell.name + ". No spell was cast.");
              return;
            }
          }
        }
        const spendSlot = () => {
          let nextSheet = { ...character.sheet };
          if (slotToSpend?.type === "regular") {
            nextSheet = {
              ...nextSheet,
              spellLevels: nextSheet.spellLevels.map((level, index) =>
                index === slotToSpend!.level
                  ? { ...level, current: String(Math.max(0, (Number.parseInt(level.current, 10) || 0) - 1)) }
                  : level,
              ),
            };
          } else if (slotToSpend?.type === "pact") {
            const pact = nextSheet.pactSlots ?? { level: String(slotToSpend.level), max: "0", current: "0" };
            nextSheet = {
              ...nextSheet,
              pactSlots: { ...pact, current: String(Math.max(0, (Number.parseInt(pact.current, 10) || 0) - 1)) },
            };
          }
          if (metamagicName && metamagicCost) {
            const resource = (nextSheet.classResources ?? []).find((entry) => entry.name.toLowerCase() === "sorcery points");
            if (resource) nextSheet = {
              ...nextSheet,
              classResources: nextSheet.classResources?.map((entry) => entry.id === resource.id ? { ...entry, current: Math.max(0, entry.current - metamagicCost) } : entry),
            };
          }
          if (requiresConcentration) nextSheet = { ...nextSheet, concentrationSpell: spell.name };
          if (metamagicName === "Empowered Spell") {
            const charisma = Number.parseInt(character.sheet.abilities.cha.mod, 10) || 0;
            pendingEmpoweredSpellRef.current = { spellId: spell.id, rerolls: Math.max(1, charisma) };
          }
          onChange({ ...character, sheet: nextSheet });
        };
        const slotNote = slotToSpend
          ? " Using " + (slotToSpend.type === "pact" ? "Pact Magic" : "a") + " level " + slotToSpend.level + " slot."
          : " No spell slot was used.";
        const metamagicNote = metamagicName
          ? metamagicName === "Empowered Spell" ? " Empowered Spell will automatically reroll up to " + Math.max(1, Number.parseInt(character.sheet.abilities.cha.mod, 10) || 0) + " of the lowest damage dice when you roll damage."
          : metamagicName === "Heightened Spell" ? " The target has disadvantage on its first saving throw against this spell."
          : metamagicName === "Careful Spell" ? " Choose up to your Charisma modifier in creatures; those chosen creatures succeed on their saves against this spell."
          : metamagicName === "Twinned Spell" ? " You may choose a second eligible target for this spell."
          : metamagicName === "Quickened Spell" ? " This spell uses a bonus action to cast."
          : metamagicName === "Distant Spell" ? " The spell's range is doubled, or touch range becomes 30 feet."
          : metamagicName === "Extended Spell" ? " The spell's duration is doubled, up to the 24-hour limit."
          : metamagicName === "Subtle Spell" ? " The spell is cast without verbal or somatic components."
          : " Metamagic applied."
          : "";
        const eldritchBlastInvocations = (character.sheet.classChoices ?? [])
          .filter((choice) => choice.category === "invocation")
          .map((choice) => choice.name.trim().toLowerCase());
        const invocationNote = spell.name.trim().toLowerCase() === "eldritch blast"
          ? (eldritchBlastInvocations.includes("agonizing blast") ? " Agonizing Blast adds your Charisma modifier to this spell's damage." : "")
            + (eldritchBlastInvocations.includes("repelling blast") ? " Repelling Blast pushes a creature you hit up to 10 feet away." : "")
            + (eldritchBlastInvocations.includes("eldritch spear") ? " Eldritch Spear increases this spell's range to 300 feet." : "")
          : "";
        try {
          if (mode === "attack" || mode === "both") {
            const result = rollDice(spell.attackDie?.trim() || "d20", [spell.bonus ?? "", spell.attackModifier ?? ""]);
            spendSlot();
            const natural = result.dice[0]?.values[0];
            const naturalText = natural === 20 ? " Natural 20." : natural === 1 ? " Natural 1." : "";
            lastSpellRef.current = spell.id;
            const saveNote = mode === "both" ? " The target must also make a " + (spell.saveAbility || "saving") + " saving throw against DC " + (spell.saveDC || "not set") + "." : "";
            const message = "Spell attack with " + spell.name + ": " + result.total + "." + naturalText + slotNote + metamagicNote + invocationNote + saveNote + " If you hit, say Roll for damage.";
            setNotice(message);
            speak(message);
            return;
          }
          if (mode === "save") {
            spendSlot();
            lastSpellRef.current = spell.id;
            const message = spell.name + ": the target must make a " + (spell.saveAbility || "saving") + " saving throw against DC " + (spell.saveDC || "not set") + "." + slotNote + metamagicNote + invocationNote + " If you want to roll its damage, say Roll for damage.";
            setNotice(message);
            speak(message);
            return;
          }
          spendSlot();
          lastSpellRef.current = spell.id;
          const message = "Casting " + spell.name + ". " + (spell.description || "No additional effect is recorded.") + slotNote + metamagicNote + invocationNote + " If you want to roll its damage, say Roll for damage.";
          setNotice(message);
          speak(message);
        } catch {
          speak("I couldn't resolve this spell because its roll settings or modifiers are invalid. No slot was spent.");
        }
        return;
      }
      if (/^(no|nope|cancel|cancelar)$/.test(answer)) {
        pendingSpellRef.current = null;
        confirmedConcentrationReplacementRef.current = null;
        speak("Cancelled. The spell was not cast and your previous concentration remains.");
        return;
      }
      speak("Please say yes to confirm or no to cancel.");
      return;
    }

    const pendingAttack = pendingAttackRef.current;
    if (pendingAttack) {
      const answer = transcript.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      if (/^(yes|yeah|confirm|correct|si|confirmo|correcto)$/.test(answer)) {
        const attack = character.sheet.attacks.find((entry) => entry.id === pendingAttack.attackId);
        pendingAttackRef.current = null;
        if (!attack) {
          speak("I can no longer find that attack in your combat list. Nothing was rolled.");
          return;
        }
        const mode = attack.rollMode ?? (attack.saveRequired ? "save" : "attack");
        if (mode !== "attack" && mode !== "both") {
          speak("This action does not use an attack roll. Nothing was rolled.");
          return;
        }
        const requiredAmmoError = ammoError(character, attack.id);
        if (requiredAmmoError) { speak(requiredAmmoError); return; }
        try {
          const result = rollDice(attack.attackDie?.trim() || "d20", [attack.bonus, attack.attackModifier ?? ""]);
          const updatedCharacter = consumeWeaponAmmo(character, attack.id);
          if (updatedCharacter !== character) onChange(updatedCharacter);
          const natural = result.dice[0]?.values[0];
          const naturalText = natural === 20 ? " Natural 20." : natural === 1 ? " Natural 1." : "";
          lastAttackRef.current = attack.id;
          const message = `Attack roll with ${attack.name}: ${result.total}.${naturalText} If you hit, say Roll for damage.`;
          setNotice(message);
          speak(message);
        } catch {
          speak("I couldn't roll this attack because its die or bonus is invalid. Nothing was changed.");
        }
        return;
      }
      if (/^(no|nope|cancel|cancelar)$/.test(answer)) {
        pendingAttackRef.current = null;
        speak("Cancelled. No attack was rolled.");
        return;
      }
      speak("Please say yes to roll the attack or no to cancel.");
      return;
    }

    const pendingConcentrationSave = pendingConcentrationSaveRef.current;
    if (pendingConcentrationSave) {
      const saveCommand = parseAbilityRollCommand(character, transcript);
      if (saveCommand?.kind === "save" && saveCommand.abilityKey === "con") {
        pendingConcentrationSaveRef.current = null;
        try {
          const result = rollDice("1d20", [saveCommand.bonus]);
          const kept = result.total >= pendingConcentrationSave.dc;
          const nextSheet = kept ? character.sheet : { ...character.sheet, concentrationSpell: "" };
          if (!kept) onChange({ ...character, sheet: nextSheet });
          const message = kept
            ? `Concentration maintained. You rolled ${result.total} against DC ${pendingConcentrationSave.dc}.`
            : `Concentration on ${pendingConcentrationSave.spell} ended. You rolled ${result.total}, below DC ${pendingConcentrationSave.dc}.`;
          speak(message);
        } catch {
          speak("I couldn't roll that Constitution saving throw. Please try again.");
        }
        return;
      }
      speak("You must make a Constitution saving throw to maintain concentration. Say: Tira salvación de Constitución.");
      return;
    }

    const pendingHp = pendingHpRef.current;
    if (pendingHp) {
      const answer = transcript.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      if (/^(yes|yeah|confirm|correct|si|confirmo|correcto)$/.test(answer)) {
        const current = Number(character.sheet.hpCurrent);
        const maximum = Number(character.sheet.hpMax);
        const temporary = Number(character.sheet.hpTemp || "0");
        if (!String(character.sheet.hpCurrent).trim() || !String(character.sheet.hpMax).trim() || !Number.isSafeInteger(current) || current < 0 || !Number.isSafeInteger(maximum) || maximum < 1 || current > maximum || !Number.isSafeInteger(temporary) || temporary < 0) {
          pendingHpRef.current = null;
          speak("Your hit point values are incomplete or invalid. Nothing was changed.");
          return;
        }
        let nextCurrent = current;
        let nextTemporary = temporary;
        if (pendingHp.operation === "damage") {
          const absorbed = Math.min(nextTemporary, pendingHp.amount);
          nextTemporary -= absorbed;
          nextCurrent = Math.max(0, nextCurrent - (pendingHp.amount - absorbed));
        } else if (pendingHp.operation === "heal") {
          nextCurrent = Math.min(maximum, nextCurrent + pendingHp.amount);
        } else {
          nextTemporary = Math.max(nextTemporary, pendingHp.amount);
        }
        onChange({ ...character, sheet: { ...character.sheet, hpCurrent: String(nextCurrent), hpTemp: String(nextTemporary) } });
        const updated = pendingHp.operation === "damage"
          ? `Applied ${pendingHp.amount} damage. You now have ${nextCurrent} hit points and ${nextTemporary} temporary hit points.`
          : pendingHp.operation === "heal"
            ? `Restored ${nextCurrent - current} hit points. You now have ${nextCurrent} of ${maximum} hit points.`
            : `Temporary hit points set to ${nextTemporary}. Temporary hit points do not stack; the higher value is kept.`;
        pendingHpRef.current = null;
        if (pendingHp.operation === "damage" && character.sheet.concentrationSpell?.trim()) {
          const dc = Math.max(10, Math.floor(pendingHp.amount / 2));
          pendingConcentrationSaveRef.current = { dc, spell: character.sheet.concentrationSpell };
          const prompt = `${updated} Make a Constitution saving throw DC ${dc} to maintain concentration on ${character.sheet.concentrationSpell}.`;
          setNotice(prompt);
          speak(prompt);
        } else {
          setNotice(updated);
          speak(updated);
        }
        return;
      }
      if (/^(no|nope|cancel|cancelar)$/.test(answer)) {
        pendingHpRef.current = null;
        speak("Cancelled. Your hit points were not changed.");
        return;
      }
      speak("Please say yes to confirm or no to cancel.");
      return;
    }

    const pending = pendingRef.current;
    if (pending) {
      const answer = transcript.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      if (/^(yes|yeah|confirm|correct|si|sí|confirmo|correcto)$/.test(answer)) {
        if (pending.currencyDenomination) {
          const denomination = pending.currencyDenomination;
          const current = Number(character.sheet.currency[denomination] ?? "0");
          if (!Number.isSafeInteger(current) || current < 0 || (pending.operation === "remove" && current < pending.quantity)) {
            clearPending();
            speak("You don't have enough of that currency. Nothing was changed.");
            return;
          }
          const nextAmount = pending.operation === "add" ? current + pending.quantity : current - pending.quantity;
          onChange({ ...character, sheet: { ...character.sheet, currency: { ...character.sheet.currency, [denomination]: String(nextAmount) } } });
          clearPending();
          const message = pending.operation === "add"
            ? "Added " + pending.quantity + " " + pending.itemName + ". You now have " + nextAmount + "."
            : "Removed " + pending.quantity + " " + pending.itemName + ". You now have " + nextAmount + ".";
          setNotice(message);
          speak(message);
          return;
        }
        const items = [...character.sheet.items];
        const index = pending.itemId ? items.findIndex((item) => item.id === pending.itemId) : -1;
        if (pending.operation === "add") {
          if (index >= 0) {
            const current = Number(items[index].quantity);
            if (!Number.isSafeInteger(current) || current < 0) {
              clearPending();
              speak("The current quantity is invalid. Nothing was changed.");
              return;
            }
            items[index] = { ...items[index], quantity: String(current + pending.quantity), ...(pending.weaponEntryId ? { origin: { source: "official" as const, entryId: pending.weaponEntryId }, equipped: false } : {}) };
          } else {
            items.push({ id: uid(), name: pending.itemName, quantity: String(pending.quantity), notes: "", ...(pending.weaponEntryId ? { origin: { source: "official" as const, entryId: pending.weaponEntryId }, equipped: false } : {}) });
          }
        } else {
          const current = Number(items[index]?.quantity);
          if (index < 0 || !Number.isSafeInteger(current) || current < pending.quantity) {
            clearPending();
            speak("There are not enough items in your backpack. Nothing was changed.");
            return;
          }
          items[index] = { ...items[index], quantity: String(current - pending.quantity) };
        }
        onChange({ ...character, sheet: { ...character.sheet, items } });
        const updated = pending.operation === "add"
          ? `Added ${pending.quantity} ${pending.itemName}. Your new quantity is ${(index >= 0 ? Number(items[index].quantity) : pending.quantity)}.`
          : `Removed ${pending.quantity} ${pending.itemName}. Your new quantity is ${items[index].quantity}.`;
        clearPending();
        if (pending.operation === "add" && pending.weaponEntryId) {
          const weaponItem = index >= 0 ? items[index] : items[items.length - 1];
          const weaponEntry = SRD.find(entry => entry.id === pending.weaponEntryId);
          const properties = weaponEntry?.category === "weapon"
            ? weaponEntry.details?.find(([label]) => label.toLowerCase() === "properties")?.[1] ?? ""
            : "";
          if (weaponItem && weaponEntry?.category === "weapon" && /finesse/i.test(properties)) {
            pendingWeaponAbilityRef.current = { itemId: weaponItem.id, itemName: weaponItem.name };
            const prompt = updated + " It deals " + (weaponEntry?.damage ?? "unknown damage") + " " + (weaponEntry?.damageType ?? "") + ". This weapon has finesse: should it use Strength or Dexterity for attack and damage?";
            setNotice(prompt);
            speak(prompt);
            return;
          }
          const detail = weaponEntry?.category === "weapon" ? " It deals " + weaponEntry.damage + " " + (weaponEntry.damageType ?? "") + "." : "";
          setNotice(updated + detail);
          speak(updated + detail);
          return;
        }
        setNotice(updated);
        speak(updated);
        return;
      }
      if (/^(no|nope|cancel|cancelar)$/.test(answer)) {
        clearPending();
        speak("Cancelled. Your backpack was not changed.");
        return;
      }
      speak("Please say yes to confirm or no to cancel.");
      return;
    }


    const trackingCommand = parseCharacterTrackingVoiceCommand(transcript);
    if (trackingCommand) {
      const sheet = character.sheet;
      if (trackingCommand.kind === "inspiration") {
        if (trackingCommand.operation === "query") {
          const message = sheet.inspiration ? "You have Inspiration available." : "You do not have Inspiration available.";
          setNotice(message); speak(message); return;
        }
        if (trackingCommand.operation === "use" && !sheet.inspiration) {
          const message = "You do not have Inspiration to spend.";
          setNotice(message); speak(message); return;
        }
        const available = trackingCommand.operation === "restore";
        onChange({ ...character, sheet: { ...sheet, inspiration: available } });
        const message = available ? "Inspiration restored." : "Inspiration spent.";
        setNotice(message); speak(message); return;
      }
      const field = trackingCommand.result === "success" ? "deathSuccesses" : "deathFailures";
      if (trackingCommand.operation === "reset") {
        onChange({ ...character, sheet: { ...sheet, deathSuccesses: 0, deathFailures: 0 } });
        const message = "Death saving throw counters reset.";
        setNotice(message); speak(message); return;
      }
      const current = sheet[field] ?? 0;
      const nextValue = Math.max(0, Math.min(3, current + (trackingCommand.operation === "add" ? 1 : -1)));
      onChange({ ...character, sheet: { ...sheet, [field]: nextValue } });
      const label = trackingCommand.result === "success" ? "successes" : "failures";
      const message = "Death saving throw " + label + ": " + nextValue + " of 3.";
      setNotice(message); speak(message); return;
    }


    const spellManagementCommand = parseSpellManagementVoiceCommand(transcript);
    if (spellManagementCommand) {
      const allSpells = character.sheet.spellLevels.flatMap((level, index) => level.spells.map((spell) => ({ spell, level: index })));
      const normalizeName = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      const classAliases: Record<string, string> = {
        mago: "wizard", clerigo: "cleric", druida: "druid", bardo: "bard", hechicero: "sorcerer",
        brujo: "warlock", paladin: "paladin", explorador: "ranger",
      };
      const requestedClass = spellManagementCommand.className
        ? normalizeName(classAliases[normalizeName(spellManagementCommand.className)] ?? spellManagementCommand.className) : "";
      const classMatches = (name: string) => !requestedClass
        || normalizeName(classAliases[normalizeName(name)] ?? name) === requestedClass;
      const matches = allSpells.filter(({ spell }) => voiceSpellNameMatches(spell.name, spellManagementCommand.name)
        && (!requestedClass || classMatches(spell.spellcastingClass ?? "")));
      const catalogMatches = spellManagementCommand.action === "add"
        ? SRD.filter((entry) => entry.category === "spell" && entry.spell && voiceSpellNameMatches(entry.name, spellManagementCommand.name))
        : [];

      // If the requested name is not a catalog spell / recorded spell, let inventory
      // commands such as "add two potions" or "remove two torches" continue normally.
      if (spellManagementCommand.action === "add" && catalogMatches.length > 0) {
        const eligible = catalogMatches.flatMap((entry) => character.classes
          .filter((cls) => classMatches(cls.name) && entry.spell?.classes?.some((name) => normalizeName(name) === normalizeName(cls.name)))
          .map((cls) => ({ entry, cls })));
        if (eligible.length !== 1) {
          const message = eligible.length > 1
            ? "That spell is available to more than one of your spellcasting classes. Please specify the class."
            : "That spell is not on the spell list of any of your classes.";
          setNotice(message); speak(message); return;
        }
        const { entry, cls } = eligible[0];
        const levelIndex = Math.max(0, Math.min(9, Number.parseInt(entry.spell!.level, 10) || 0));
        const classLevel = Number.parseInt(cls.level, 10) || 0;
        const baseProgress = getSpellcastingProgress(cls.name, classLevel, 0);
        const abilityScore = Number.parseInt(character.sheet.abilities[baseProgress.ability].score, 10) || 10;
        const progress = getSpellcastingProgress(cls.name, classLevel, abilityModifier(abilityScore));
        if (progress.mode === "none" || levelIndex > progress.maxSpellLevel) {
          const message = entry.name + " is above your current spell level limit or your class cannot cast spells.";
          setNotice(message); speak(message); return;
        }
        if (allSpells.some(({ spell }) => normalizeName(spell.name) === normalizeName(entry.name))) {
          const message = entry.name + " is already recorded on your character.";
          setNotice(message); speak(message); return;
        }
        const classCatalog = SRD.find((item) => item.category === "class" && item.name === cls.name);
        const abilityKey = classCatalog?.spellcasting ?? progress.ability;
        const ability = ABILITIES.find((item) => item.key === abilityKey);
        const existingList = character.sheet.spellLists.find((list) => normalizeName(list.className) === normalizeName(cls.name));
        const listId = existingList?.id ?? uid();
        const spellId = uid();
        const details = (entry.details ?? []).map(([label, value]) => label + ": " + value).join("\\n");
        const preparedMode = progress.mode === "prepared" && levelIndex > 0;
        const bookMode = progress.mode === "spellbook" && levelIndex > 0;
        const preparedCount = allSpells.filter(({ spell }) => normalizeName(spell.spellcastingClass ?? "") === normalizeName(cls.name)
          && (spell.spellKind === "prepared" || spell.spellKind === "spellbook") && spell.prepared).length;
        if (preparedMode && preparedCount >= progress.preparedLimit) {
          const message = "Your prepared spell limit is already full. Unprepare another spell first.";
          setNotice(message); speak(message); return;
        }
        const nextSpell = {
          id: spellId, name: entry.name, description: [entry.description, details].filter(Boolean).join("\\n"),
          level: String(levelIndex), castingAttribute: ability?.label ?? "", attackDie: "d20", bonus: "",
          saveAbility: entry.spell!.saveAbility, saveDC: "", damage: entry.spell!.damage,
          damageType: entry.spell!.damageType, rollMode: entry.spell!.rollMode,
          damageAbilityModifier: entry.spell!.damageAbilityModifier, spellcastingClass: cls.name,
          spellKind: preparedMode ? "prepared" as const : bookMode ? "spellbook" as const : "known" as const,
          prepared: preparedMode, origin: { source: "official" as const, entryId: entry.id },
        };
        const levels = character.sheet.spellLevels.map((level, index) => index === levelIndex ? { ...level, spells: [...level.spells, nextSpell] } : level);
        const spellList = existingList ? character.sheet.spellLists : [...character.sheet.spellLists, {
          id: listId, className: cls.name, ability: ability?.label ?? "", abilityKey, saveDC: "", attackBonus: "", origin: cls.origin,
        }];
        const statistics = character.statistics ? { ...character.statistics, links: { ...character.statistics.links,
          ...(abilityKey ? { [spellId]: { ability: abilityKey, proficient: true, spellListId: listId } } : {}) } } : character.statistics;
        onChange({ ...character, sheet: { ...character.sheet, spellLevels: levels, spellLists: spellList }, ...(statistics ? { statistics } : {}) });
        const message = entry.name + (preparedMode ? " added and prepared." : bookMode ? " added to your spellbook; prepare it before casting." : " added to your known spells.");
        setNotice(message); speak(message); return;
      }

      const allowOtherCommand = matches.length === 0
        && (spellManagementCommand.action === "remove" || (spellManagementCommand.action === "add" && catalogMatches.length === 0));
      if (matches.length !== 1 && !allowOtherCommand) {
        const message = matches.length > 1 ? "That spell name is ambiguous. Please say its full name." : "I couldn't find that spell on your character.";
        setNotice(message); speak(message); return;
      }
      if (matches.length === 1) {
        const target = matches[0];
        if (spellManagementCommand.action === "remove") {
          const levels = character.sheet.spellLevels.map((level) => ({ ...level, spells: level.spells.filter((spell) => spell.id !== target.spell.id) }));
          const links = character.statistics?.links ? Object.fromEntries(Object.entries(character.statistics.links).filter(([id]) => id !== target.spell.id)) : undefined;
          onChange({ ...character, sheet: { ...character.sheet, spellLevels: levels }, ...(character.statistics && links ? { statistics: { ...character.statistics, links } } : {}) });
          const message = target.spell.name + " removed from your character.";
          setNotice(message); speak(message); return;
        }
        if (spellManagementCommand.action === "prepare" || spellManagementCommand.action === "unprepare") {
          if (target.level === 0) { const message = target.spell.name + " is a cantrip and does not need to be prepared."; setNotice(message); speak(message); return; }
          if (target.spell.spellKind !== "prepared" && target.spell.spellKind !== "spellbook") { const message = target.spell.name + " is a known spell and does not use preparation."; setNotice(message); speak(message); return; }
          const shouldPrepare = spellManagementCommand.action === "prepare";
          const ownerClass = target.spell.spellcastingClass ?? "";
          const owner = character.classes.find((cls) => normalizeName(cls.name) === normalizeName(ownerClass));
          const ownerLevel = owner ? Number.parseInt(owner.level, 10) || 0 : 0;
          const ownerBaseProgress = owner ? getSpellcastingProgress(owner.name, ownerLevel, 0) : null;
          const ownerAbilityScore = ownerBaseProgress ? Number.parseInt(character.sheet.abilities[ownerBaseProgress.ability].score, 10) || 10 : 10;
          const progress = owner && ownerBaseProgress ? getSpellcastingProgress(owner.name, ownerLevel, abilityModifier(ownerAbilityScore)) : null;
          const preparedCount = allSpells.filter(({ spell }) => normalizeName(spell.spellcastingClass ?? "") === normalizeName(ownerClass)
            && (spell.spellKind === "prepared" || spell.spellKind === "spellbook") && spell.prepared).length;
          if (shouldPrepare && !target.spell.prepared && progress && preparedCount >= progress.preparedLimit) {
            const message = "Your prepared spell limit is full. Unprepare another spell first."; setNotice(message); speak(message); return;
          }
          const levels = character.sheet.spellLevels.map((level) => ({ ...level, spells: level.spells.map((spell) => spell.id === target.spell.id ? { ...spell, prepared: shouldPrepare } : spell) }));
          onChange({ ...character, sheet: { ...character.sheet, spellLevels: levels } });
          const message = target.spell.name + (shouldPrepare ? " prepared." : " removed from your prepared spells.");
          setNotice(message); speak(message); return;
        }
      }
    }

    const classChoiceCommand = parseClassChoiceVoiceCommand(transcript);
    if (classChoiceCommand) {
      const choices = character.sheet.classChoices ?? [];
      if (classChoiceCommand.action === "list") {
        const message = choices.length ? "Your class choices are: " + choices.map((choice) => choice.name).join(", ") + "." : "You have no class choices recorded.";
        setNotice(message); speak(message); return;
      }
      const matching = choices.filter((choice) => choice.category === classChoiceCommand.category
        && choice.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() === classChoiceCommand.name.toLowerCase());
      if (classChoiceCommand.action === "remove") {
        if (matching.length !== 1) { const message = matching.length ? "That class choice is ambiguous." : "That class choice is not recorded."; setNotice(message); speak(message); return; }
        const selected = matching[0];
        onChange({ ...character, sheet: { ...character.sheet, classChoices: choices.filter((choice) => choice.id !== selected.id),
          ...(selected.category === "invocation" && selected.name.toLowerCase() === "armor of shadows" ? { mageArmorActive: false } : {}) } });
        const message = selected.name + " removed."; setNotice(message); speak(message); return;
      }
      if (classChoiceCommand.action === "activate" || classChoiceCommand.action === "deactivate") {
        if (classChoiceCommand.category !== "invocation" || classChoiceCommand.name.toLowerCase() !== "armor of shadows") {
          const message = "That option does not have a direct activation toggle."; setNotice(message); speak(message); return;
        }
        if (!matching.length) { const message = "You do not have Armor of Shadows recorded."; setNotice(message); speak(message); return; }
        if (classChoiceCommand.action === "activate" && character.statistics?.armor?.itemId) {
          const message = "Mage Armor cannot be activated while you are wearing armor."; setNotice(message); speak(message); return;
        }
        const active = classChoiceCommand.action === "activate";
        onChange({ ...character, sheet: { ...character.sheet, mageArmorActive: active } });
        const message = active ? "Mage Armor activated." : "Mage Armor deactivated."; setNotice(message); speak(message); return;
      }
      if (matching.length) { const message = classChoiceCommand.name + " is already recorded."; setNotice(message); speak(message); return; }
      const eligibility = classChoiceEligibility(character, classChoiceCommand.category, classChoiceCommand.name);
      if (!eligibility.eligible) { const message = eligibility.reason ?? "That class choice is not available."; setNotice(message); speak(message); return; }
      const description = classChoiceCommand.category === "pact-boon" ? pactBoonDescription(classChoiceCommand.name)
        : classChoiceCommand.category === "invocation" ? eldritchInvocationDescription(classChoiceCommand.name) : "";
      onChange({ ...character, sheet: { ...character.sheet, classChoices: [...choices, { id: uid(), category: classChoiceCommand.category, name: classChoiceCommand.name, description }] } });
      const message = classChoiceCommand.name + " added to your class choices."; setNotice(message); speak(message); return;
    }

    const statusCommand = parseCharacterStatusVoiceCommand(transcript);
    if (statusCommand) {
      const sheet = character.sheet;
      const conditionLabelsEs: Record<string, string> = {
        blinded: "cegado", charmed: "hechizado", deafened: "ensordecido", frightened: "asustado",
        grappled: "agarrado", incapacitated: "incapacitado", invisible: "invisible", paralyzed: "paralizado",
        petrified: "petrificado", poisoned: "envenenado", prone: "derribado", restrained: "apresado",
        stunned: "aturdido", unconscious: "inconsciente", blessed: "bendecido", hasted: "acelerado",
        shielded: "protegido", inspired: "inspirado",
      };
      const conditionLabel = (name: string) => voiceLanguage === "es-MX" ? (conditionLabelsEs[name.toLowerCase()] ?? name) : name;
      if (statusCommand.kind === "conditions") {
        const current = sheet.activeConditions ?? [];
        const message = voiceLanguage === "es-MX"
          ? (current.length ? "Tus condiciones activas son: " + current.map(conditionLabel).join(", ") + "." : "No tienes condiciones activas.")
          : (current.length ? "Your active conditions are: " + current.join(", ") + "." : "You have no active conditions.");
        setNotice(message); speak(message); return;
      }
      if (statusCommand.kind === "condition") {
        const current = sheet.activeConditions ?? [];
        const exists = current.includes(statusCommand.name);
        if (statusCommand.operation === "add" && !exists) {
          onChange({ ...character, sheet: { ...sheet, activeConditions: [...current, statusCommand.name] } });
        } else if (statusCommand.operation === "remove" && exists) {
          onChange({ ...character, sheet: { ...sheet, activeConditions: current.filter(name => name !== statusCommand.name) } });
        }
        const label = conditionLabel(statusCommand.name);
        const message = voiceLanguage === "es-MX"
          ? statusCommand.operation === "add"
            ? (exists ? label + " ya estaba activa." : "Condición " + label + " añadida.")
            : (exists ? "Condición " + label + " eliminada." : label + " no estaba activa.")
          : statusCommand.operation === "add"
            ? (exists ? label + " is already active." : label + " condition added.")
            : (exists ? label + " condition removed." : label + " was not active.");
        setNotice(message); speak(message); return;
      }
      if (statusCommand.kind === "exhaustion") {
        const message = "Your exhaustion level is " + (sheet.exhaustionLevel ?? 0) + " out of 6.";
        setNotice(message); speak(message); return;
      }
      if (statusCommand.kind === "setExhaustion") {
        onChange({ ...character, sheet: { ...sheet, exhaustionLevel: statusCommand.level } });
        const message = "Exhaustion set to level " + statusCommand.level + ".";
        setNotice(message); speak(message); return;
      }
      if (statusCommand.kind === "concentration") {
        const message = sheet.concentrationSpell ? "You are concentrating on " + sheet.concentrationSpell + "." : "You are not concentrating on a spell.";
        setNotice(message); speak(message); return;
      }
      if (statusCommand.kind === "endConcentration") {
        if (!sheet.concentrationSpell) { speak("You are not concentrating on a spell."); return; }
        onChange({ ...character, sheet: { ...sheet, concentrationSpell: "" } });
        const message = "Concentration ended.";
        setNotice(message); speak(message); return;
      }
      if (statusCommand.kind === "setConcentration") {
        if (sheet.concentrationSpell && sheet.concentrationSpell.toLowerCase() !== statusCommand.spell.toLowerCase()) {
          pendingConcentrationRef.current = statusCommand.spell;
          const message = "You are already concentrating on " + sheet.concentrationSpell + ". Replace it with " + statusCommand.spell + "? Say yes to replace it or no to keep your current concentration.";
          setNotice(message); speak(message); return;
        }
        onChange({ ...character, sheet: { ...sheet, concentrationSpell: statusCommand.spell } });
        const message = "Concentration set to " + statusCommand.spell + ".";
        setNotice(message); speak(message); return;
      }
    }

    const featureCommand = parseClassFeatureVoiceCommand(transcript);
    if (featureCommand) {
      const features = character.sheet.classFeatures ?? [];
      if (featureCommand.kind === "list") {
        const message = features.length
          ? "Your tracked class features and feats are: " + features.map((feature) => feature.name + (feature.usesMax > 0 ? ", " + feature.usesCurrent + " of " + feature.usesMax + " uses available" : "")).join("; ") + "."
          : "You have no class features or feats recorded yet.";
        setNotice(message); speak(message); return;
      }
      if (featureCommand.kind === "choices") {
        const choices = character.sheet.classChoices ?? [];
        const message = choices.length
          ? "Your class choices are: " + choices.map((choice) => choice.name).join(", ") + "."
          : "You have no Fighting Styles, Metamagic, Pact Boons or Eldritch Invocations recorded.";
        setNotice(message); speak(message); return;
      }
      if (featureCommand.kind === "use" || featureCommand.kind === "restore") {
        const synced = synchronizeClassResources(character);
        const resources = synced.sheet.classResources ?? [];
        const requested = featureCommand.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        const resourceAliases: Record<string, string[]> = {
          "bardic inspiration": ["bardic inspiration", "inspiracion bardica", "inspiraciones bardicas"],
          "wild shape": ["wild shape", "forma salvaje", "formas salvajes"],
          "channel divinity": ["channel divinity", "canalizar divinidad", "canalizacion divina"],
          "second wind": ["second wind", "segundo aliento"],
          "action surge": ["action surge", "accion subita", "oleada de accion"],
          "ki points": ["ki points", "puntos de ki"],
          "lay on hands": ["lay on hands", "imposicion de manos"],
          "arcane recovery": ["arcane recovery", "recuperacion arcana"],
          "sorcery points": ["sorcery points", "puntos de hechiceria"],
          "natural recovery": ["natural recovery", "recuperacion natural"],
          "stroke of luck": ["stroke of luck", "golpe de suerte"],
          "indomitable": ["indomitable", "indomable"],
          "rage": ["rage", "furia", "rabia"],
        };
        const matchingResources = resources.filter((resource) => {
          const name = resource.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
          const aliases = resourceAliases[name] ?? [name];
          return aliases.some((alias) => alias === requested || alias.includes(requested) || requested.includes(alias));
        });
        if (matchingResources.length === 1) {
          const resource = matchingResources[0];
          if (featureCommand.kind === "use" && resource.current <= 0) {
            const message = resource.name + " has no uses remaining.";
            setNotice(message); speak(message); return;
          }
          if (featureCommand.kind === "restore" && resource.current >= resource.max) {
            const message = resource.name + " is already fully restored.";
            setNotice(message); speak(message); return;
          }
          const next = changeClassResource(synced, resource.id, featureCommand.kind === "use" ? -1 : 1);
          onChange(next);
          const remaining = (next.sheet.classResources ?? []).find((entry) => entry.id === resource.id);
          const message = resource.name + (featureCommand.kind === "use" ? " used. " : " restored. ") + remaining?.current + " of " + resource.max + " uses available.";
          setNotice(message); speak(message); return;
        }
        if (matchingResources.length > 1) {
          const message = "That name matches more than one class resource. Please say its full name.";
          setNotice(message); speak(message); return;
        }
      }
      const query = featureCommand.name.toLowerCase();
      const normalizedFeatureQuery = query.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const matches = features.filter((feature) => {
        const name = feature.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        return name === normalizedFeatureQuery || name.includes(normalizedFeatureQuery) || normalizedFeatureQuery.includes(name);
      });
      if (matches.length !== 1) {
        const message = matches.length ? "That name matches more than one feature. Please say its full name." : "I couldn't find that class feature or feat.";
        setNotice(message); speak(message); return;
      }
      const feature = matches[0];
      if (featureCommand.kind === "use") {
        if (feature.usesMax <= 0) {
          const message = feature.name + " is recorded as having unlimited or manually tracked uses.";
          setNotice(message); speak(message); return;
        }
        if (feature.usesCurrent <= 0) {
          const message = feature.name + " has no uses remaining.";
          setNotice(message); speak(message); return;
        }
        const next = features.map((entry) => entry.id === feature.id ? { ...entry, usesCurrent: entry.usesCurrent - 1 } : entry);
        onChange({ ...character, sheet: { ...character.sheet, classFeatures: next } });
        const message = feature.name + " used. " + (feature.usesCurrent - 1) + " of " + feature.usesMax + " uses remaining.";
        setNotice(message); speak(message); return;
      }
      if (feature.usesMax <= 0) {
        const message = feature.name + " has no usage limit recorded.";
        setNotice(message); speak(message); return;
      }
      if (feature.usesCurrent >= feature.usesMax) {
        const message = feature.name + " is already fully restored.";
        setNotice(message); speak(message); return;
      }
      const next = features.map((entry) => entry.id === feature.id ? { ...entry, usesCurrent: feature.usesCurrent + 1 } : entry);
      onChange({ ...character, sheet: { ...character.sheet, classFeatures: next } });
      const message = feature.name + " restored. " + (feature.usesCurrent + 1) + " of " + feature.usesMax + " uses available.";
      setNotice(message); speak(message); return;
    }

    const navigationCommand = parseSectionNavigationCommand(transcript);
    if (navigationCommand) {
      window.dispatchEvent(new CustomEvent("squire:section-navigation", { detail: navigationCommand }));
      const message = navigationCommand.action === "openAll"
        ? "Opening all sections."
        : navigationCommand.action === "closeAll"
          ? "Closing all sections."
          : navigationCommand.action === "open"
            ? "Opening " + navigationCommand.section + "."
            : "Closing " + navigationCommand.section + ".";
      setNotice(message);
      speak(message);
      return;
    }

    if (isDeathSaveRollCommand(transcript)) {
      const currentHp = Number.parseInt(character.sheet.hpCurrent, 10);
      if (!Number.isFinite(currentHp) || currentHp > 0) {
        const message = "Death saving throws can only be rolled while you have 0 hit points.";
        setNotice(message); speak(message); return;
      }
      const successes = character.sheet.deathSuccesses ?? 0;
      const failures = character.sheet.deathFailures ?? 0;
      if (successes >= 3) {
        const message = "You already have three death-save successes and are stable.";
        setNotice(message); speak(message); return;
      }
      if (failures >= 3) {
        const message = "You already have three death-save failures. Your character has died under the standard 5e rules.";
        setNotice(message); speak(message); return;
      }
      try {
        const result = rollDice("d20");
        const natural = result.dice.flatMap((die) => die.values)[0] ?? result.total;
        if (natural === 20) {
          onChange({ ...character, sheet: { ...character.sheet, hpCurrent: "1", deathSuccesses: 0, deathFailures: 0 } });
          const message = "Natural 20 on a death save. You regain 1 hit point and are conscious.";
          setNotice(message); speak(message); return;
        }
        const addedFailures = natural === 1 ? 2 : natural < 10 ? 1 : 0;
        const addedSuccesses = natural >= 10 ? 1 : 0;
        const nextSuccesses = Math.min(3, successes + addedSuccesses);
        const nextFailures = Math.min(3, failures + addedFailures);
        onChange({ ...character, sheet: { ...character.sheet, deathSuccesses: nextSuccesses, deathFailures: nextFailures } });
        const outcome = nextSuccesses >= 3 ? " You are now stable."
          : nextFailures >= 3 ? " You have three failures; your character dies under the standard 5e rules."
          : addedSuccesses ? " One success recorded."
          : addedFailures === 2 ? " Two failures recorded."
          : " One failure recorded.";
        const message = "Death saving throw: " + natural + "." + outcome + " Current total: " + nextSuccesses + " successes and " + nextFailures + " failures.";
        setNotice(message); speak(message); return;
      } catch {
        const message = "I couldn't roll your death saving throw. Nothing was changed.";
        setNotice(message); speak(message); return;
      }
    }

    if (isInitiativeRollCommand(transcript)) {
      try {
        const modifier = character.sheet.initiative || "+0";
        const result = rollDice("d20", [modifier]);
        const natural = result.dice.flatMap((die) => die.values)[0] ?? result.total;
        const message = "Initiative roll: " + natural + " plus " + modifier + " = " + result.total + ".";
        setNotice(message); speak(message); return;
      } catch {
        const message = "I couldn't roll initiative because its modifier is invalid. Nothing was changed.";
        setNotice(message); speak(message); return;
      }
    }

    const simpleDiceCommand = parseSimpleDiceCommand(transcript);
    if (simpleDiceCommand) {
      try {
        const result = rollDice(simpleDiceCommand.formula);
        const faces = result.dice.flatMap((die) => die.values);
        const message = "Tirada " + simpleDiceCommand.formula + ". Resultados: " + faces.join(", ") + ". Total: " + result.total + ".";
        setNotice(message); speak(message); return;
      } catch {
        const message = "No pude lanzar esos dados. Comprueba la cantidad y el número de caras.";
        setNotice(message); speak(message); return;
      }
    }

    const skillCommand = parseSkillCommand(character, transcript);
    if (skillCommand) {
      try {
        const result = rollDice("d20", [skillCommand.bonus]);
        const message = skillCommand.skillName + " check: " + result.total + ".";
        setNotice(message);
        speak(message);
      } catch {
        const message = "I couldn't roll " + skillCommand.skillName + " because its skill bonus is invalid. Nothing was changed.";
        setNotice(message);
        speak(message);
      }
      return;
    }

    const abilityRollCommand = parseAbilityRollCommand(character, transcript);
    if (abilityRollCommand) {
      try {
        const result = rollDice("d20", [abilityRollCommand.bonus]);
        const label = abilityRollCommand.kind === "save"
          ? abilityRollCommand.abilityName + " saving throw"
          : abilityRollCommand.abilityName + " ability check";
        const message = label + ": " + result.total + ".";
        setNotice(message);
        speak(message);
      } catch {
        const message = "I couldn't roll " + abilityRollCommand.abilityName + " because its modifier is invalid. Nothing was changed.";
        setNotice(message);
        speak(message);
      }
      return;
    }

    const spellCommand = parseSpellCommand(character, transcript);
    if (spellCommand) {
      pendingSpellRef.current = spellCommand;
      const slotDetail = spellCommand.spellLevel === 0
        ? " It is a cantrip, so it uses no spell slot."
        : spellCommand.requestedSlotLevel !== null
          ? " Using a " + (spellCommand.requestedPactSlot ? "Pact Magic " : "") + "level " + spellCommand.requestedSlotLevel + " slot."
          : " Squire will use the lowest available slot that can cast it.";
      const confirmation = "Please confirm: cast " + spellCommand.spellName + "?" + slotDetail + " Say yes to cast or no to cancel.";
      setNotice(confirmation);
      speak(confirmation);
      return;
    }

    const equipmentCommand = parseEquipmentCommand(character, transcript);
    if (!equipmentCommand && /^(?:please\s+)?(?:equip|equipa|equipar)\s+(?:the\s+|my\s+)?(?:arrows?|ammunition|ammo|municion|municiones|flechas?)$/.test(normalizedTranscript)
      && !character.sheet.items.some(item => /^arrows?(?:\s*\(\d+\))?$/.test(item.name.trim().toLowerCase()) && (Number.parseInt(item.quantity, 10) || 0) > 0)) {
      speak("You have no Arrows.");
      return;
    }
    if (equipmentCommand) {
      const item = character.sheet.items.find(entry => entry.id === equipmentCommand.itemId);
      if (!item) {
        speak("I couldn't find that weapon in your backpack.");
        return;
      }
      if (equipmentCommand.operation === "equip" && (Number.parseInt(item.quantity, 10) || 0) < 1) {
        speak("You don't have that weapon in your backpack.");
        return;
      }
      const catalogEntry = [...SRD, ...homebrewStore.list()].find(entry => entry.id === item.origin?.entryId || (["weapon", "armor", "shield"].includes(entry.category) && entry.name.toLowerCase().replace(/[^a-z0-9]/g, "") === item.name.toLowerCase().replace(/[^a-z0-9]/g, "")));
      const isAmmunition = Boolean(catalogEntry?.category === "gear" && catalogEntry.details?.some(([label, value]) => label.toLowerCase() === "item type" && value.toLowerCase() === "ammo")) || item.name.toLowerCase().includes("arrow") || item.name.toLowerCase().includes("bolt");
      if (equipmentCommand.operation === "equip" && !isAmmunition) {
        const compatibilityError = equipmentCompatibilityError(character, item.id);
        if (compatibilityError) {
          setNotice(compatibilityError);
          speak(compatibilityError);
          return;
        }
      }
      const items = character.sheet.items.map(entry =>
        entry.id === item.id ? {
          ...entry,
          ...(catalogEntry ? { origin: entry.origin ?? { source: "official" as const, entryId: catalogEntry.id } } : {}),
          equipped: equipmentCommand.operation === "equip",
        } : entry,
      );
      onChange({ ...character, sheet: { ...character.sheet, items } });
      const requiredAmmo = equipmentCommand.operation === "equip" && catalogEntry?.category === "weapon" ? ammoTypeForWeapon(catalogEntry) : null;
      const matchesAmmo = (entry: typeof items[number]) => {
        const ammoCatalog = entry.origin ? homebrewStore.list().find(candidate => candidate.id === entry.origin?.entryId) : undefined;
        const declaredType = ammoCatalog?.details?.find(([label]) => label.toLowerCase() === "ammo type")?.[1];
        const legacyName = requiredAmmo?.toLowerCase() === "arrows" ? entry.name.toLowerCase().includes("arrow")
          : requiredAmmo?.toLowerCase() === "bolts" ? entry.name.toLowerCase().includes("crossbow bolt")
          : requiredAmmo?.toLowerCase() === "needles" ? entry.name.toLowerCase().includes("blowgun needle")
          : requiredAmmo?.toLowerCase() === "sling bullets" ? entry.name.toLowerCase().includes("sling bullet") : false;
        return Boolean(requiredAmmo && ((declaredType && normalizeAmmoType(declaredType) === normalizeAmmoType(requiredAmmo)) || legacyName));
      };
      const hasEquippedAmmo = requiredAmmo ? items.some(entry => entry.equipped && (Number.parseInt(entry.quantity, 10) || 0) > 0 && matchesAmmo(entry)) : true;
      const hasAmmo = requiredAmmo ? items.some(entry => (Number.parseInt(entry.quantity, 10) || 0) > 0 && matchesAmmo(entry)) : true;
      const message = equipmentCommand.operation === "equip"
        ? item.name + (catalogEntry?.category === "weapon" ? " equipped. It is now available in combat." : " equipped.") + (requiredAmmo && !hasEquippedAmmo ? (hasAmmo ? " Please equip " + requiredAmmo + " too." : " You have no " + requiredAmmo + ".") : "")
        : item.name + " unequipped. It remains in your backpack.";
      setNotice(message);
      speak(message);
      return;
    }

    const attackCommand = parseAttackCommand(character, transcript);
    if (!attackCommand) {
      const unavailableWeapon = findUnequippedWeaponForAttack(character, transcript);
      if (unavailableWeapon) {
        const message = "That weapon isn't equipped. Say Equip " + unavailableWeapon + " first.";
        setNotice(message);
        speak(message);
        return;
      }
    }
    if (attackCommand) {
      const selectedAttack = character.sheet.attacks.find(entry => entry.id === attackCommand.attackId);
      const requiredAmmoError = selectedAttack ? ammoError(character, selectedAttack.id) : null;
      if (requiredAmmoError) { speak(requiredAmmoError); return; }
      if (attentiveModeRef.current) {
        // In attentive mode, the wake phrase is the player's explicit intent:
        // resolve the attack immediately instead of adding a yes/no exchange.
        try {
          const attack = selectedAttack;
          if (!attack) { speak("I can no longer find that attack in your combat list. Nothing was rolled."); return; }
          const mode = attack.rollMode ?? (attack.saveRequired ? "save" : "attack");
          if (mode !== "attack" && mode !== "both") {
            speak("This action does not use an attack roll. Nothing was rolled.");
            return;
          }
          const result = rollDice(attack.attackDie?.trim() || "d20", [attack.bonus, attack.attackModifier ?? ""]);
          const updatedCharacter = consumeWeaponAmmo(character, attack.id);
          if (updatedCharacter !== character) onChange(updatedCharacter);
          lastAttackRef.current = attack.id;
          lastSpellRef.current = null;
          speak(`Attack with ${attack.name}: ${result.total}.`);
        } catch {
          speak("I couldn't roll this attack because its die or bonus is invalid. Nothing was changed.");
        }
        return;
      }
      pendingAttackRef.current = attackCommand;
      const confirmation = `Please confirm: roll an attack with ${attackCommand.attackName}? Say yes to roll or no to cancel.`;
      setNotice(confirmation);
      speak(confirmation);
      return;
    }

    const hpCommand = parseHitPointCommand(transcript);
    if (hpCommand) {
      pendingHpRef.current = hpCommand;
      const confirmation = hpCommand.operation === "damage"
        ? `Please confirm: apply ${hpCommand.amount} damage to your character? Say yes to confirm or no to cancel.`
        : hpCommand.operation === "heal"
          ? `Please confirm: restore ${hpCommand.amount} hit points? Say yes to confirm or no to cancel.`
          : `Please confirm: set temporary hit points to at least ${hpCommand.amount}? Say yes to confirm or no to cancel.`;
      setNotice(confirmation);
      speak(confirmation);
      return;
    }

    const command = parseInventoryCommand(character, transcript);
    if (command) {
      const current = command.itemId ? Number(character.sheet.items.find((item) => item.id === command.itemId)?.quantity) || 0 : 0;
      if (command.operation === "remove" && current < command.quantity) {
        speak(`You only have ${current} ${command.itemName}. Nothing was changed.`);
        return;
      }
      pendingRef.current = command;
      const confirmation = `Please confirm: ${command.operation} ${command.quantity} ${command.itemName} ${command.operation === "add" ? "to" : "from"} your backpack. Say yes to confirm or no to cancel.`;
      setNotice(confirmation);
      speak(confirmation);
      return;
    }

    const requestedCategory = parseBackpackCategory(transcript);
    const categoryQuestion = /\b(what|which|show|list|do i have|have|carry|got|que|cuales|muestra|lista|llevo|tengo|hay)\b/.test(transcript.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
    if (requestedCategory && categoryQuestion) {
      const categoryAnswer = answerBackpackCategory(character, requestedCategory);
      setNotice(categoryAnswer.text);
      speak(categoryAnswer.text);
      return;
    }
    if (isBackpackSummaryQuestion(transcript)) {
      pendingBackpackCategoryRef.current = true;
      const prompt = voiceLanguage === "es-MX"
        ? "¿Qué categoría? Armas, armaduras, escudos, objetos mágicos, consumibles, otros objetos de equipo o todo."
        : "Which category? Weapons, armor, shields, magic items, consumables, other equipment, or everything?";
      setNotice(prompt);
      speak(prompt);
      return;
    }

    const answer = answerCharacterQuestion(character, transcript);
    if ("error" in answer) {
      setError(answer.error);
      speak(answer.error);
    } else {
      setNotice(answer.text);
      speak(answer.text);
    }
  };

  const startListening = (continuous = attentiveModeRef.current) => {
    // Android WebViews do not consistently expose browser SpeechRecognition.
    // Use Android's native SpeechRecognizer and runtime permission flow instead.
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
      if (nativeSpeechStartRef.current) return;
      nativeSpeechStartRef.current = true;
      nativeSpeechCancelledRef.current = false;
      updateState("listening");
      void (async () => {
        try {
          setError("");
          setNotice(voiceLanguage === "es-MX" ? "Comprobando permiso del micrófono…" : "Checking microphone permission…");
          let permission = await NativeSpeechRecognition.checkPermissions();
          if (permission.speechRecognition !== "granted") {
            setNotice(voiceLanguage === "es-MX" ? "Solicitando permiso para usar el micrófono…" : "Requesting microphone permission…");
            permission = await NativeSpeechRecognition.requestPermissions();
          }
          if (nativeSpeechCancelledRef.current) return;
          if (permission.speechRecognition !== "granted") throw new Error("MICROPHONE_PERMISSION_DENIED");
          const availability = await NativeSpeechRecognition.available();
          if (nativeSpeechCancelledRef.current) return;
          if (!availability.available) throw new Error("SPEECH_RECOGNITION_UNAVAILABLE");
          setNotice(continuous
            ? (voiceLanguage === "es-MX" ? "Modo atento activo. Di «Squire» para llamar al asistente." : "Attentive mode is active. Say “Squire” to call me.")
            : (pendingRef.current || pendingHpRef.current || pendingAttackRef.current || pendingSpellRef.current)
              ? (voiceLanguage === "es-MX" ? "Escuchando confirmación. Di sí o no." : "Listening for confirmation. Say yes or no.")
              : (voiceLanguage === "es-MX" ? "Te escucho. Pregunta por tu personaje, inventario, ataques o conjuros." : "Listening. Ask about your character, inventory, attacks, or spell slots."));
          const result = await NativeSpeechRecognition.start({
            language: voiceLanguage,
            maxResults: 1,
            partialResults: false,
            popup: false,
          });
          // Release the native-start lock as soon as Android returns a result.
          // The result handler may immediately schedule the next listening cycle.
          nativeSpeechStartRef.current = false;
          if (nativeSpeechCancelledRef.current) return;
          const transcript = result.matches?.[0]?.trim() ?? "";
          if (!transcript) {
            if (attentiveModeRef.current) {
              updateState("idle");
              // Defer until this native start promise reaches finally.
              window.setTimeout(() => {
                if (attentiveModeRef.current && !nativeSpeechCancelledRef.current) startListening(true);
              }, 0);
            } else {
              const message = voiceLanguage === "es-MX" ? "No escuché nada. Inténtalo de nuevo." : "I didn't hear anything. Please try again.";
              setError(message); setNotice(message); updateState("idle");
            }
            return;
          }
          if (attentiveModeRef.current) {
            const wakePattern = /\b(?:squire|esquire|escudero)\b/i;
            if (!waitingForCommandRef.current && !wakePattern.test(transcript)) {
              updateState("idle");
              // Defer until this native start promise reaches finally.
              window.setTimeout(() => {
                if (attentiveModeRef.current && !nativeSpeechCancelledRef.current) startListening(true);
              }, 0);
              return;
            }
            let command = transcript;
            if (!waitingForCommandRef.current) {
              command = transcript.replace(wakePattern, "").replace(/^[,.:;\s-]+/, "").trim();
              if (!command) {
                waitingForCommandRef.current = true;
                updateState("idle");
                // A wake word by itself should open a silent command window.
                // Do not make the player wait for a spoken acknowledgement.
                if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
                  // Let the current native start promise finish its cleanup first.
                  window.setTimeout(() => {
                    if (attentiveModeRef.current && !nativeSpeechCancelledRef.current) startListening(true);
                  }, 0);
                }
                return;
              }
            }
            waitingForCommandRef.current = false;
            handleTranscript(command);
            return;
          }
          handleTranscript(transcript);
        } catch (nativeError) {
          const reason = nativeError instanceof Error ? nativeError.message : String(nativeError);
          const message = reason.includes("MICROPHONE_PERMISSION_DENIED") || reason.toLowerCase().includes("permission")
            ? (voiceLanguage === "es-MX"
              ? "Squire no tiene permiso para usar el micrófono. Actívalo en Android: Ajustes → Aplicaciones → Squire → Permisos → Micrófono."
              : "Squire doesn't have microphone permission. Enable it in Android: Settings → Apps → Squire → Permissions → Microphone.")
            : reason.includes("SPEECH_RECOGNITION_UNAVAILABLE") || reason.toLowerCase().includes("not available")
              ? (voiceLanguage === "es-MX" ? "Este dispositivo no tiene un servicio de reconocimiento de voz disponible. Instala o activa un servicio de voz de Android." : "This device has no available speech recognition service. Install or enable an Android speech service.")
              : (voiceLanguage === "es-MX" ? "No se pudo iniciar el reconocimiento de voz. Revisa el servicio de voz de Android e inténtalo de nuevo." : "Speech recognition couldn't start. Check Android's speech service and try again.");
          setError(message); setNotice(message); updateState("idle");
          // Temporary Android recognizer failures must not silently turn off
          // attentive mode. Retry after the current start promise has settled.
          if (attentiveModeRef.current && !nativeSpeechCancelledRef.current) {
            window.setTimeout(() => {
              if (attentiveModeRef.current && !nativeSpeechCancelledRef.current) startListening(true);
            }, 900);
          }
        } finally {
          nativeSpeechStartRef.current = false;
        }
      })();
      return;
    }
    if (!microphoneGrantedRef.current && navigator.mediaDevices?.getUserMedia) {
      if (!microphoneRequestRef.current) {
        setError("");
        setNotice(voiceLanguage === "es-MX" ? "Solicitando permiso para usar el micrófono…" : "Requesting microphone permission…");
        microphoneRequestRef.current = navigator.mediaDevices.getUserMedia({ audio: true });
        void microphoneRequestRef.current.then((stream) => {
          stream.getTracks().forEach((track) => track.stop());
          microphoneGrantedRef.current = true;
          microphoneRequestRef.current = null;
          startListening(continuous);
        }).catch((permissionError: unknown) => {
          microphoneRequestRef.current = null;
          const errorName = permissionError instanceof DOMException ? permissionError.name : "";
          const message = errorName === "NotFoundError"
            ? (voiceLanguage === "es-MX" ? "No se encontró un micrófono disponible en este dispositivo." : "No microphone was found on this device.")
            : (voiceLanguage === "es-MX" ? "No se concedió el permiso del micrófono. Permite que Squire lo use en los ajustes de Android." : "Microphone permission was not granted. Allow Squire to use it in Android settings.");
          setError(message);
          setNotice(message);
          updateState("idle");
        });
      }
      return;
    }
    if (!microphoneGrantedRef.current && !navigator.mediaDevices?.getUserMedia) {
      const message = voiceLanguage === "es-MX"
        ? "Android no está exponiendo el acceso al micrófono. Revisa que Squire tenga el permiso de micrófono en los ajustes de la aplicación."
        : "Android is not exposing microphone access. Check that Squire has microphone permission in the app settings.";
      setError(message);
      setNotice(message);
      updateState("idle");
      return;
    }
    const SpeechRecognition = (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      const message = "Speech recognition is not available in this browser. Please try the latest version of Chrome on Android.";
      setError(message);
      setNotice(message);
      updateState("idle");
      return;
    }
    if (!("speechSynthesis" in window)) setError("Speech output is not available in this browser.");
    setError("");
    setNotice(continuous
      ? (voiceLanguage === "es-MX" ? "Modo atento activo. Di «Squire» para llamar al asistente." : "Attentive mode is active. Say “Squire” to call me.")
      : (pendingRef.current || pendingHpRef.current || pendingAttackRef.current || pendingSpellRef.current)
        ? (voiceLanguage === "es-MX" ? "Escuchando confirmación. Di sí o no." : "Listening for confirmation. Say yes or no.")
        : (voiceLanguage === "es-MX" ? "Te escucho. Pregunta por tu personaje, inventario, ataques o conjuros." : "Listening. Ask about your character, inventory, attacks, or spell slots."));
    const recognition = new SpeechRecognition();
    recognition.lang = voiceLanguage;
    recognition.continuous = continuous;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[event.results.length - 1]?.[0]?.transcript?.trim() ?? "";
      if (!transcript) return;
      if (attentiveModeRef.current) {
        const wakePattern = /\b(?:squire|esquire|escudero)\b/i;
        if (!waitingForCommandRef.current && !wakePattern.test(transcript)) return;
        let command = transcript;
        if (!waitingForCommandRef.current) {
          command = transcript.replace(wakePattern, "").replace(/^[,.:;\s-]+/, "").trim();
          if (!command) {
            waitingForCommandRef.current = true;
            recognition.stop();
            updateState("idle");
            // onend restarts recognition while attentive mode remains active.
            return;
          }
        }
        waitingForCommandRef.current = false;
        recognition.stop();
        try { handleTranscript(command); } catch {
          const message = "I could not process that command. Please try again.";
          setError(message); setNotice(message); updateState("idle");
        }
        return;
      }
      try {
        handleTranscript(transcript);
      } catch {
        const message = "I couldn't process that command. Please try again, or use the numbered attack option.";
        setError(message);
        setNotice(message);
        updateState("idle");
        try { recognition.stop(); } catch { /* Recognition may already have ended. */ }
      }
    };
    recognition.onerror = (event) => {
      const messages: Record<string, string> = {
        "not-allowed": "Microphone permission was denied. Allow microphone access in your browser settings.",
        "service-not-allowed": "The browser speech recognition service is unavailable.",
        "no-speech": "I didn't hear anything. Please try again.",
        "audio-capture": "I couldn't access a microphone.",
        network: "The browser speech recognition service needs a network connection or is unavailable.",
      };
      const message = messages[event.error] ?? "I couldn't understand that. Please try again.";
      setError(message);
      setNotice(message);
      updateState("idle");
      // Browser recognition can end after silence or a transient service error.
      // Keep the session enabled; onend restarts the recognizer while it remains active.
    };
    recognition.onend = () => {
      if (stateRef.current === "listening") updateState("idle");
      if (attentiveModeRef.current && stateRef.current === "idle") startListening(true);
    };
    recognitionRef.current = recognition;
    try {
      updateState("listening");
      recognition.start();
    } catch {
      setError("I couldn't start listening. Please try again.");
      setNotice("I couldn't start listening. Please try again.");
      updateState("idle");
    }
  };

  const setAttentive = (enabled: boolean) => {
    attentiveModeRef.current = enabled;
    waitingForCommandRef.current = false;
    setAttentiveMode(enabled);
    if (!enabled) {
      recognitionRef.current?.abort();
      if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
        nativeSpeechCancelledRef.current = true;
        void NativeSpeechRecognition.stop().catch(() => undefined);
      }
      stopSpeaking(); updateState("idle");
      setNotice(voiceLanguage === "es-MX" ? "Modo atento desactivado." : "Attentive mode is off."); return;
    }
    setNotice(voiceLanguage === "es-MX" ? "Modo atento activado. Di «Squire» para dar una instrucción." : "Attentive mode is on. Say “Squire” to give a command.");
    startListening(true);
  };
  const beginHold = () => {
    longPressTriggeredRef.current = false;
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = setTimeout(() => { longPressTriggeredRef.current = true; setAttentive(!attentiveModeRef.current); }, 5000);
  };
  const endHold = () => { if (holdTimerRef.current) clearTimeout(holdTimerRef.current); holdTimerRef.current = null; };

  const activate = () => {
    if (longPressTriggeredRef.current) { longPressTriggeredRef.current = false; return; }
    if (attentiveModeRef.current) {
      // A short press must never turn attentive mode off. While speaking,
      // it only interrupts speech; the speech completion handler resumes listening.
      if (state === "speaking") stopSpeaking();
      return;
    }
    if (state === "listening") {
      recognitionRef.current?.stop();
      if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
        nativeSpeechCancelledRef.current = true;
        void NativeSpeechRecognition.stop().catch(() => undefined);
      }
      updateState("idle");
      return;
    }
    if (state === "speaking") {
      stopSpeaking();
      updateState("idle");
      return;
    }
    if (state === "processing") return;
    startListening();
  };

  useEffect(() => {
    const stopWhenHidden = () => { if (document.visibilityState !== "visible" && attentiveModeRef.current) setAttentive(false); };
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => document.removeEventListener("visibilitychange", stopWhenHidden);
  }, []);

  useEffect(() => {
    const openCustomItemCreator = (event: Event) => {
      const manual = Boolean((event as CustomEvent<{ manual?: boolean }>).detail?.manual);
      setCustomItemVoiceMode(!manual);
      setCustomItemOpen(true);
    };
    window.addEventListener("squire:new-custom-item", openCustomItemCreator);
    return () => window.removeEventListener("squire:new-custom-item", openCustomItemCreator);
  }, []);

  useEffect(() => {
    if (stateRef.current === "listening") {
      recognitionRef.current?.abort();
      if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
        nativeSpeechCancelledRef.current = true;
        void NativeSpeechRecognition.stop().catch(() => undefined);
      }
    }
    stopSpeaking();
    if (stateRef.current !== "idle") updateState("idle");
    setNotice(voiceLanguage === "es-MX" ? "Te escucho. Pregunta por tu personaje, inventario, ataques o conjuros." : "Tap the button and ask about your character.");
    setError("");
  }, [voiceLanguage]);

  useEffect(() => () => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    attentiveModeRef.current = false;
    recognitionRef.current?.abort();
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
      nativeSpeechCancelledRef.current = true;
      void NativeSpeechRecognition.stop().catch(() => undefined);
    }
    stopSpeaking();
  }, []);

  const Icon = state === "listening" ? Ear : state === "processing" || state === "speaking" ? Loader2 : Mic;
  return (
    <>
      <VoiceCustomItemCreation
        open={customItemOpen}
        onOpenChange={(open) => { setCustomItemOpen(open); if (!open) setCustomItemVoiceMode(true); }}
        language={voiceLanguage}
        voiceMode={customItemVoiceMode}
        onComplete={(entry) => {
          const saved = homebrewStore.upsert(entry);
          const item = { id: uid(), name: saved.name, quantity: String(saved.ammoQuantity ?? 1), notes: saved.description ?? "", origin: { source: "homebrew" as const, entryId: saved.id }, equipped: false };
          onChange({ ...character, sheet: { ...character.sheet, items: [...character.sheet.items, item] } });
          if (customItemVoiceMode) speak(saved.name + (voiceLanguage === "es-MX" ? " añadido a la mochila." : " added to your backpack."));
        }}
      />
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 bg-linear-to-t from-background via-background/95 to-transparent px-4 pb-4 pt-6">
      <div className="pointer-events-auto max-w-md text-center" aria-live="polite" aria-atomic="true">
        {heardTranscript && <p className="text-xs opacity-70">{voiceLanguage === "es-MX" ? "Escuché:" : "Heard:"} “{heardTranscript}”</p>}
        <p className="text-sm">{notice}</p>
        {error && <p className="text-sm font-semibold text-destructive">{error}</p>}
      </div>
      <button
        type="button"
        data-state={attentiveMode ? "attentive" : state}
        aria-pressed={attentiveMode}
        aria-label={attentiveMode ? (voiceLanguage === "es-MX" ? "Desactivar modo atento" : "Turn off attentive mode") : state === "listening" ? (voiceLanguage === "es-MX" ? "Dejar de escuchar" : "Stop listening") : state === "speaking" ? (voiceLanguage === "es-MX" ? "Dejar de hablar" : "Stop speaking") : (voiceLanguage === "es-MX" ? "A la orden. Iniciar asistente de voz" : "A la orden. Start voice assistant")}
        aria-live="off"
        onPointerDown={beginHold}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onPointerCancel={endHold}
        onContextMenu={(event) => event.preventDefault()}
        onClick={activate}
        className={`squire-voice pointer-events-auto flex min-h-20 w-full max-w-md items-center justify-center gap-3 font-display text-4xl font-bold sm:text-5xl ${attentiveMode ? "ring-4 ring-emerald-500 ring-offset-2" : ""}`}
      >
        <Icon aria-hidden className={`size-8 shrink-0 ${state === "processing" || state === "speaking" ? "motion-safe:animate-spin" : ""}`} />
        <span>{state === "listening" ? (voiceLanguage === "es-MX" ? "Escuchando" : "Listening") : state === "processing" ? (voiceLanguage === "es-MX" ? "Un momento" : "One moment") : state === "speaking" ? (voiceLanguage === "es-MX" ? "Respondiendo" : "Responding") : (voiceLanguage === "es-MX" ? "A la orden" : "At your service")}</span>
        {attentiveMode ? <span className="size-3 rounded-full bg-emerald-500" aria-label="Attentive mode active" /> : state === "listening" && <Square aria-hidden className="size-5" />}
      </button>
    </div>
    </>
  );
}
