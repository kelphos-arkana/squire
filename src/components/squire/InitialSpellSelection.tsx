import { useEffect, useMemo, useState } from "react";
import { ABILITIES, uid, type AbilityKey, type Character, type Spell } from "@/lib/character";
import { allEntries, homebrewStore } from "@/lib/catalog";
import { getSpellcastingProgress } from "@/lib/spell-progression";
import { abilityModifier } from "@/lib/statistics";
import { synchronizeSpellSlots } from "@/lib/spell-slots";

type ClassChoice = { className: string; level: number; spellcasting?: AbilityKey };
export type InitialSpellSelectionData = { className: string; mode: "known" | "prepared" | "spellbook"; spellIds: string[]; cantripIds: string[]; preparedIds: string[] };
type Props = { classes: ClassChoice[]; abilityScores: Record<AbilityKey, number>; initialSelections?: InitialSpellSelectionData[]; onChange: (selections: InitialSpellSelectionData[], valid: boolean) => void };

const number = (value: string | undefined, fallback = 0) => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export function InitialSpellSelection({ classes, abilityScores, onChange, initialSelections }: Props) {
  const catalog = useMemo(() => allEntries(homebrewStore.list()).filter((entry) => entry.category === "spell"), []);
  const casterData = useMemo(() => classes.map((cls) => {
    const ability = cls.spellcasting ?? getSpellcastingProgress(cls.className, cls.level, 0).ability;
    const modifier = abilityModifier(abilityScores[ability] ?? 10);
    const progress = getSpellcastingProgress(cls.className, cls.level, modifier);
    return { ...cls, ability, progress };
  }).filter((cls) => cls.progress.mode !== "none"), [classes, abilityScores]);
  const [search, setSearch] = useState("");
  const [expandedSpellId, setExpandedSpellId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Record<string, { spellIds: string[]; cantripIds: string[]; preparedIds: string[] }>>(() => Object.fromEntries((initialSelections ?? []).map((item) => [item.className, { spellIds: item.spellIds, cantripIds: item.cantripIds, preparedIds: item.preparedIds }])));
  const selections: InitialSpellSelectionData[] = useMemo(() => casterData.map((cls) => ({
    className: cls.className,
    mode: cls.progress.mode === "none" ? "known" : cls.progress.mode,
    spellIds: selected[cls.className]?.spellIds ?? [],
    cantripIds: selected[cls.className]?.cantripIds ?? [],
    preparedIds: selected[cls.className]?.preparedIds ?? [],
  })), [casterData, selected]);
  const valid = useMemo(() => casterData.every((cls) => {
    const choice = selected[cls.className] ?? { spellIds: [], cantripIds: [], preparedIds: [] };
    const p = cls.progress;
    if (p.mode === "known") return choice.spellIds.length === p.spellsKnown && choice.cantripIds.length === p.cantrips;
    if (p.mode === "spellbook") return choice.spellIds.length === 6 + Math.max(0, cls.level - 1) * 2 && choice.cantripIds.length === p.cantrips && choice.preparedIds.length <= p.preparedLimit && choice.preparedIds.every((id) => choice.spellIds.includes(id));
    if (p.mode === "prepared") return choice.spellIds.length <= p.preparedLimit && choice.cantripIds.length === p.cantrips;
    return true;
  }), [casterData, selected]);

  const update = (className: string, key: "spellIds" | "cantripIds" | "preparedIds", ids: string[]) => {
    setSelected((current) => {
      const next = { ...current, [className]: { spellIds: [], cantripIds: [], preparedIds: [], ...current[className], [key]: ids } };

      return next;
    });
  };

  const renderSpellInfo = (entry: typeof catalog[number]) => {
    const expanded = expandedSpellId === entry.id;
    const panelId = `spell-info-${entry.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          className="min-h-10 shrink-0 border border-border px-3 text-xs font-semibold hover:bg-accent"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpandedSpellId(expanded ? null : entry.id)}
        >
          {expanded ? "Hide information" : "ⓘ Spell information"}
        </button>
        {expanded && (
          <div id={panelId} className="w-full border border-border bg-muted/30 p-3 text-sm" aria-label={`${entry.name} spell information`}>
            <strong className="block text-base">{entry.name}</strong>
            <p className="mt-2 whitespace-pre-line">{entry.description || "No description is available for this spell."}</p>
            {!!entry.details?.length && (
              <dl className="mt-3 grid gap-2">
                {entry.details.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[minmax(6rem,auto)_1fr] gap-2 border-t border-border pt-2">
                    <dt className="font-semibold">{label}</dt>
                    <dd className="whitespace-pre-line">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}
      </div>
    );
  };

  useEffect(() => {
    onChange(selections, valid);
  }, [selections, valid, onChange]);

  if (!casterData.length) return null;

  const filtered = (cls: typeof casterData[number], level: number) => catalog.filter((entry) =>
    Number(entry.spell?.level ?? 0) === level &&
    (entry.spell?.classes?.some((name) => name.toLowerCase() === cls.className.toLowerCase()) || (entry.source === "homebrew" && (entry.parent ?? "").toLowerCase() === cls.className.toLowerCase())) &&
    (!search.trim() || entry.name.toLowerCase().includes(search.trim().toLowerCase())),
  ).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section className="flex flex-col gap-4 border border-border p-3">
      <div>
        <h3 className="font-display text-xl font-bold">Spell selection</h3>
        <p className="text-sm text-muted-foreground">Choose the spells your character starts with. Choices follow each class's level and spellcasting ability.</p>
      </div>
      <label className="flex flex-col gap-1 text-sm font-semibold">Find a spell
        <input className="squire-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search spells…" />
      </label>
      {casterData.map((cls) => {
        const p = cls.progress;
        const choice = selected[cls.className] ?? { spellIds: [], cantripIds: [], preparedIds: [] };
        const mainOptions = Array.from({ length: Math.max(0, p.maxSpellLevel) }, (_, index) => index + 1).flatMap((level) => filtered(cls, level));
        const cantripOptions = filtered(cls, 0);
        const requiredBookCount = 6 + Math.max(0, cls.level - 1) * 2;
        const mainLimit = p.mode === "known" ? p.spellsKnown : p.mode === "spellbook" ? requiredBookCount : p.preparedLimit;
        const mainLabel = p.mode === "known" ? "Known spells" : p.mode === "spellbook" ? "Spellbook spells" : "Prepared spells";
        return (
          <div key={cls.className} className="flex flex-col gap-3 border-t border-border pt-3">
            <div>
              <strong>{cls.className} · Level {cls.level}</strong>
              <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-muted-foreground">{mainLabel}: {choice.spellIds.length}/{mainLimit}. Cantrips: {choice.cantripIds.length}/{p.cantrips}.{p.mode === "spellbook" ? ` Prepared from book: ${choice.preparedIds.length}/${p.preparedLimit}.` : ""}</p>
            </div>
            {p.mode === "prepared" && <p className="text-sm text-muted-foreground">Choose up to {p.preparedLimit} spells to prepare. Your full class list remains available later.</p>}
            <div className="flex flex-col gap-1">
              <strong className="text-sm">{mainLabel}</strong>
              {mainOptions.length === 0 && <p className="text-sm text-muted-foreground">No matching spells are available for this class and level.</p>}
              {mainOptions.map((entry) => {
                const checked = choice.spellIds.includes(entry.id);
                const disabled = !checked && choice.spellIds.length >= mainLimit;
                return <div key={entry.id} className="flex flex-col gap-2 border-b border-border py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <input id={`spell-choice-${entry.id}`} type="checkbox" checked={checked} disabled={disabled} onChange={(event) => update(cls.className, "spellIds", event.target.checked ? [...choice.spellIds, entry.id] : choice.spellIds.filter((id) => id !== entry.id))} />
                    <label htmlFor={`spell-choice-${entry.id}`} className="min-w-0 flex-1 cursor-pointer"><strong>{entry.name}</strong><span className="ml-2 text-muted-foreground">Level {entry.spell?.level}</span></label>
                    {renderSpellInfo(entry)}
                  </div>
                </div>;
              })}
            </div>
            {p.mode === "spellbook" && choice.spellIds.length > 0 && (
              <div className="flex flex-col gap-1">
                <strong className="text-sm">Prepare from your spellbook</strong>
                {catalog.filter((entry) => choice.spellIds.includes(entry.id) && Number(entry.spell?.level ?? 0) > 0).map((entry) => {
                  const checked = choice.preparedIds.includes(entry.id);
                  const disabled = !checked && choice.preparedIds.length >= p.preparedLimit;
                  return <div key={entry.id} className="flex flex-col gap-2 border-b border-border py-2 text-sm">
                    <div className="flex items-center gap-2">
                      <input id={`prepared-spell-${entry.id}`} type="checkbox" checked={checked} disabled={disabled} onChange={(event) => update(cls.className, "preparedIds", event.target.checked ? [...choice.preparedIds, entry.id] : choice.preparedIds.filter((id) => id !== entry.id))} />
                      <label htmlFor={`prepared-spell-${entry.id}`} className="min-w-0 flex-1 cursor-pointer">{entry.name}</label>
                      {renderSpellInfo(entry)}
                    </div>
                  </div>;
                })}
              </div>
            )}
            {p.cantrips > 0 && <div className="flex flex-col gap-1">
              <strong className="text-sm">Cantrips</strong>
              {cantripOptions.map((entry) => {
                const checked = choice.cantripIds.includes(entry.id);
                const disabled = !checked && choice.cantripIds.length >= p.cantrips;
                return <div key={entry.id} className="flex flex-col gap-2 border-b border-border py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <input id={`cantrip-choice-${entry.id}`} type="checkbox" checked={checked} disabled={disabled} onChange={(event) => update(cls.className, "cantripIds", event.target.checked ? [...choice.cantripIds, entry.id] : choice.cantripIds.filter((id) => id !== entry.id))} />
                    <label htmlFor={`cantrip-choice-${entry.id}`} className="min-w-0 flex-1 cursor-pointer">{entry.name}</label>
                    {renderSpellInfo(entry)}
                  </div>
                </div>;
              })}
            </div>}
            {p.mode === "none" && <p className="text-sm text-muted-foreground">This class has no spell choices at this level.</p>}
          </div>
        );
      })}
      {!valid && <p role="alert" className="text-sm font-semibold text-destructive">Complete the required spell and cantrip choices before creating the character.</p>}
      <p className="text-xs text-muted-foreground">You can change prepared spells and add other eligible spells later from the Magic section.</p>
    </section>
  );
}

export function applyInitialSpellSelection(character: Character, selections: InitialSpellSelectionData[]): Character {
  let levels = character.sheet.spellLevels.map((level) => ({ ...level, spells: [...level.spells] }));
  let spellLists = [...character.sheet.spellLists];
  const links = { ...(character.statistics?.links ?? {}) };
  const hasStatistics = Boolean(character.statistics);
  const catalog = allEntries(homebrewStore.list()).filter((entry) => entry.category === "spell");
  for (const selection of selections) {
    const cls = character.classes.find((entry) => entry.name.toLowerCase() === selection.className.toLowerCase());
    if (!cls) continue;
    const classCatalog = allEntries(homebrewStore.list()).find((entry) => entry.category === "class" && entry.name.toLowerCase() === selection.className.toLowerCase());
    const progress = getSpellcastingProgress(selection.className, Number(cls?.level ?? 1), 0);
    const abilityKey = classCatalog?.spellcasting ?? progress.ability;
    const ability = ABILITIES.find((item) => item.key === abilityKey);
    const existingList = spellLists.find((list) => list.className.toLowerCase() === selection.className.toLowerCase());
    const listId = existingList?.id ?? uid();
    if (!existingList) spellLists.push({ id: listId, className: selection.className, ability: ability?.label ?? "", abilityKey, saveDC: "", attackBonus: "", ...(cls?.origin ? { origin: cls.origin } : {}) });
    const chosenIds = [...selection.spellIds, ...selection.cantripIds];
    for (const entry of catalog.filter((item) => chosenIds.includes(item.id))) {
      if (!entry.spell) continue;
      const levelIndex = Math.max(0, Math.min(9, number(entry.spell.level)));
      const isCantrip = levelIndex === 0;
      const isPrepared = selection.mode === "prepared" && !isCantrip || selection.mode === "spellbook" && !isCantrip && selection.preparedIds.includes(entry.id);
      const spell: Spell = {
        id: uid(), name: entry.name, description: [entry.description, ...(entry.details ?? []).map(([label, value]) => label + ": " + value)].filter(Boolean).join("\n"),
        level: String(levelIndex), castingAttribute: ability?.label ?? "", attackDie: "d20", bonus: "",
        saveAbility: entry.spell.saveAbility ?? "", saveDC: "", damage: entry.spell.damage ?? "",
        damageType: entry.spell.damageType ?? "", rollMode: entry.spell.rollMode ?? "neither",
        damageAbilityModifier: entry.spell.damageAbilityModifier, spellcastingClass: selection.className,
        spellKind: isCantrip ? "known" : selection.mode === "prepared" ? "prepared" : selection.mode === "spellbook" ? "spellbook" : "known",
        prepared: isPrepared, origin: { source: entry.source, entryId: entry.id },
      };
      levels[levelIndex] = { ...levels[levelIndex], spells: [...levels[levelIndex].spells, spell] };
      if (hasStatistics) links[spell.id] = { ability: abilityKey, proficient: true, spellListId: listId };
    }
  }
  const next: Character = {
    ...character,
    sheet: { ...character.sheet, spellLists, spellLevels: levels },
    ...(character.statistics ? { statistics: { ...character.statistics, links } } : {}),
  };
  return synchronizeSpellSlots(next);
}
