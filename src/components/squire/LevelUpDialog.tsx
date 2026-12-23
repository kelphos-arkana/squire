import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ABILITIES, uid, type AbilityKey, type Character, type ClassChoice, type ClassChoiceCategory, type ClassEntry } from "@/lib/character";
import { allEntries, homebrewStore } from "@/lib/catalog";
import { SUBCLASS_LEVELS } from "@/lib/srd";
import { calculateSpellSlots, synchronizeSpellSlots } from "@/lib/spell-slots";
import { abilityModifier } from "@/lib/statistics";
import { getSpellcastingProgress } from "@/lib/spell-progression";
import { useAccessibilityAnnouncer } from "./AccessibilityAnnouncer";
import { classChoiceEligibility, eldritchInvocationDescription, featPrerequisiteEligibility, pactBoonDescription } from "@/lib/class-choice-rules";

const ASI_LEVELS: Record<string, number[]> = {
  Barbarian: [4, 8, 12, 16, 19], Bard: [4, 8, 12, 16, 19], Cleric: [4, 8, 12, 16, 19],
  Druid: [4, 8, 12, 16, 19], Fighter: [4, 6, 8, 12, 14, 16, 19], Monk: [4, 8, 12, 16, 19],
  Paladin: [4, 8, 12, 16, 19], Ranger: [4, 8, 12, 16, 19], Rogue: [4, 8, 10, 12, 16, 19],
  Sorcerer: [4, 8, 12, 16, 19], Warlock: [4, 8, 12, 16, 19], Wizard: [4, 8, 12, 16, 19],
};
const dieSides = (die?: string) => Math.max(2, Number.parseInt((die ?? "d8").replace(/[^0-9]/g, ""), 10) || 8);
const averageDie = (die?: string) => Math.ceil(dieSides(die) / 2) + 1;
const rollDie = (die?: string) => Math.floor(Math.random() * dieSides(die)) + 1;
const num = (value: string | undefined, fallback = 0) => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const abilityLabel = (key: AbilityKey) => ABILITIES.find((ability) => ability.key === key)?.label ?? key;

type Props = { character: Character; open: boolean; onOpenChange: (open: boolean) => void; onComplete: (next: Character) => void };

export function LevelUpDialog({ character, open, onOpenChange, onComplete }: Props) {
  const announce = useAccessibilityAnnouncer();
  const entries = useMemo(() => allEntries(homebrewStore.list()), []);
  const classEntries = entries.filter((entry) => entry.category === "class");
  const [targetId, setTargetId] = useState(character.classes[0]?.id ?? "__new__");
  const [newClassName, setNewClassName] = useState("");
  const [hpMethod, setHpMethod] = useState<"average" | "rolled">(character.statistics?.hp?.method ?? (character.hitPointGeneration?.method === "rolling" ? "rolled" : "average"));
  const [hpRoll, setHpRoll] = useState<number | null>(null);
  const [subclassName, setSubclassName] = useState("");
  const [asiMode, setAsiMode] = useState<"increase" | "feat">("increase");
  const [asiFirst, setAsiFirst] = useState<AbilityKey>("str");
  const [asiSecond, setAsiSecond] = useState<AbilityKey>("dex");
  const [asiAmount, setAsiAmount] = useState<"2" | "1+1">("2");
  const [featName, setFeatName] = useState("");
  const [customFeatName, setCustomFeatName] = useState("");
  const [selectedClassChoices, setSelectedClassChoices] = useState<string[]>([]);
  const [spellSearch, setSpellSearch] = useState("");
  const [selectedSpellIds, setSelectedSpellIds] = useState<string[]>([]);
  const [selectedCantripIds, setSelectedCantripIds] = useState<string[]>([]);
  const [replaceSpellId, setReplaceSpellId] = useState("");
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!open) return;
    setTargetId(character.classes[0]?.id ?? "__new__");
    setNewClassName("");
    setHpMethod(character.statistics?.hp?.method ?? (character.hitPointGeneration?.method === "rolling" ? "rolled" : "average"));
    setHpRoll(null);
    setSubclassName("");
    setAsiMode("increase");
    setAsiFirst("str");
    setAsiSecond("dex");
    setAsiAmount("2");
    setFeatName("");
    setCustomFeatName("");
    setSelectedClassChoices([]);
    setSpellSearch("");
    setSelectedSpellIds([]);
    setSelectedCantripIds([]);
    setReplaceSpellId("");
    setStep(0);
  }, [open, character.id]);

  const isNewClass = targetId === "__new__";
  const targetClass = character.classes.find((entry) => entry.id === targetId);
  const chosenCatalogClass = isNewClass
    ? classEntries.find((entry) => entry.name === newClassName)
    : classEntries.find((entry) => entry.id === targetClass?.origin?.entryId) ?? classEntries.find((entry) => entry.name === targetClass?.name);
  const className = isNewClass ? newClassName : targetClass?.name ?? "";
  const oldClassLevel = isNewClass ? 0 : num(targetClass?.level, 0);
  const newClassLevel = oldClassLevel + 1;
  const currentTotalLevel = character.classes.reduce((sum, entry) => sum + num(entry.level), 0);
  const nextTotalLevel = currentTotalLevel + 1;
  const hitDie = targetClass?.hitDie ?? chosenCatalogClass?.hitDie ?? "d8";
  const conScore = num(character.sheet.abilities.con.score, 10);
  const conMod = abilityModifier(conScore);
  const firstCharacterLevel = currentTotalLevel === 0;
  const computedAverage = Math.max(1, (firstCharacterLevel ? dieSides(hitDie) : averageDie(hitDie)) + conMod);
  const availableSubclasses = entries.filter((entry) => entry.category === "subclass" && (entry.parent ?? "").toLowerCase() === className.toLowerCase());
  const subclassLevel = SUBCLASS_LEVELS[className] ?? (availableSubclasses.length ? 1 : 99);
  const needsSubclass = availableSubclasses.length > 0 && newClassLevel >= subclassLevel && (!targetClass?.subclass || isNewClass);
  const asiDue = (ASI_LEVELS[className] ?? []).includes(newClassLevel);
  const levelUpChoiceCategory: ClassChoiceCategory | null =
    className === "Fighter" && (newClassLevel === 1 || newClassLevel === 10) ? "fighting-style"
      : (className === "Paladin" || className === "Ranger") && newClassLevel === 2 ? "fighting-style"
      : className === "Sorcerer" && [3, 10, 17].includes(newClassLevel) ? "metamagic"
      : className === "Warlock" && newClassLevel === 3 ? "pact-boon"
      : className === "Warlock" && [2, 5, 7, 9, 12, 15, 18].includes(newClassLevel) ? "invocation"
      : null;
  const levelUpChoiceCount = levelUpChoiceCategory === "invocation" && newClassLevel === 2 ? 2
    : levelUpChoiceCategory === "metamagic" && newClassLevel === 3 ? 2 : levelUpChoiceCategory ? 1 : 0;
  const previewClasses = isNewClass
    ? [...character.classes, { id: "level-up-preview", name: className, level: String(newClassLevel) }]
    : character.classes.map((entry) => entry.id === targetId ? { ...entry, level: String(newClassLevel) } : entry);
  const choicePreviewCharacter = { ...character, classes: previewClasses };
  const classChoiceOptions: Record<ClassChoiceCategory, string[]> = {
    "fighting-style": ["Archery", "Defense", "Dueling", "Great Weapon Fighting", "Protection", "Two-Weapon Fighting"],
    metamagic: ["Careful Spell", "Distant Spell", "Empowered Spell", "Extended Spell", "Heightened Spell", "Quickened Spell", "Subtle Spell", "Twinned Spell"],
    "pact-boon": ["Pact of the Chain", "Pact of the Blade", "Pact of the Tome"],
    invocation: ["Agonizing Blast", "Armor of Shadows", "Beast Speech", "Beguiling Influence", "Book of Ancient Secrets", "Devil's Sight", "Eldritch Sight", "Eldritch Spear", "Eyes of the Rune Keeper", "Fiendish Vigor", "Mask of Many Faces", "Misty Visions", "Repelling Blast", "Thirsting Blade", "Voice of the Chain Master", "Whispers of the Grave"],
  };
  const eligibleLevelUpChoices = levelUpChoiceCategory
    ? classChoiceOptions[levelUpChoiceCategory].filter((name) =>
        !(character.sheet.classChoices ?? []).some((choice) => choice.category === levelUpChoiceCategory && choice.name.toLowerCase() === name.toLowerCase())
        && classChoiceEligibility(choicePreviewCharacter, levelUpChoiceCategory, name).eligible)
    : [];
  useEffect(() => {
    setSelectedClassChoices([]);
  }, [targetId, newClassName, levelUpChoiceCategory, levelUpChoiceCount]);
  const featEntries = entries.filter((entry) => entry.category === "feat");
  const selectedFeatEntry = featEntries.find((entry) => entry.name === featName);
  const featEligibility = featPrerequisiteEligibility(character, selectedFeatEntry?.description ?? selectedFeatEntry?.notes ?? "");
  const featRequirementMessage = featEligibility.eligible ? "" : featEligibility.reason ?? "This feat's prerequisites are not met.";
  const selectedSubclassEntry = needsSubclass
    ? availableSubclasses.find((entry) => entry.name === subclassName)
    : targetClass?.subclass ? entries.find((entry) => entry.category === "subclass" && entry.name === targetClass.subclass && (entry.parent ?? "").toLowerCase() === className.toLowerCase()) : undefined;
  const classFeaturesEarned = (chosenCatalogClass?.traits ?? []).filter((trait) => isNewClass ? (!trait.level || num(trait.level) <= 1) : Number.parseInt(trait.level ?? "", 10) === newClassLevel);
  const subclassFeaturesEarned = (selectedSubclassEntry?.traits ?? []).filter((trait) => needsSubclass ? (!trait.level || num(trait.level) <= newClassLevel) : Number.parseInt(trait.level ?? "", 10) === newClassLevel);
  const spellAbilityMod = abilityModifier(num(character.sheet.abilities[getSpellcastingProgress(className, newClassLevel, 0).ability].score, 10));
  const spellProgress = getSpellcastingProgress(className, newClassLevel, spellAbilityMod);
  const classSpellEntries = entries.filter((entry) => entry.category === "spell" && entry.spell?.classes?.some((name) => name.toLowerCase() === className.toLowerCase()));
  const currentClassSpells = character.sheet.spellLevels.flatMap((level) => level.spells).filter((spell) => spell.spellcastingClass?.toLowerCase() === className.toLowerCase());
  const currentKnownSpells = currentClassSpells.filter((spell) => spell.spellKind === "known" && Number(spell.level ?? 0) > 0);
  const currentBookSpells = currentClassSpells.filter((spell) => spell.spellKind === "spellbook" && Number(spell.level ?? 0) > 0);
  const currentCantrips = currentClassSpells.filter((spell) => Number(spell.level ?? 0) === 0);
  const targetKnownCount = spellProgress.mode === "known" ? spellProgress.spellsKnown : spellProgress.mode === "spellbook" ? 6 + Math.max(0, newClassLevel - 1) * 2 : 0;
  const newSpellCount = spellProgress.mode === "known" ? Math.max(0, targetKnownCount - currentKnownSpells.length) : spellProgress.mode === "spellbook" ? Math.max(0, targetKnownCount - currentBookSpells.length) : 0;
  const requiredSpellCount = newSpellCount + (replaceSpellId ? 1 : 0);
  const newCantripCount = Math.max(0, spellProgress.cantrips - currentCantrips.length);
  const eligibleSpells = classSpellEntries.filter((entry) =>
    Number(entry.spell?.level ?? 0) > 0 &&
    Number(entry.spell?.level ?? 0) <= spellProgress.maxSpellLevel &&
    (spellProgress.mode === "prepared" || !currentClassSpells.some((spell) => spell.origin?.entryId === entry.id)),
  ).sort((a, b) => Number(a.spell?.level ?? 0) - Number(b.spell?.level ?? 0) || a.name.localeCompare(b.name));
  const eligibleCantrips = classSpellEntries.filter((entry) =>
    Number(entry.spell?.level ?? 0) === 0 &&
    !currentClassSpells.some((spell) => spell.origin?.entryId === entry.id),
  ).sort((a, b) => a.name.localeCompare(b.name));
  const visibleSpells = eligibleSpells.filter((entry) => !spellSearch.trim() || entry.name.toLowerCase().includes(spellSearch.trim().toLowerCase()));
  const visibleCantrips = eligibleCantrips.filter((entry) => !spellSearch.trim() || entry.name.toLowerCase().includes(spellSearch.trim().toLowerCase()));
  const needsSpellSelection = spellProgress.mode === "known" || (spellProgress.mode !== "none" && (newSpellCount > 0 || newCantripCount > 0 || spellProgress.mode === "prepared"));
  useEffect(() => {
    if (!open) return;
    const prepared = currentClassSpells.filter((spell) => spell.spellKind === "prepared" && spell.prepared).map((spell) => spell.origin?.entryId).filter((id): id is string => Boolean(id));
    setSelectedSpellIds(spellProgress.mode === "prepared" ? prepared : []);
    setSelectedCantripIds([]);
    setReplaceSpellId("");
    setSpellSearch("");
  }, [targetId, newClassName, open, character.id]);
  const steps = ["Class", "Hit points", ...(needsSubclass ? ["Subclass"] : []), ...(asiDue ? ["ASI / Feat"] : []), ...(levelUpChoiceCategory ? ["Class choices"] : []), "Features & magic", ...(needsSpellSelection ? ["Spell selection"] : []), "Confirm"];
  const actualStep = Math.min(step, steps.length - 1);
  const currentStepName = steps[actualStep];
  useEffect(() => {
    if (open) announce(`Level up. Step ${actualStep + 1} of ${steps.length}: ${currentStepName}.`);
  }, [open, actualStep, steps.length, currentStepName, announce]);
  const canContinue = () => {
    if (actualStep === 0) return isNewClass ? Boolean(newClassName) && !character.classes.some((entry) => entry.name.toLowerCase() === newClassName.toLowerCase()) : Boolean(targetClass);
    if (actualStep === 2 && needsSubclass) return Boolean(subclassName);
    if (steps[actualStep] === "ASI / Feat") {
      if (asiMode === "feat") return featName === "__custom__" ? Boolean(customFeatName.trim()) : Boolean(featName.trim()) && !featRequirementMessage;
      const first = num(character.sheet.abilities[asiFirst].score, 10);
      const second = num(character.sheet.abilities[asiSecond].score, 10);
      return asiAmount === "2" ? first <= 18 : asiFirst !== asiSecond && first <= 19 && second <= 19;
    }
    if (steps[actualStep] === "Class choices") return selectedClassChoices.length === levelUpChoiceCount;
    if (steps[actualStep] === "Spell selection") {
      if (spellProgress.mode === "prepared") return selectedSpellIds.length <= spellProgress.preparedLimit && selectedCantripIds.length === newCantripCount;
      return selectedSpellIds.length === requiredSpellCount && selectedCantripIds.length === newCantripCount;
    }
    return true;
  };
  const close = () => { setStep(0); onOpenChange(false); };
  const advance = () => {
    if (actualStep < steps.length - 1) setStep(actualStep + 1);
  };
  const back = () => setStep(Math.max(0, actualStep - 1));

  const applyLevelUp = () => {
    if (!className || nextTotalLevel > 20) return;
    const chosenSubclass = availableSubclasses.find((entry) => entry.name === subclassName);
    const selectedClass: ClassEntry = isNewClass
      ? { id: uid(), name: className, level: "1", hitDie: chosenCatalogClass?.hitDie ?? "d8", ...(chosenCatalogClass ? { origin: { source: chosenCatalogClass.source, entryId: chosenCatalogClass.id } } : {}) }
      : { ...targetClass!, level: String(newClassLevel) };
    let next: Character = {
      ...character,
      classes: isNewClass ? [...character.classes, selectedClass] : character.classes.map((entry) => entry.id === targetId ? selectedClass : entry),
      level: String(nextTotalLevel),
    };

    if (levelUpChoiceCategory && selectedClassChoices.length === levelUpChoiceCount) {
      const additions: ClassChoice[] = selectedClassChoices.map((name) => ({
        id: uid(),
        category: levelUpChoiceCategory,
        name,
        description: levelUpChoiceCategory === "pact-boon" ? pactBoonDescription(name) : "",
      }));
      next = { ...next, sheet: { ...next.sheet, classChoices: [...(next.sheet.classChoices ?? []), ...additions] } };
    }

    const gainedRoll = firstCharacterLevel ? dieSides(hitDie) : hpMethod === "rolled" ? (hpRoll ?? rollDie(hitDie)) : averageDie(hitDie);
    const hpGain = Math.max(1, gainedRoll + conMod);
    const hpConfig = next.statistics?.hp;
    if (hpConfig) {
      const rolls = { ...hpConfig.rolls };
      if (hpMethod === "rolled") {
        // If the sheet previously used averages, seed its earlier levels with their existing generated values before switching methods.
        if (hpConfig.method === "average") {
          next.classes.forEach((entry) => {
            const values: string[] = [];
            for (let level = 0; level < num(entry.level); level += 1) {
              const isFirst = entry.id === hpConfig.firstClassId && level === 0;
              const previous = next.hitPointGeneration?.levels.find((item) => item.className === entry.name && item.level === level + 1);
              values.push(String(isFirst ? dieSides(entry.hitDie) : previous?.rolls[0] ?? averageDie(entry.hitDie)));
            }
            rolls[entry.id] = values;
          });
        }
        rolls[selectedClass.id] = [...(rolls[selectedClass.id] ?? []).slice(0, newClassLevel - 1), ...Array(Math.max(0, newClassLevel - 1 - (rolls[selectedClass.id]?.length ?? 0))).fill(String(averageDie(hitDie))), String(gainedRoll)];
      } else if (hpConfig.method === "rolled") {
        rolls[selectedClass.id] = [...(rolls[selectedClass.id] ?? []).slice(0, newClassLevel - 1), ...Array(Math.max(0, newClassLevel - 1 - (rolls[selectedClass.id]?.length ?? 0))).fill(String(averageDie(hitDie))), String(gainedRoll)];
      }
      next = { ...next, statistics: { ...next.statistics!, hp: { ...hpConfig, method: hpMethod, rolls } } };
    }
    next = {
      ...next,
      sheet: {
        ...next.sheet,
        ...(!hpConfig ? { hpMax: String(num(next.sheet.hpMax) + hpGain) } : {}),
        hpCurrent: String(num(next.sheet.hpCurrent, num(next.sheet.hpMax)) + hpGain),
      },
    };

    if (isNewClass && chosenCatalogClass) {
      const origin = { source: chosenCatalogClass.source, entryId: chosenCatalogClass.id };
      const initialTraits = (chosenCatalogClass.traits ?? []).filter((trait) => (!trait.level || num(trait.level) <= 1) && !next.sheet.traits.some((existing) => existing.name === trait.name));
      next = { ...next, sheet: { ...next.sheet, traits: [...next.sheet.traits, ...initialTraits.map((trait) => ({ id: uid(), name: trait.name, kind: "Class feature", description: trait.description, ...(trait.level ? { level: trait.level } : {}), origin }))] } };
      if (chosenCatalogClass.spellcasting && !next.sheet.spellLists.some((list) => list.className.toLowerCase() === className.toLowerCase())) {
        const ability = ABILITIES.find((entry) => entry.key === chosenCatalogClass.spellcasting)!;
        next = { ...next, sheet: { ...next.sheet, spellLists: [...next.sheet.spellLists, { id: uid(), className, ability: ability.label, abilityKey: chosenCatalogClass.spellcasting, saveDC: "", attackBonus: "", origin }] } };
      }
    }

    const classOrigin = selectedClass.origin;
    const sourceClass = chosenCatalogClass ?? (classOrigin ? entries.find((entry) => entry.id === classOrigin.entryId) : undefined);
    if (!isNewClass && sourceClass?.traits) {
      const earned = sourceClass.traits.filter((trait) => Number.parseInt(trait.level ?? "", 10) === newClassLevel);
      const additions = earned.filter((trait) => !next.sheet.traits.some((existing) => existing.name === trait.name && existing.kind.toLowerCase().includes("class")));
      if (additions.length) next = { ...next, sheet: { ...next.sheet, traits: [...next.sheet.traits, ...additions.map((trait) => ({ id: uid(), name: trait.name, kind: "Class feature", description: trait.description, ...(trait.level ? { level: trait.level } : {}), ...(classOrigin ? { origin: classOrigin } : {}) }))] } };
    }

    if (chosenSubclass) {
      const origin = { source: chosenSubclass.source, entryId: chosenSubclass.id };
      const additions = (chosenSubclass.traits ?? []).filter((trait) => (!trait.level || num(trait.level) <= newClassLevel) && !next.sheet.traits.some((existing) => existing.name === trait.name));
      next = {
        ...next,
        classes: next.classes.map((entry) => entry.id === selectedClass.id ? { ...entry, subclass: chosenSubclass.name } : entry),
        sheet: { ...next.sheet, traits: [...next.sheet.traits, ...additions.map((trait) => ({ id: uid(), name: trait.name, kind: "Subclass feature", description: trait.description, ...(trait.level ? { level: trait.level } : {}), origin }))] },
      };
    } else if (targetClass?.subclass) {
      const subclassEntry = entries.find((entry) => entry.category === "subclass" && entry.name === targetClass.subclass && (entry.parent ?? "").toLowerCase() === className.toLowerCase());
      const earned = (subclassEntry?.traits ?? []).filter((trait) => Number.parseInt(trait.level ?? "", 10) === newClassLevel);
      const additions = earned.filter((trait) => !next.sheet.traits.some((existing) => existing.name === trait.name));
      if (additions.length) next = { ...next, sheet: { ...next.sheet, traits: [...next.sheet.traits, ...additions.map((trait) => ({ id: uid(), name: trait.name, kind: "Subclass feature", description: trait.description, ...(trait.level ? { level: trait.level } : {}), origin: { source: subclassEntry!.source, entryId: subclassEntry!.id } }))] } };
    }

    const earnedFeatureTrackers = [
      ...classFeaturesEarned.map((feature) => ({ ...feature, source: "class" as const })),
      ...subclassFeaturesEarned.map((feature) => ({ ...feature, source: "subclass" as const })),
    ];
    if (earnedFeatureTrackers.length) {
      const existingFeatures = next.sheet.classFeatures ?? [];
      const additions = earnedFeatureTrackers
        .filter((feature) => !existingFeatures.some((existing) => existing.name.toLowerCase() === feature.name.toLowerCase() && existing.source === feature.source))
        .map((feature) => ({
          id: uid(),
          name: feature.name,
          source: feature.source,
          description: feature.description,
          activation: "",
          usesMax: 0,
          usesCurrent: 0,
          recharge: "none" as const,
        }));
      if (additions.length) next = { ...next, sheet: { ...next.sheet, classFeatures: [...existingFeatures, ...additions] } };
    }

    if (needsSpellSelection) {
      const chosenEntries = classSpellEntries.filter((entry) => selectedSpellIds.includes(entry.id) || selectedCantripIds.includes(entry.id));
      let levels = next.sheet.spellLevels.map((level) => ({ ...level, spells: [...level.spells] }));
      if (spellProgress.mode === "prepared") {
        levels = levels.map((level) => ({
          ...level,
          spells: level.spells.map((spell) => spell.spellcastingClass?.toLowerCase() === className.toLowerCase() && spell.spellKind === "prepared"
            ? { ...spell, prepared: Boolean(spell.origin?.entryId && selectedSpellIds.includes(spell.origin.entryId)) }
            : spell),
        }));
      }
      if (replaceSpellId) {
        levels = levels.map((level) => ({ ...level, spells: level.spells.filter((spell) => spell.id !== replaceSpellId) }));
      }
      const ability = ABILITIES.find((item) => item.key === spellProgress.ability);
      const newSpellIds: string[] = [];
      for (const entry of chosenEntries) {
        const levelIndex = Math.max(0, Math.min(9, Number.parseInt(entry.spell?.level ?? "0", 10) || 0));
        const exists = levels[levelIndex]?.spells.some((spell) => spell.spellcastingClass?.toLowerCase() === className.toLowerCase() && spell.origin?.entryId === entry.id);
        if (exists) {
          if (spellProgress.mode === "prepared") {
            levels[levelIndex] = { ...levels[levelIndex], spells: levels[levelIndex].spells.map((spell) => spell.origin?.entryId === entry.id && spell.spellcastingClass?.toLowerCase() === className.toLowerCase() ? { ...spell, prepared: true } : spell) };
          }
          continue;
        }
        const spellId = uid();
        newSpellIds.push(spellId);
        const details = (entry.details ?? []).map(([label, value]) => label + ": " + value).join("\n");
        levels[levelIndex] = {
          ...levels[levelIndex],
          spells: [...levels[levelIndex].spells, {
            id: spellId, name: entry.name, description: [entry.description, details].filter(Boolean).join("\n"),
            level: String(levelIndex), castingAttribute: ability?.label ?? "", attackDie: "d20",
            bonus: "", saveAbility: entry.spell?.saveAbility ?? "", saveDC: "",
            damage: entry.spell?.damage ?? "", damageType: entry.spell?.damageType ?? "",
            rollMode: entry.spell?.rollMode ?? "neither", damageAbilityModifier: entry.spell?.damageAbilityModifier,
            spellcastingClass: className,
            spellKind: levelIndex === 0 ? "known" : spellProgress.mode === "prepared" ? "prepared" : spellProgress.mode === "spellbook" ? "spellbook" : "known",
            prepared: spellProgress.mode === "prepared" && levelIndex > 0,
            origin: { source: entry.source, entryId: entry.id },
          }],
        };
      }
      next = { ...next, sheet: { ...next.sheet, spellLevels: levels } };
      if (spellProgress.mode !== "none" && !next.sheet.spellLists.some((list) => list.className.toLowerCase() === className.toLowerCase())) {
        next = { ...next, sheet: { ...next.sheet, spellLists: [...next.sheet.spellLists, {
          id: uid(), className, ability: ability?.label ?? "", abilityKey: spellProgress.ability, saveDC: "", attackBonus: "",
          ...(selectedClass.origin ? { origin: selectedClass.origin } : {}),
        }] } };
      }
      if (next.statistics && newSpellIds.length) {
        const links = { ...next.statistics.links };
        newSpellIds.forEach((id) => { links[id] = { ability: spellProgress.ability, proficient: true, spellListId: next.sheet.spellLists.find((list) => list.className.toLowerCase() === className.toLowerCase())?.id }; });
        next = { ...next, statistics: { ...next.statistics, links } };
      }
    }

    if (asiDue) {
      if (asiMode === "increase") {
        const increments: Partial<Record<AbilityKey, number>> = asiAmount === "2" ? { [asiFirst]: 2 } : { [asiFirst]: 1, [asiSecond]: 1 };
        const abilities = { ...next.sheet.abilities };
        ABILITIES.forEach((ability) => {
          const increment = increments[ability.key] ?? 0;
          if (increment) abilities[ability.key] = { ...abilities[ability.key], score: String(num(abilities[ability.key].score, 10) + increment) };
        });
        const abilityScoreGeneration = next.abilityScoreGeneration ? {
          ...next.abilityScoreGeneration,
          final: { ...next.abilityScoreGeneration.final, ...Object.fromEntries(ABILITIES.map((ability) => [ability.key, num(abilities[ability.key].score, 10)])) },
        } : undefined;
        next = { ...next, sheet: { ...next.sheet, abilities }, ...(abilityScoreGeneration ? { abilityScoreGeneration } : {}) };
      } else {
        const feat = featEntries.find((entry) => entry.name === featName);
        const selectedFeatName = featName === "__custom__" ? customFeatName.trim() : featName.trim();
        const description = feat?.description ?? feat?.notes ?? "Feat selected during level advancement.";
        const origin = feat ? { source: feat.source, entryId: feat.id } : undefined;
        const featId = uid();
        const featTracker = {
          id: featId, name: selectedFeatName, source: "feat" as const, description,
          activation: "", usesMax: 0, usesCurrent: 0, recharge: "none" as const,
        };
        next = {
          ...next,
          sheet: {
            ...next.sheet,
            traits: [...next.sheet.traits, { id: featId, name: selectedFeatName, kind: "Feat", description, ...(origin ? { origin } : {}) }],
            classFeatures: [...(next.sheet.classFeatures ?? []), featTracker],
          },
        };
      }
    }

    // Refresh the stored hit-point history without discarding earlier rolls.
    if (next.hitPointGeneration) {
      const history = [...next.hitPointGeneration.levels, { className, level: newClassLevel, hitDie, rolls: [gainedRoll], hp: hpGain }];
      next = { ...next, hitPointGeneration: { ...next.hitPointGeneration, method: hpMethod === "rolled" ? "rolling" : "average", constitutionModifier: conMod, levels: history, total: next.hitPointGeneration.total + hpGain } };
    }

    // A new spellcasting class receives its own spell list; slot totals recalculate from the class levels.
    next = synchronizeSpellSlots(next);
    onComplete(next);
    announce(`Level up complete. ${className} is now level ${newClassLevel}. Character level ${nextTotalLevel}. Hit points increased by ${hpGain}.`);
    close();
  };

  const currentSlotInfo = calculateSpellSlots(character);
  const previewCharacter = isNewClass
    ? { ...character, classes: [...character.classes, { id: "preview", name: className, level: "1", hitDie }] }
    : { ...character, classes: character.classes.map((entry) => entry.id === targetId ? { ...entry, level: String(newClassLevel) } : entry) };
  const nextSlotInfo = calculateSpellSlots(previewCharacter);
  const spellcastingClass = Boolean(chosenCatalogClass?.spellcasting || character.sheet.spellLists.some((list) => list.className.toLowerCase() === className.toLowerCase()));

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) close(); }}>
      <DialogContent className="max-h-[88dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-none border-2 border-foreground sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Level Up</DialogTitle>
          <DialogDescription>Advance one class level at a time. XP never restricts this process.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>Step {actualStep + 1} of {steps.length}: {currentStepName}</span><span>Character level {currentTotalLevel} → {nextTotalLevel}</span></div>
        <div className="h-1 w-full bg-muted"><div className="h-1 bg-primary transition-all" style={{ width: ((actualStep + 1) / steps.length * 100) + "%" }} /></div>

        {actualStep === 0 && <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm font-semibold">Class to advance
            <select className="squire-input" value={targetId} onChange={(event) => { setTargetId(event.target.value); setSubclassName(""); setHpRoll(null); }}>
              {character.classes.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} (level {entry.level})</option>)}
              <option value="__new__">Add a new class (multiclass)</option>
            </select>
          </label>
          {isNewClass && <label className="flex flex-col gap-1 text-sm font-semibold">New class
            <select className="squire-input" value={newClassName} onChange={(event) => { setNewClassName(event.target.value); setSubclassName(""); }}>
              <option value="">Choose a class…</option>
              {classEntries.filter((entry) => !character.classes.some((owned) => owned.name.toLowerCase() === entry.name.toLowerCase())).map((entry) => <option key={entry.id} value={entry.name}>{entry.name}{entry.source === "homebrew" ? " (Homebrew)" : ""}</option>)}
            </select>
          </label>}
          {className && <div className="border border-border p-3 text-sm"><strong>{className}: level {oldClassLevel} → {newClassLevel}</strong><p className="mt-1 text-muted-foreground">Hit die: {hitDie}. Total character level will become {nextTotalLevel}.</p></div>}
          {isNewClass && <p className="text-sm text-muted-foreground">Multiclass prerequisites and starting equipment are not enforced here. Check the table rules; class features and spellcasting are added where the catalog provides them.</p>}
          {nextTotalLevel > 20 && <p role="alert" className="text-sm text-destructive">A character cannot exceed level 20.</p>}
        </div>}

        {actualStep === 1 && <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Constitution modifier: {conMod >= 0 ? "+" : ""}{conMod}. Each level grants at least 1 HP.</p>
          {firstCharacterLevel ? <div className="border border-border p-3"><strong>First character level</strong><p className="text-sm text-muted-foreground">D&D 5e grants the maximum hit die at character level 1.</p><p className="text-lg font-semibold">HP gained: {computedAverage}</p></div> : <>
            <label className="flex flex-col gap-1 text-sm font-semibold">Hit point method
              <select className="squire-input" value={hpMethod} disabled={Boolean(character.statistics?.hp)} onChange={(event) => { setHpMethod(event.target.value as "average" | "rolled"); setHpRoll(null); }}>
                <option value="average">Fixed average ({averageDie(hitDie)} on {hitDie})</option><option value="rolled">Roll {hitDie}</option>
              </select>
            </label>
            {character.statistics?.hp && <p className="text-xs text-muted-foreground">Your sheet already has a hit-point calculation method configured. To preserve the calculation for previous levels, this level uses the same method; change it later in Status if needed.</p>}
            {hpMethod === "rolled" && <div className="flex items-center gap-3"><Button type="button" variant="outline" className="squire-btn" onClick={() => setHpRoll(rollDie(hitDie))}>Roll hit die</Button><strong>{hpRoll === null ? "Not rolled yet" : hpRoll + (conMod >= 0 ? " + " : " − ") + Math.abs(conMod) + " = " + Math.max(1, hpRoll + conMod) + " HP"}</strong></div>}
            {hpMethod === "average" && <p className="text-lg font-semibold">HP gained: {computedAverage}</p>}
            {hpMethod === "rolled" && hpRoll === null && <p className="text-xs text-muted-foreground">Roll the die before continuing.</p>}
            {hpMethod === "rolled" && hpRoll !== null && <p className="text-lg font-semibold">HP gained: {Math.max(1, hpRoll + conMod)}</p>}
          </>}
        </div>}

        {needsSubclass && actualStep === steps.indexOf("Subclass") && <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{className} chooses a subclass at class level {subclassLevel}.</p>
          <label className="flex flex-col gap-1 text-sm font-semibold">Subclass
            <select className="squire-input" value={subclassName} onChange={(event) => setSubclassName(event.target.value)}><option value="">Choose a subclass…</option>{availableSubclasses.map((entry) => <option key={entry.id} value={entry.name}>{entry.name}</option>)}</select>
          </label>
        </div>}

        {asiDue && actualStep === steps.indexOf("ASI / Feat") && <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{className} level {newClassLevel} grants an Ability Score Improvement or a feat.</p>
          <div className="flex gap-2"><Button type="button" variant={asiMode === "increase" ? "default" : "outline"} className="squire-btn" onClick={() => setAsiMode("increase")}>Ability scores</Button><Button type="button" variant={asiMode === "feat" ? "default" : "outline"} className="squire-btn" onClick={() => setAsiMode("feat")}>Feat</Button></div>
          {asiMode === "increase" ? <>
            <label className="flex flex-col gap-1 text-sm font-semibold">Increase
              <select className="squire-input" value={asiAmount} onChange={(event) => setAsiAmount(event.target.value as "2" | "1+1")}><option value="2">+2 to one ability</option><option value="1+1">+1 to two different abilities</option></select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">First ability
              <select className="squire-input" value={asiFirst} onChange={(event) => setAsiFirst(event.target.value as AbilityKey)}>{ABILITIES.map((ability) => <option key={ability.key} value={ability.key}>{ability.label} ({character.sheet.abilities[ability.key].score})</option>)}</select>
            </label>
            {asiAmount === "1+1" && <label className="flex flex-col gap-1 text-sm font-semibold">Second ability
              <select className="squire-input" value={asiSecond} onChange={(event) => setAsiSecond(event.target.value as AbilityKey)}>{ABILITIES.filter((ability) => ability.key !== asiFirst).map((ability) => <option key={ability.key} value={ability.key}>{ability.label} ({character.sheet.abilities[ability.key].score})</option>)}</select>
            </label>}
            <p className="text-xs text-muted-foreground">Ability scores cannot exceed 20 through a standard ASI. Bonuses from special features or items can be handled separately.</p>
          </> : <label className="flex flex-col gap-1 text-sm font-semibold">Feat
            <select className="squire-input" value={featName} onChange={(event) => setFeatName(event.target.value)}><option value="">Choose a feat…</option>{featEntries.map((entry) => <option key={entry.id} value={entry.name}>{entry.name}</option>)}<option value="__custom__">Enter a custom feat…</option></select>
            {featName === "__custom__" && <input className="squire-input" value={customFeatName} onChange={(event) => setCustomFeatName(event.target.value)} placeholder="Feat name" />}
            {selectedFeatEntry?.description && <p className="text-sm text-muted-foreground">{selectedFeatEntry.description}</p>}
            {featRequirementMessage && <p className="text-sm font-semibold text-destructive" role="alert">{featRequirementMessage}</p>}
          </label>}
          {asiMode === "feat" && featEntries.length === 0 && <p className="text-sm text-muted-foreground">No catalog feats are available; you can enter a custom feat name.</p>}
        </div>}

        {steps[actualStep] === "Class choices" && levelUpChoiceCategory && <div className="flex flex-col gap-3">
          <div className="border border-border p-3">
            <strong>{levelUpChoiceCategory === "fighting-style" ? "Fighting Style" : levelUpChoiceCategory === "metamagic" ? "Metamagic" : levelUpChoiceCategory === "pact-boon" ? "Pact Boon" : "Eldritch Invocations"}</strong>
            <p className="mt-1 text-sm text-muted-foreground">Choose {levelUpChoiceCount} option{levelUpChoiceCount === 1 ? "" : "s"} for {className} level {newClassLevel}. Choices are checked against your class level and recorded on your character.</p>
          </div>
          <ul className="flex flex-col gap-2">
            {eligibleLevelUpChoices.map((name) => <li key={name} className="border-b border-border py-2">
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={selectedClassChoices.includes(name)} disabled={!selectedClassChoices.includes(name) && selectedClassChoices.length >= levelUpChoiceCount} onChange={(event) => setSelectedClassChoices((current) => event.target.checked ? [...current, name] : current.filter((entry) => entry !== name))} />
                <span><strong>{name}</strong>{levelUpChoiceCategory === "pact-boon" && <span className="block text-muted-foreground">{pactBoonDescription(name)}</span>}{levelUpChoiceCategory === "invocation" && <span className="block text-muted-foreground">{eldritchInvocationDescription(name)}</span>}</span>
              </label>
            </li>)}
          </ul>
          {eligibleLevelUpChoices.length === 0 && <p className="text-sm text-destructive">No eligible options are available. Check the character's recorded prerequisites and existing choices.</p>}
          <p className="text-sm font-semibold" role="status">Selected: {selectedClassChoices.length} / {levelUpChoiceCount}</p>
        </div>}
        {actualStep === steps.indexOf("Features & magic") && <div className="flex flex-col gap-3">
          <div className="border border-border p-3"><strong>Class features</strong>
            {classFeaturesEarned.length || subclassFeaturesEarned.length ? <ul className="mt-2 list-disc pl-5 text-sm">{classFeaturesEarned.map((feature) => <li key={"class-" + feature.name}>{feature.name}</li>)}{subclassFeaturesEarned.map((feature) => <li key={"subclass-" + feature.name}>{feature.name} (subclass)</li>)}</ul> : <p className="text-sm text-muted-foreground">No new level-tagged features are present in this class's catalog entry. Add any missing table-specific or homebrew features in Traits & Abilities.</p>}
          </div>
          <div className="border border-border p-3"><strong>Magic and spell slots</strong><p className="text-sm text-muted-foreground">Spell slots and Pact Magic recalculate automatically from the updated class levels. {spellcastingClass ? "Spell choices for this class are handled in the next step when its rules grant them." : "No spellcasting list is associated with this class."}</p>
            <p className="mt-2 text-sm">Normal slots: {currentSlotInfo.normal.map((value, index) => { const nextValue = nextSlotInfo.normal[index] ?? 0; return value > 0 || nextValue > 0 ? "L" + (index + 1) + " " + value + "→" + nextValue : null; }).filter(Boolean).join(" · ") || "No change"}{currentSlotInfo.pact.max > 0 || nextSlotInfo.pact.max > 0 ? " · Pact Magic: " + currentSlotInfo.pact.max + "→" + nextSlotInfo.pact.max + " (level " + currentSlotInfo.pact.level + "→" + nextSlotInfo.pact.level + ")" : ""}</p>
          </div>
          {isNewClass && <p className="text-sm text-muted-foreground">For a multiclass addition, review the new class's starting proficiencies and multiclass prerequisites with your DM. Squire does not automatically grant class-entry proficiencies at this stage.</p>}
        </div>}

        {steps[actualStep] === "Spell selection" && <div className="flex flex-col gap-3">
          <div className="border border-border p-3 text-sm">
            <strong>{className} · {spellProgress.mode === "prepared" ? "Prepared spells" : spellProgress.mode === "spellbook" ? "Spellbook" : "Spells known"}</strong>
            <p className="mt-1 text-muted-foreground">Class level {newClassLevel}. Highest spell level available: {spellProgress.maxSpellLevel || "None"}.</p>
            {spellProgress.mode === "prepared"
              ? <p className="mt-1">Prepare up to {spellProgress.preparedLimit} leveled spells. Your full class list remains available in Class spell list; this selection marks the spells currently prepared.</p>
              : <p className="mt-1">Choose {requiredSpellCount} new leveled spell{requiredSpellCount === 1 ? "" : "s"} and {newCantripCount} new cantrip{newCantripCount === 1 ? "" : "s"} for this level.</p>}
          </div>
          <input className="squire-input" value={spellSearch} onChange={(event) => setSpellSearch(event.target.value)} placeholder="Search spells…" />
          {spellProgress.mode === "prepared" ? <>
            <p className="text-sm font-semibold">Prepared: {selectedSpellIds.length} / {spellProgress.preparedLimit}</p>
            <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
              {visibleSpells.map((entry) => <li key={entry.id} className="border-b border-border py-2">
                <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={selectedSpellIds.includes(entry.id)} onChange={(event) => setSelectedSpellIds((current) => event.target.checked ? [...current, entry.id] : current.filter((id) => id !== entry.id))} disabled={!selectedSpellIds.includes(entry.id) && selectedSpellIds.length >= spellProgress.preparedLimit} />
                  <span><strong>{entry.name}</strong><span className="ml-2 text-muted-foreground">Level {entry.spell?.level}</span><span className="block text-muted-foreground">{entry.description}</span></span>
                </label>
              </li>)}
            </ul>
            {newCantripCount > 0 && <>
              <p className="text-sm font-semibold">New cantrips: {selectedCantripIds.length} / {newCantripCount}</p>
              <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto">
                {visibleCantrips.map((entry) => <li key={entry.id} className="border-b border-border py-2">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selectedCantripIds.includes(entry.id)} onChange={(event) => setSelectedCantripIds((current) => event.target.checked ? [...current, entry.id] : current.filter((id) => id !== entry.id))} disabled={!selectedCantripIds.includes(entry.id) && selectedCantripIds.length >= newCantripCount} />
                    <span><strong>{entry.name}</strong><span className="ml-2 text-muted-foreground">Cantrip</span></span>
                  </label>
                </li>)}
              </ul>
            </>}
          </> : <>
            {requiredSpellCount > 0 && <>
              <p className="text-sm font-semibold">Leveled spells: {selectedSpellIds.length} / {requiredSpellCount}</p>
              <ul className="flex max-h-56 flex-col gap-2 overflow-y-auto">
                {visibleSpells.map((entry) => <li key={entry.id} className="border-b border-border py-2">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selectedSpellIds.includes(entry.id)} onChange={(event) => setSelectedSpellIds((current) => event.target.checked ? [...current, entry.id] : current.filter((id) => id !== entry.id))} disabled={!selectedSpellIds.includes(entry.id) && selectedSpellIds.length >= requiredSpellCount} />
                    <span><strong>{entry.name}</strong><span className="ml-2 text-muted-foreground">Level {entry.spell?.level}</span></span>
                  </label>
                </li>)}
              </ul>
            </>}
            {newCantripCount > 0 && <>
              <p className="text-sm font-semibold">Cantrips: {selectedCantripIds.length} / {newCantripCount}</p>
              <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto">
                {visibleCantrips.map((entry) => <li key={entry.id} className="border-b border-border py-2">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selectedCantripIds.includes(entry.id)} onChange={(event) => setSelectedCantripIds((current) => event.target.checked ? [...current, entry.id] : current.filter((id) => id !== entry.id))} disabled={!selectedCantripIds.includes(entry.id) && selectedCantripIds.length >= newCantripCount} />
                    <span><strong>{entry.name}</strong><span className="ml-2 text-muted-foreground">Cantrip</span></span>
                  </label>
                </li>)}
              </ul>
            </>}
            {spellProgress.mode === "known" && currentKnownSpells.length > 0 && <label className="flex flex-col gap-1 text-sm font-semibold">Replace one known spell (optional)
              <select className="squire-input" value={replaceSpellId} onChange={(event) => setReplaceSpellId(event.target.value)}><option value="">Keep all current spells</option>{currentKnownSpells.map((spell) => <option key={spell.id} value={spell.id}>{spell.name}</option>)}</select>
            </label>}
          </>}
          {classSpellEntries.length === 0 && <p className="text-sm text-muted-foreground">No spells for this class are available in the current catalog. You can add homebrew spells in Catalog & Homebrew.</p>}
        </div>}

        {actualStep === steps.length - 1 && <div className="flex flex-col gap-2 border border-border p-3 text-sm">
          <strong>Level-up summary</strong>
          <p>{className}: {isNewClass ? "New class level 1" : "Level " + oldClassLevel + " → " + newClassLevel}</p>
          <p>Total character level: {currentTotalLevel} → {nextTotalLevel}</p>
          <p>Hit points gained: {firstCharacterLevel ? computedAverage : hpMethod === "rolled" ? Math.max(1, (hpRoll ?? averageDie(hitDie)) + conMod) : computedAverage}</p>
          {needsSubclass && <p>Subclass: {subclassName}</p>}
          {asiDue && <p>{asiMode === "feat" ? "Feat: " + (featName === "__custom__" ? customFeatName : featName) : "ASI: " + (asiAmount === "2" ? "+2 " + abilityLabel(asiFirst) : "+1 " + abilityLabel(asiFirst) + " and +1 " + abilityLabel(asiSecond))}</p>}
          <p className="text-muted-foreground">XP is unchanged. No XP threshold is required.</p>
          <p className="text-muted-foreground">After confirmation, linked statistics may ask whether to keep manual values or update calculated values.</p>
        </div>}

        <div className="flex flex-wrap justify-between gap-2 pt-2">
          <Button type="button" variant="outline" className="squire-btn" onClick={actualStep === 0 ? close : back} aria-label={actualStep === 0 ? "Cancel level up" : `Go back from ${currentStepName}`}> {actualStep === 0 ? "Cancel" : "Back"} </Button>
          {actualStep < steps.length - 1
            ? <Button type="button" className="squire-btn squire-btn-primary" disabled={!canContinue() || nextTotalLevel > 20 || (actualStep === 1 && !firstCharacterLevel && hpMethod === "rolled" && hpRoll === null)} onClick={advance} aria-label={`Continue from ${currentStepName}`}>Next</Button>
            : <Button type="button" className="squire-btn squire-btn-primary" disabled={nextTotalLevel > 20} onClick={applyLevelUp} aria-label={`Confirm level up to character level ${nextTotalLevel}`}>Confirm Level Up</Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
