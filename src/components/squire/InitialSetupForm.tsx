import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ABILITIES, SKILLS, newCharacter, type AbilityKey, type Character } from "@/lib/character";
import { allEntries, applyInitialSetup, homebrewStore, useHomebrew, type CatalogEntry } from "@/lib/catalog";
import { SUBCLASS_LEVELS } from "@/lib/srd";
import { resizeImage } from "./CharacterForm";
import { TextField } from "./fields";
import { CustomRaceForm, CustomSubraceForm, CustomClassForm, CustomSubclassForm, CustomBackgroundForm } from "./CustomContentForms";
import { AbilityScoreSetup } from "./AbilityScoreSetup";
import { HitPointSetup, type HitPointResult } from "./HitPointSetup";
import { InitialSpellSelection, applyInitialSpellSelection, type InitialSpellSelectionData } from "./InitialSpellSelection";
import { CustomContentManager } from "./CustomContentManager";

const CUSTOM = "custom:";
const ALIGNMENTS = ["Lawful Good", "Neutral Good", "Chaotic Good", "Lawful Neutral", "True Neutral", "Chaotic Neutral", "Lawful Evil", "Neutral Evil", "Chaotic Evil", "Unaligned"];
const of = (catalog: CatalogEntry[], category: string, parent?: string) =>
  catalog.filter((e) => e.category === category && (!parent || e.parent === parent)).map((e) => e.name).sort((a, b) => a.localeCompare(b));
const classSkillChoices = (entry: CatalogEntry | undefined) => {
  const raw = entry?.skillChoices ?? "";
  const match = raw.match(/choose\s+(?:any\s+)?(\d+)/i);
  const count = match ? Number(match[1]) : 0;
  if (!count) return { count: 0, options: [] as string[] };
  const listed = raw.includes(":") ? raw.slice(raw.indexOf(":") + 1).trim() : "";
  const options = listed
    ? listed.split(",").map((label) => SKILLS.find((skill) => skill.label.toLowerCase() === label.trim().toLowerCase())?.key).filter((key): key is string => !!key)
    : SKILLS.map((skill) => skill.key);
  return { count, options };
};
type CustomCategory = "race" | "subrace" | "class" | "subclass" | "background";

function ChoiceField({ label, options, value, onChange, allowEmpty, allowCustom = true, disabled, hint }: {
  label: string; options: string[]; value: string; onChange: (v: string) => void; allowEmpty?: boolean; allowCustom?: boolean; disabled?: boolean; hint?: string | undefined;
}) {
  const isCustom = value.startsWith(CUSTOM);
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{label}</label>
      <select id={id} className="squire-input" value={isCustom ? CUSTOM : value} disabled={disabled} onChange={(e) => onChange(e.target.value === CUSTOM ? `${CUSTOM}` : e.target.value)}>
        {allowEmpty && <option value="">—</option>}
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
        {allowCustom && <option value={CUSTOM}>Custom…</option>}
      </select>
      {isCustom && <p className="text-sm text-muted-foreground">Custom {label.toLowerCase()} selected. Use the “Define custom {label.toLowerCase()}” button below to edit it.</p>}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function InitialSetupForm({ open, onOpenChange, onSubmit, initialValues }: { open: boolean; onOpenChange: (o: boolean) => void; onSubmit: (c: Character) => void; initialValues?: { name?: string; className?: string; race?: string; subrace?: string; level?: number; subclass?: string; classSkills?: string[]; equipmentSelections?: Record<string, string[]>; abilityChoices?: AbilityKey[]; hitPoints?: HitPointResult; spellSelections?: InitialSpellSelectionData[]; background?: string; alignment?: string; abilityScores?: Partial<Record<AbilityKey, number>>; abilityMethod?: "manual" | "rolling" | "pointBuy" | "standardArray"; abilityRollTotals?: number[] } }) {
  const homebrew = useHomebrew();
  const catalog = useMemo(() => allEntries(homebrew), [homebrew]);
  const [srdNoticeAccepted, setSrdNoticeAccepted] = useState(false);
  useEffect(() => {
    if (!open) setSrdNoticeAccepted(false);
  }, [open]);
  const [name, setName] = useState(initialValues?.name ?? "");
  const [image, setImage] = useState("");
  const [race, setRace] = useState(initialValues?.race ?? "");
  const [subrace, setSubrace] = useState(initialValues?.subrace ?? "");
  const [cls, setCls] = useState(initialValues?.className ?? "");
  const [level, setLevel] = useState(String(initialValues?.level ?? 1));
  const [additionalClasses, setAdditionalClasses] = useState<{ name: string; level: string; subclass: string }[]>([]);
  const [classSkills, setClassSkills] = useState<string[]>(initialValues?.classSkills ?? []);
  const [startingEquipmentSelections, setStartingEquipmentSelections] = useState<Record<string, string[]>>(initialValues?.equipmentSelections ?? {});
  const [hitPoints, setHitPoints] = useState<HitPointResult | undefined>(initialValues?.hitPoints);
  const [hitPointsConfirmed, setHitPointsConfirmed] = useState(Boolean(initialValues?.hitPoints));
  const [spellSelections, setSpellSelections] = useState<InitialSpellSelectionData[]>(initialValues?.spellSelections ?? []);
  const [spellSelectionValid, setSpellSelectionValid] = useState(true);
  const [subclass, setSubclass] = useState(initialValues?.subclass ?? "");
  const [background, setBackground] = useState(initialValues?.background ?? "");
  const [alignment, setAlignment] = useState(initialValues?.alignment ?? "");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [abilityScores, setAbilityScores] = useState<Partial<Record<AbilityKey, number>>>(initialValues?.abilityScores ?? {});
  const [abilityChoices, setAbilityChoices] = useState<AbilityKey[]>(initialValues?.abilityChoices ?? []);
  const [abilityMethod, setAbilityMethod] = useState<"manual" | "rolling" | "pointBuy" | "standardArray">(initialValues?.abilityMethod ?? "standardArray");
  const [abilityConfirmed, setAbilityConfirmed] = useState(Boolean(initialValues?.abilityScores && ABILITIES.every((ability) => Number(initialValues.abilityScores?.[ability.key]) > 0)));
  const [customForm, setCustomForm] = useState<CustomCategory | null>(null);
  const [editingCustomEntry, setEditingCustomEntry] = useState<CatalogEntry | undefined>();
  const [classToEdit, setClassToEdit] = useState("");
  const [customManagerOpen, setCustomManagerOpen] = useState(false);
  // Keep the just-saved entries locally so the current form can immediately apply them.
  const [customEntries, setCustomEntries] = useState<Partial<Record<CustomCategory, CatalogEntry>>>({});
  const isCustom = (v: string) => v === "" || v.startsWith(CUSTOM);

  const races = useMemo(() => of(catalog, "race"), [catalog]);
  const classes = useMemo(() => of(catalog, "class"), [catalog]);
  const backgrounds = useMemo(() => of(catalog, "background"), [catalog]);
  const subraces = useMemo(() => (isCustom(race) ? [] : of(catalog, "subrace", race)), [catalog, race]);
  const subclasses = useMemo(() => (isCustom(cls) ? [] : of(catalog, "subclass", cls)), [catalog, cls]);
  const primaryClassEntry = customEntries.class ?? catalog.find((e) => e.category === "class" && e.name === cls);
  const primarySkillChoice = classSkillChoices(primaryClassEntry);
  const startingEquipment = primaryClassEntry?.startingEquipment;
  const primarySkillCount = primarySkillChoice.count;
  const isClassCustom = cls.startsWith(CUSTOM) || primaryClassEntry?.source === "homebrew";
  const subclassLevel = isClassCustom || customEntries.class ? 1 : SUBCLASS_LEVELS[cls] ?? 3;
  const canChooseSubclass = isClassCustom || !!customEntries.class || (Number.parseInt(level, 10) >= subclassLevel && subclasses.length > 0);
  const raceAbilityEntry = race.startsWith(CUSTOM) ? customEntries.race : catalog.find((e) => e.category === "race" && e.name === race);
  const subraceAbilityEntry = subrace.startsWith(CUSTOM) ? customEntries.subrace : catalog.find((e) => e.category === "subrace" && e.name === subrace);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (submitLock.current) return;
    if (!name.trim()) { setError("Please give your character a name."); return; }
    if (!abilityConfirmed) { setError("Please confirm your ability scores before creating the character."); return; }
    if (!cls.trim()) { setError("Please choose a class."); return; }
    if (classSkills.length !== primarySkillCount) { setError("Choose exactly " + primarySkillCount + " class skill proficiencies."); return; }
    if (startingEquipment?.choices.some((choice) => { const selected = startingEquipmentSelections[choice.id] ?? []; if (choice.options) { const option = choice.options.find((candidate) => candidate.label === selected[0]); return !option || (!!option.pickFrom && selected.slice(1).filter(Boolean).length !== (option.pickCount ?? 1)); } return !!choice.pickFrom && selected.filter(Boolean).length !== (choice.pickCount ?? 1); })) { setError("Please complete every starting equipment choice."); return; }
    if (additionalClasses.some((entry) => !entry.name.trim()) || Number(level) + additionalClasses.reduce((sum, entry) => sum + Number(entry.level), 0) > 20) { setError("Complete each additional class and keep the total character level at 20 or below."); return; }
    if (!hitPointsConfirmed || !hitPoints) { setError("Please confirm your hit points before creating the character."); return; }
    if (!spellSelectionValid) { setError("Please complete your spell selections before creating the character."); return; }

    // Let React paint the pending state before building and saving the character.
    submitLock.current = true;
    setIsSubmitting(true);
    setError("");
    requestAnimationFrame(() => {
      try {
        const base = newCharacter({ name: name.trim(), image });
        const character = applyInitialSetup(base, {
          name: name.trim(),
          race,
          subrace: isCustom(race) ? "" : subrace,
          className: cls,
          classLevel: level,
          additionalClasses: additionalClasses.map((entry) => ({ ...entry, entry: catalog.find((e) => e.category === "class" && e.name === entry.name), subclassEntry: catalog.find((e) => e.category === "subclass" && e.name === entry.subclass) })),
          classSkills,
          startingEquipmentSelections,
          hitPoints,
          subclass: canChooseSubclass ? subclass : "",
          background,
          alignment,
          raceEntry: customEntries.race,
          subraceEntry: customEntries.subrace,
          classEntry: customEntries.class,
          subclassEntry: customEntries.subclass,
          abilityScores,
          abilityChoices,
          abilityMethod,
        });
        const characterWithSpells = applyInitialSpellSelection(character, spellSelections);
        onSubmit(characterWithSpells);
        onOpenChange(false);
      } catch (cause) {
        console.error("Unable to create character:", cause);
        setError("The character could not be created. Please try again.");
        submitLock.current = false;
        setIsSubmitting(false);
      }
    });
  };

  const openCustom = (cat: CustomCategory, existing?: CatalogEntry) => {
    setEditingCustomEntry(existing);
    // Entering the editor marks the category as custom so the value reflects the editor's result.
    if (cat === "race") setRace(CUSTOM);
    if (cat === "subrace") setSubrace(CUSTOM);
    if (cat === "class") { setCls(CUSTOM); setSubclass(""); setClassSkills([]); }
    if (cat === "subclass") setSubclass(CUSTOM);
    if (cat === "background") setBackground(CUSTOM);
    if (cat === "class" && existing) setCls(existing.name);
    setCustomForm(cat);
  };
  const customSaved = (entry: CatalogEntry | undefined, cat: CustomCategory) => {
    if (!entry) return;
    const saved = homebrewStore.upsert({ ...entry, category: cat });
    setCustomEntries((m) => ({ ...m, [cat]: saved }));
    if (cat === "class") setCls(saved.name);
    setEditingCustomEntry(undefined);
    setCustomForm(null);
  };

  const requestCloseCustom = () => {
    const confirmed = window.confirm("Discard this customisation and return to character creation? Any unsaved changes will be lost.");
    if (!confirmed) return;
    setCustomForm(null);
    setEditingCustomEntry(undefined);
  };
  const customDialogProps = {
    onOpenChange: (next: boolean) => { if (!next) requestCloseCustom(); },
  };
  const customDialogContentProps = {
    onInteractOutside: (event: { preventDefault: () => void }) => { event.preventDefault(); requestCloseCustom(); },
    onEscapeKeyDown: (event: { preventDefault: () => void }) => { event.preventDefault(); requestCloseCustom(); },
  };
  const parentRaces = useMemo(() => [...races, ...customEntries.race?.name ? [customEntries.race.name] : []], [races, customEntries.race]);
  const parentClasses = useMemo(() => [...classes, ...customEntries.class?.name ? [customEntries.class.name] : []], [classes, customEntries.class]);
  const handleSpellSelectionChange = useCallback((selections: InitialSpellSelectionData[], valid: boolean) => {
    setSpellSelections(selections);
    setSpellSelectionValid(valid);
  }, []);
  const spellClassChoices = useMemo(() => [
    { className: primaryClassEntry?.name ?? cls.replace(CUSTOM, ""), level: Number(level), spellcasting: primaryClassEntry?.spellcasting },
    ...additionalClasses.filter((entry) => entry.name).map((entry) => {
      const catalogClass = catalog.find((item) => item.category === "class" && item.name === entry.name);
      return { className: entry.name, level: Number(entry.level), spellcasting: catalogClass?.spellcasting };
    }),
  ], [primaryClassEntry, cls, level, additionalClasses]);
  const finalAbilityScores = useMemo(() => Object.fromEntries(ABILITIES.map((ability) => [
    ability.key,
    (abilityScores[ability.key] ?? 10) +
    (raceAbilityEntry?.abilityBonuses?.[ability.key] ?? 0) +
    (subraceAbilityEntry?.abilityBonuses?.[ability.key] ?? 0) +
    (abilityChoices.includes(ability.key) ? (raceAbilityEntry?.abilityBonusChoices?.amount ?? subraceAbilityEntry?.abilityBonusChoices?.amount ?? 0) : 0),
  ])) as Record<AbilityKey, number>, [abilityScores, raceAbilityEntry, subraceAbilityEntry, abilityChoices]);
  const spellSelectionKey = spellClassChoices.map((entry) => entry.className + ":" + entry.level).join("|") + ":" + ABILITIES.map((ability) => finalAbilityScores[ability.key]).join(",");

  if (customForm === "race") {
    return <Dialog open {...customDialogProps}><DialogContent {...customDialogContentProps} className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
      <DialogHeader><DialogTitle className="font-display text-3xl">Define custom race</DialogTitle><DialogDescription>All fields are optional except the name. This custom option is saved in your shared catalog and can be reused with other characters.</DialogDescription></DialogHeader>
      <CustomRaceForm onCancel={requestCloseCustom} onSave={(e) => customSaved(e, "race")} />
    </DialogContent></Dialog>;
  }
  if (customForm === "subrace") {
    return <Dialog open {...customDialogProps}><DialogContent {...customDialogContentProps} className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
      <DialogHeader><DialogTitle className="font-display text-3xl">Define custom subrace</DialogTitle><DialogDescription>All fields are optional except the name. It complements the chosen race; both sets of benefits coexist.</DialogDescription></DialogHeader>
      <CustomSubraceForm parentRaces={parentRaces} onCancel={requestCloseCustom} onSave={(e) => customSaved(e, "subrace")} />
    </DialogContent></Dialog>;
  }
  if (customForm === "class") {
    return <Dialog open {...customDialogProps}><DialogContent {...customDialogContentProps} className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
      <DialogHeader><DialogTitle className="font-display text-3xl">Define custom class</DialogTitle><DialogDescription>All fields are optional except the name. Configure progression, spellcasting and multiclassing as needed.</DialogDescription></DialogHeader>
      <CustomClassForm initialEntry={editingCustomEntry} onCancel={requestCloseCustom} onSave={(e) => customSaved(e, "class")} />
    </DialogContent></Dialog>;
  }
  if (customForm === "subclass") {
    return <Dialog open {...customDialogProps}><DialogContent {...customDialogContentProps} className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
      <DialogHeader><DialogTitle className="font-display text-3xl">Define custom subclass</DialogTitle><DialogDescription>All fields are optional except the name. It complements the chosen class.</DialogDescription></DialogHeader>
      <CustomSubclassForm parentClasses={parentClasses} onCancel={requestCloseCustom} onSave={(e) => customSaved(e, "subclass")} />
    </DialogContent></Dialog>;
  }
  if (customForm === "background") {
    return <Dialog open {...customDialogProps}><DialogContent {...customDialogContentProps} className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
      <DialogHeader><DialogTitle className="font-display text-3xl">Define custom background</DialogTitle><DialogDescription>All fields are optional except the name.</DialogDescription></DialogHeader>
      <CustomBackgroundForm onCancel={requestCloseCustom} onSave={(e) => customSaved(e, "background")} />
    </DialogContent></Dialog>;
  }

  const editorButton = (cat: CustomCategory, label: string, enabled = true) => (
    <button type="button" className="squire-btn self-start" disabled={!enabled} onClick={() => openCustom(cat)}>
      Define custom {label}
    </button>
  );

  return (
    <>
    <CustomContentManager open={customManagerOpen} onOpenChange={setCustomManagerOpen} />
    <Dialog open={open && !srdNoticeAccepted} onOpenChange={(next) => { if (!next) onOpenChange(false); }}>
      <DialogContent onInteractOutside={(event) => event.preventDefault()} onEscapeKeyDown={(event) => event.preventDefault()} className="w-[calc(100vw-2rem)] max-w-2xl rounded-none border-4 border-foreground p-6 sm:p-8">
        <DialogHeader>
          <DialogTitle className="font-display text-4xl sm:text-5xl leading-tight">Antes de crear tu personaje</DialogTitle>
          <DialogDescription className="text-2xl sm:text-3xl font-medium leading-relaxed">
            Las opciones incluidas son las del D&amp;D 5e SRD. ¿No encuentras una raza, clase u otra opción? Puedes crearla como <strong>Custom</strong>. Se guardará para reutilizarla con otros personajes.
          </DialogDescription>
        </DialogHeader>
        <button type="button" className="squire-btn squire-btn-primary min-h-16 justify-center text-xl sm:text-2xl" onClick={() => setSrdNoticeAccepted(true)}>Lo entiendo</button>
      </DialogContent>
    </Dialog>
    <Dialog open={open && srdNoticeAccepted} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">New character</DialogTitle>
          <DialogDescription>Set up your character's identity. You can change everything later on the character sheet.</DialogDescription>
        </DialogHeader>
        <button type="button" className="squire-btn self-start" onClick={() => setCustomManagerOpen(true)}>Manage saved custom content</button>
        <form
          onSubmit={submit}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.defaultPrevented) return;
            const target = event.target;
            if (!(target instanceof HTMLElement) || !target.matches("input, select")) return;
            if (target instanceof HTMLInputElement && ["file", "checkbox", "radio", "submit", "button"].includes(target.type)) return;
            event.preventDefault();
            const fields = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
              'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), select, textarea, button[type="button"]'
            )).filter((field) => !field.hasAttribute("disabled") && field.getClientRects().length > 0);
            const currentIndex = fields.indexOf(target);
            const next = currentIndex >= 0 ? fields.slice(currentIndex + 1).find((field) => !field.closest("[data-radix-popper-content-wrapper]")) : undefined;
            next?.focus();
          }}
          className="flex flex-col gap-4"
          noValidate
        >
          <TextField label="Character name" value={name} onChange={(v) => { setName(v); setError(""); }} />
          {error && <p role="alert" className="font-semibold text-destructive">⚠ {error}</p>}

          <div className="flex flex-col gap-2">
            <ChoiceField label="Race" options={races} value={race} onChange={(v) => { setRace(v); setSubrace(""); setAbilityConfirmed(false); setHitPoints(undefined); setHitPointsConfirmed(false); }} allowEmpty />
            {editorButton("race", "race")}
          </div>
          {!isCustom(race) && subraces.length > 0 && (
            <div className="flex flex-col gap-2">
              <ChoiceField label="Subrace" options={subraces} value={subrace} onChange={(v) => { setSubrace(v); setAbilityConfirmed(false); setHitPoints(undefined); setHitPointsConfirmed(false); }} allowEmpty />
              {editorButton("subrace", "subrace")}
            </div>
          )}
          {!isCustom(race) && subraces.length === 0 && race !== "" && (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">{race} has no subraces.</p>
              {editorButton("subrace", "subrace")}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <ChoiceField label="Class" options={classes} value={cls} onChange={(v) => { setCls(v); setSubclass(""); setClassSkills([]); setStartingEquipmentSelections({}); setHitPoints(undefined); setHitPointsConfirmed(false); setSpellSelections([]); setSpellSelectionValid(false); }} allowEmpty />
            {editorButton("class", "class")}
            {catalog.some((entry) => entry.category === "class" && entry.source === "homebrew") && (
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-0 flex-1">
                  <label className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Edit a saved custom class</label>
                  <select className="squire-input" value={classToEdit} onChange={(event) => setClassToEdit(event.target.value)}>
                    <option value="">Choose a custom class…</option>
                    {catalog.filter((entry) => entry.category === "class" && entry.source === "homebrew").map((entry) => (
                      <option key={entry.id} value={entry.id}>{entry.name}</option>
                    ))}
                  </select>
                </div>
                <button type="button" className="squire-btn" disabled={!classToEdit} onClick={() => {
                  const existing = catalog.find((entry) => entry.id === classToEdit);
                  if (existing) openCustom("class", existing);
                }}>Edit selected class</button>
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Class level</label>
            <select className="squire-input" value={level} onChange={(e) => { setLevel(e.target.value); setHitPoints(undefined); setHitPointsConfirmed(false); setSpellSelections([]); setSpellSelectionValid(false); }}>
              {Array.from({ length: Math.max(1, 20 - additionalClasses.reduce((sum, item) => sum + Number(item.level || 0), 0)) }, (_, i) => String(i + 1)).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>

          {cls !== "" && canChooseSubclass && (
            <div className="flex flex-col gap-2">
              <ChoiceField
                label={`Subclass (from level ${subclassLevel})`}
                options={cls.startsWith(CUSTOM) ? [] : subclasses}
                value={subclass} onChange={setSubclass} allowEmpty hint={cls.startsWith(CUSTOM) ? undefined : `Available at level ${subclassLevel}.`}
              />
              {editorButton("subclass", "subclass")}
            </div>
          )}
          {cls !== "" && !canChooseSubclass && !cls.startsWith(CUSTOM) && (
            <p className="text-sm text-muted-foreground">{cls} chooses a subclass at level {subclassLevel}.</p>
          )}

          <div className="flex flex-col gap-3 border border-border p-3">
            <div><strong>Multiclass</strong><p className="text-sm text-muted-foreground">Add another class and choose how many levels it contributes. Total character level cannot exceed 20.</p></div>
            {additionalClasses.map((entry, index) => <div key={index} className="flex flex-col gap-2 border-t border-border pt-3">
              <ChoiceField label={`Additional class ${index + 1}`} options={classes.filter((name) => name !== cls && !additionalClasses.some((other, i) => i !== index && other.name === name))} value={entry.name} onChange={(value) => { setAdditionalClasses((items) => items.map((item, i) => i === index ? { ...item, name: value, subclass: "" } : item)); setHitPoints(undefined); setHitPointsConfirmed(false); setSpellSelections([]); setSpellSelectionValid(false); }} allowEmpty />
              {entry.name && Number(entry.level) >= (catalog.find((item) => item.category === "class" && item.name === entry.name)?.source === "homebrew" ? 1 : SUBCLASS_LEVELS[entry.name] ?? 99) && (
                <div className="flex min-w-0 flex-col gap-1">
                  <label className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{entry.name} subclass (from level {SUBCLASS_LEVELS[entry.name]})</label>
                  <select className="squire-input" value={entry.subclass} onChange={(event) => setAdditionalClasses((items) => items.map((item, i) => i === index ? { ...item, subclass: event.target.value } : item))}>
                    <option value="">—</option>
                    {of(catalog, "subclass", entry.name).map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </div>
              )}
              {entry.name && Number(entry.level) < (catalog.find((item) => item.category === "class" && item.name === entry.name)?.source === "homebrew" ? 1 : SUBCLASS_LEVELS[entry.name] ?? 99) && (
                <p className="text-sm text-muted-foreground">{entry.name} chooses a subclass at level {SUBCLASS_LEVELS[entry.name] ?? "—"}.</p>
              )}
              <label className="flex flex-col gap-1 text-sm font-semibold">Class levels
                <select className="squire-input" value={entry.level} onChange={(e) => { setAdditionalClasses((items) => items.map((item, i) => i === index ? { ...item, level: e.target.value } : item)); setHitPoints(undefined); setHitPointsConfirmed(false); setSpellSelections([]); setSpellSelectionValid(false); }}>
                  {Array.from({ length: Math.max(1, 20 - Number(level) - additionalClasses.reduce((sum, item, i) => sum + (i === index ? 0 : Number(item.level)), 0)) }, (_, i) => String(i + 1)).map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <button type="button" className="squire-btn self-start" onClick={() => { setAdditionalClasses((items) => items.filter((_, i) => i !== index)); setHitPoints(undefined); setHitPointsConfirmed(false); setSpellSelections([]); setSpellSelectionValid(false); }}>Remove class</button>
            </div>)}
            <button type="button" className="squire-btn self-start" disabled={Number(level) + additionalClasses.reduce((sum, item) => sum + Number(item.level), 0) >= 20 || classes.filter((name) => name !== cls && !additionalClasses.some((item) => item.name === name)).length === 0}
              onClick={() => { setAdditionalClasses((items) => [...items, { name: "", level: "1", subclass: "" }]); setHitPoints(undefined); setHitPointsConfirmed(false); setSpellSelections([]); setSpellSelectionValid(false); }}>Add another class</button>
            <p className="text-sm font-semibold">Total character level: {Number(level) + additionalClasses.reduce((sum, item) => sum + Number(item.level || 0), 0)}</p>
          </div>

          {startingEquipment && (
            <fieldset className="flex flex-col gap-3 border border-border p-3">
              <legend className="px-1 font-semibold">Starting equipment</legend>
              <p className="text-sm text-muted-foreground">Choose the equipment granted by your starting class. Items will be added to your Backpack when the character is created. Additional multiclass levels do not grant another class's starting equipment.</p>
              {startingEquipment.fixed.length > 0 && (
                <div>
                  <p className="text-sm font-semibold">Always included</p>
                  <ul className="list-disc pl-5 text-sm">
                    {startingEquipment.fixed.map((item, index) => <li key={index}>{item.quantity && item.quantity > 1 ? item.quantity + " × " : ""}{item.name}</li>)}
                  </ul>
                </div>
              )}
              {startingEquipment.choices.map((choice) => {
                const selected = startingEquipmentSelections[choice.id] ?? [];
                const selectedOption = choice.options?.find((option) => option.label === selected[0]);
                const updateSelection = (next: string[]) => setStartingEquipmentSelections((current) => ({ ...current, [choice.id]: next }));
                const pickFrom = selectedOption?.pickFrom ?? choice.pickFrom;
                const pickCount = selectedOption?.pickCount ?? choice.pickCount ?? 1;
                return (
                  <div key={choice.id} className="flex flex-col gap-2 border-t border-border pt-3">
                    {choice.options ? (
                      <ChoiceField label={choice.prompt} options={choice.options.map((option) => option.label)} value={selected[0] ?? ""} onChange={(value) => updateSelection([value])} allowEmpty allowCustom={false} />
                    ) : <p className="font-semibold">{choice.prompt}</p>}
                    {pickFrom && Array.from({ length: pickCount }, (_, index) => {
                      const offset = choice.options ? 1 : 0;
                      const currentValue = selected[index + offset] ?? "";
                      const options = pickFrom;
                      return <ChoiceField key={index} label={pickCount > 1 ? "Weapon " + (index + 1) : "Choose weapon"} options={options} value={currentValue} onChange={(value) => { const next = [...selected]; next[index + offset] = value; updateSelection(next); }} allowEmpty allowCustom={false} />;
                    })}
                    {selectedOption?.items.length ? <p className="text-sm text-muted-foreground">Included: {selectedOption.items.map((item) => (item.quantity && item.quantity > 1 ? item.quantity + " × " : "") + item.name).join(", ")}</p> : null}
                  </div>
                );
              })}
            </fieldset>
          )}
          {cls !== "" && primarySkillCount > 0 && (
            <div className="flex flex-col gap-2 border border-border p-3">
              <strong>Class skill proficiencies</strong>
              <p className="text-sm text-muted-foreground">Choose exactly {primarySkillCount} skills from the options granted by your starting class. Additional multiclass levels do not grant another class skill choice under the 2014 rules.</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {primarySkillChoice.options.map((key) => {
                  const skill = SKILLS.find((item) => item.key === key)!;
                  const checked = classSkills.includes(key);
                  return <label key={key} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={checked} disabled={!checked && classSkills.length >= primarySkillCount} onChange={(event) => setClassSkills((current) => event.target.checked ? [...current, key] : current.filter((item) => item !== key))} />
                    {skill.label}
                  </label>;
                })}
              </div>
              <p className="text-sm font-semibold">{classSkills.length} / {primarySkillCount} selected</p>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <ChoiceField label="Background" options={backgrounds} value={background} onChange={setBackground} allowEmpty />
            {editorButton("background", "background")}
          </div>
          <ChoiceField label="Alignment" options={ALIGNMENTS} value={alignment} onChange={setAlignment} allowEmpty />

          <div className="flex flex-col gap-2">
            <label htmlFor="isf-image" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Character photograph (optional)</label>
            <input id="isf-image" type="file" accept="image/*" className="squire-input"
              onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImage(await resizeImage(f)); }} />
            {image && (
              <div className="flex items-center gap-3">
                <img src={image} alt="Selected character photograph" className="size-20 border border-foreground object-cover" />
                <button type="button" className="squire-btn" onClick={() => setImage("")}>Remove photograph</button>
              </div>
            )}
          </div>

          <AbilityScoreSetup
            fixedBonuses={Object.fromEntries(ABILITIES.map((a) => [a.key,
              (raceAbilityEntry?.abilityBonuses?.[a.key] ?? 0) +
              (subraceAbilityEntry?.abilityBonuses?.[a.key] ?? 0)
            ])) as Partial<Record<AbilityKey, number>>}
            choiceBonus={raceAbilityEntry?.abilityBonusChoices ?? subraceAbilityEntry?.abilityBonusChoices}
            initialBase={initialValues?.abilityScores}
            initialMethod={initialValues?.abilityMethod}
            initialRollTotals={initialValues?.abilityRollTotals}
            initialChoices={initialValues?.abilityChoices}
            onChange={(base, choices, method, confirmed) => {
              setAbilityScores(base); setAbilityChoices(choices); setAbilityMethod(method);
              setAbilityConfirmed(!!confirmed);
              if (!confirmed) { setHitPoints(undefined); setHitPointsConfirmed(false); setSpellSelections([]); setSpellSelectionValid(false); }
            }}
          />

          {abilityConfirmed && cls && (() => {
            const primaryEntry = customEntries.class ?? catalog.find((e) => e.category === "class" && e.name === cls);
            const allClasses = [
              { className: primaryEntry?.name ?? cls.replace(CUSTOM, ""), level: Number(level), hitDie: primaryEntry?.hitDie ?? "d8" },
              ...additionalClasses.filter((entry) => entry.name).map((entry) => {
                const catalogEntry = catalog.find((e) => e.category === "class" && e.name === entry.name);
                return { className: entry.name, level: Number(entry.level), hitDie: catalogEntry?.hitDie ?? "d8" };
              }),
            ];
            const fixedCon = (raceAbilityEntry?.abilityBonuses?.con ?? 0) + (subraceAbilityEntry?.abilityBonuses?.con ?? 0);
            const choiceCon = abilityChoices.includes("con") ? (raceAbilityEntry?.abilityBonusChoices?.amount ?? subraceAbilityEntry?.abilityBonusChoices?.amount ?? 0) : 0;
            const constitutionScore = (abilityScores.con ?? 10) + fixedCon + choiceCon;
            return <HitPointSetup key={allClasses.map((entry) => entry.className + entry.level + entry.hitDie).join("|") + `:${constitutionScore}`} classes={allClasses} constitutionScore={constitutionScore} initialValue={hitPoints}
              onChange={(value, confirmed) => { setHitPoints(value); setHitPointsConfirmed(confirmed); }} />;
          })()}

          {abilityConfirmed && cls && <InitialSpellSelection key={spellSelectionKey} classes={spellClassChoices} abilityScores={finalAbilityScores} initialSelections={initialValues?.spellSelections} onChange={handleSpellSelectionChange} />}

          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" className="squire-btn squire-btn-primary" disabled={!abilityConfirmed || !hitPointsConfirmed || !spellSelectionValid || isSubmitting}>{isSubmitting ? "Creating character…" : "Create character"}</button>
            <button type="button" className="squire-btn" onClick={() => onOpenChange(false)}>Cancel</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
    </>
  );
}
