// Dedicated editors for custom (homebrew) race, subrace, class, subclass and background content.
// Each produces a structured CatalogEntry that is saved to the shared homebrew catalog and can be reused by every character.
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ABILITIES, SKILLS, type AbilityKey } from "@/lib/character";
import type { CatalogEntry } from "@/lib/catalog";

type Pair = { name: string; description: string; level?: string };

function advanceOnEnter(event: KeyboardEvent<HTMLFormElement>) {
  const target = event.target;
  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
  // Keep Enter available for new lines in multiline descriptions.
  if (target instanceof HTMLTextAreaElement) return;
  const isTextInput = target instanceof HTMLInputElement &&
    ["text", "number", "search", "email", "url", "tel"].includes(target.type);
  const isSelect = target instanceof HTMLSelectElement;
  if (!isTextInput && !isSelect) return;

  event.preventDefault();
  const fields = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
    'input:not([type="checkbox"]):not([type="submit"]):not([type="button"]):not([type="file"]):not(:disabled), select:not(:disabled)'
  ));
  const currentIndex = fields.indexOf(target as HTMLElement);
  fields.slice(currentIndex + 1).find((field) => field.getClientRects().length > 0)?.focus();
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function Text({ label, value, onChange, multiline = false, placeholder }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean; placeholder?: string }) {
  return (
    <Field label={label}>
      {multiline ? (
        <textarea className="squire-input min-h-20" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="squire-input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  );
}

/** Repeatable single-line values (languages, proficiencies, resistances…). */
function ListField({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  return (
    <Field label={label}>
      <ul className="flex flex-col gap-2">
        {values.map((v, i) => (
          <li key={i} className="flex gap-2">
            <input className="squire-input" value={v} placeholder={placeholder} aria-label={`${label} ${i + 1}`}
              onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))} />
            <button type="button" className="squire-btn shrink-0" aria-label={`Remove ${label} entry ${i + 1}`} onClick={() => onChange(values.filter((_, j) => j !== i))}>
              <Trash2 aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="squire-btn self-start" onClick={() => onChange([...values, ""])}>
        <Plus aria-hidden className="size-4" /> Add {label.toLowerCase().replace(/ \(.*\)$/, "").replace(/s$/, "")}
      </button>
    </Field>
  );
}

/** Repeatable name + description entries (traits, features…), with optional level for progressions. */
function PairList({ label, items, onChange, withLevel = false }: { label: string; items: Pair[]; onChange: (v: Pair[]) => void; withLevel?: boolean }) {
  const update = (i: number, patch: Partial<Pair>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <Field label={label}>
      <ul className="flex flex-col gap-3">
        {items.map((p, i) => (
          <li key={i} className="flex flex-col gap-2 border border-foreground p-3">
            <div className="flex gap-2">
              <input className="squire-input" value={p.name} placeholder="Name" aria-label={`${label} ${i + 1} name`} onChange={(e) => update(i, { name: e.target.value })} />
              {withLevel && (
                <select className="squire-input w-24 shrink-0" value={p.level ?? "1"} aria-label={`${label} ${i + 1} level`} onChange={(e) => update(i, { level: e.target.value })}>
                  {Array.from({ length: 20 }, (_, n) => <option key={n + 1} value={String(n + 1)}>{n + 1}</option>)}
                </select>
              )}
              <button type="button" className="squire-btn shrink-0" aria-label={`Remove ${label} entry ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>
                <Trash2 aria-hidden className="size-4" />
              </button>
            </div>
            <textarea className="squire-input min-h-16" value={p.description} placeholder="Description, usage limits, recovery, notes…" aria-label={`${label} ${i + 1} description`} onChange={(e) => update(i, { description: e.target.value })} />
          </li>
        ))}
      </ul>
      <button type="button" className="squire-btn self-start" onClick={() => onChange([...items, { name: "", description: "", ...(withLevel ? { level: "1" } : {}) }])}>
        <Plus aria-hidden className="size-4" /> Add {label.toLowerCase().replace(/s$/, "")}
      </button>
    </Field>
  );
}

/** Official 5e skill selector: checkboxes for the 18 skills with their ability; optional max selections. */
function SkillSelect({ label, values, onChange, max }: { label: string; values: string[]; onChange: (v: string[]) => void; max?: number | undefined }) {
  const atMax = max !== undefined && values.length >= max;
  return (
    <Field label={`${label}${atMax ? ` (up to ${max})` : ""}`}>
      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {SKILLS.map((s) => (
          <label key={s.key} className="flex items-center gap-2">
            <input type="checkbox" className="size-5 accent-foreground" checked={values.includes(s.key)}
              disabled={atMax && !values.includes(s.key)}
              onChange={() => onChange(values.includes(s.key) ? values.filter((v) => v !== s.key) : [...values, s.key])} />
            <span>{s.label} <span className="text-sm text-muted-foreground">({ABILITIES.find((a) => a.key === s.ability)?.short})</span></span>
          </label>
        ))}
      </div>
    </Field>
  );
}

function AbilityIncreases({ values, onChange }: { values: Partial<Record<AbilityKey, string>>; onChange: (v: Partial<Record<AbilityKey, string>>) => void }) {
  return (
    <Field label="Ability score increases">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {ABILITIES.map((a) => (
          <label key={a.key} className="flex items-center gap-2">
            <span className="w-10 shrink-0 text-sm font-semibold">{a.short}</span>
            <input className="squire-input" inputMode="numeric" placeholder="+1" aria-label={`${a.label} increase`} value={values[a.key] ?? ""}
              onChange={(e) => onChange({ ...values, [a.key]: e.target.value })} />
          </label>
        ))}
      </div>
    </Field>
  );
}

const nonEmpty = (list: string[]) => list.map((s) => s.trim()).filter(Boolean);
const pairsToTraits = (pairs: Pair[]): { name: string; description: string }[] =>
  pairs.filter((p) => p.name.trim()).map((p) => ({ name: p.name.trim(), description: [p.level && `Level ${p.level}:`, p.description.trim()].filter(Boolean).join(" ") }));
const listToTrait = (name: string, values: string[]): { name: string; description: string } | undefined =>
  nonEmpty(values).length ? { name, description: nonEmpty(values).join("; ") } : undefined;

function SaveButtons({ disabled, onSave, onCancel }: { disabled: boolean; onSave: () => void; onCancel: () => void }) {
  return (
    <div className="flex flex-wrap gap-2 pt-2">
      <button type="submit" className="squire-btn squire-btn-primary" disabled={disabled}>Save custom content</button>
      <button type="button" className="squire-btn" onClick={onCancel}>Cancel</button>
    </div>
  );
}

function Collapsible({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <fieldset className="border border-foreground p-3">
      <legend>
        <button type="button" className="font-display text-lg font-semibold" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "▾" : "▸"} {title}
        </button>
      </legend>
      {open && <div className="flex flex-col gap-4">{children}</div>}
    </fieldset>
  );
}

export function CustomRaceForm({ onSave, onCancel }: { onSave: (e: CatalogEntry) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [age, setAge] = useState("");
  const [alignment, setAlignment] = useState("");
  const [size, setSize] = useState("Medium");
  const [speed, setSpeed] = useState("");
  const [movement, setMovement] = useState<string[]>([]);
  const [increases, setIncreases] = useState<Partial<Record<AbilityKey, string>>>({});
  const [languages, setLanguages] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [weapons, setWeapons] = useState<string[]>([]);
  const [armor, setArmor] = useState<string[]>([]);
  const [tools, setTools] = useState<string[]>([]);
  const [senses, setSenses] = useState<string[]>([]);
  const [resistances, setResistances] = useState<string[]>([]);
  const [immunities, setImmunities] = useState<string[]>([]);
  const [vulnerabilities, setVulnerabilities] = useState<string[]>([]);
  const [conditions, setConditions] = useState<string[]>([]);
  const [traits, setTraits] = useState<Pair[]>([]);
  const [spells, setSpells] = useState<string[]>([]);
  const [feats, setFeats] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  const bonusText = ABILITIES.filter((a) => increases[a.key]?.trim()).map((a) => `${a.label} ${increases[a.key]!.trim()}`).join(", ");
  const movementText = nonEmpty(movement).join("; ");
  const speedLine = [speed.trim(), movementText && `Other movement: ${movementText}`].filter(Boolean).join("; ");
  const entry: CatalogEntry = {
    id: `initial:race:${name.trim().toLowerCase()}`, source: "homebrew", category: "race", name: name.trim(), description,
    ...(size ? { size } : {}), ...(speedLine ? { speed: speedLine } : {}),
    languages: nonEmpty(languages).join("\n"), tools: nonEmpty(tools).join("\n"),
    armorWeapons: [...nonEmpty(armor), ...nonEmpty(weapons)].join("\n"),
    skills: nonEmpty(skills),
    abilityBonuses: Object.fromEntries(ABILITIES.filter((a) => Number(increases[a.key]) > 0).map((a) => [a.key, Number(increases[a.key])])) as Partial<Record<AbilityKey, number>>,
    traits: [
      bonusText && { name: "Ability Score Increase", description: bonusText },
      listToTrait("Senses", senses), listToTrait("Damage Resistances", resistances), listToTrait("Damage Immunities", immunities),
      listToTrait("Damage Vulnerabilities", vulnerabilities), listToTrait("Condition Immunities", conditions),
      listToTrait("Racial Spells", spells), listToTrait("Feats", feats),
      ...pairsToTraits(traits),
    ].filter((t): t is { name: string; description: string } => !!t),
    details: [
      age.trim() && ["Age", age.trim()], alignment.trim() && ["Suggested alignment", alignment.trim()], notes.trim() && ["Notes", notes.trim()],
    ].filter((d): d is [string, string] => !!d),
  };
  return (
    <form onKeyDown={advanceOnEnter} className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(entry); }}>
      <Text label="Race name (required)" value={name} onChange={setName} placeholder="e.g. Voidborn" />
      <Text label="Description" value={description} onChange={setDescription} multiline />
      <Collapsible title="Physical characteristics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Size">
            <select className="squire-input" value={size} onChange={(e) => setSize(e.target.value)}>
              {["Small", "Medium", "Large", "Other"].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Text label="Base walking speed" value={speed} onChange={setSpeed} placeholder="30 ft. (leave empty if not applicable)" />
        </div>
        <ListField label="Other movement types" values={movement} onChange={setMovement} placeholder="Flying 30 ft., Swimming 30 ft.…" />
        <Text label="Age information" value={age} onChange={setAge} multiline />
        <Text label="Suggested alignment" value={alignment} onChange={setAlignment} />
      </Collapsible>
      <Collapsible title="Ability scores, languages and proficiencies">
        <AbilityIncreases values={increases} onChange={setIncreases} />
        <ListField label="Languages" values={languages} onChange={setLanguages} placeholder="Common, Elvish, a custom language…" />
        <SkillSelect label="Skill proficiencies" values={skills} onChange={setSkills} />
        <ListField label="Weapon proficiencies" values={weapons} onChange={setWeapons} placeholder="Simple weapons, longbows…" />
        <ListField label="Armor proficiencies" values={armor} onChange={setArmor} placeholder="Light armor, shields…" />
        <ListField label="Tool proficiencies" values={tools} onChange={setTools} placeholder="Thieves' tools, alchemist's supplies…" />
      </Collapsible>
      <Collapsible title="Special characteristics">
        <ListField label="Special senses" values={senses} onChange={setSenses} placeholder="Darkvision 60 ft., tremorsense…" />
        <ListField label="Damage resistances" values={resistances} onChange={setResistances} placeholder="Fire, cold…" />
        <ListField label="Damage immunities" values={immunities} onChange={setImmunities} />
        <ListField label="Damage vulnerabilities" values={vulnerabilities} onChange={setVulnerabilities} />
        <ListField label="Condition immunities" values={conditions} onChange={setConditions} placeholder="Charmed, frightened…" />
        <ListField label="Racial spells" values={spells} onChange={setSpells} placeholder="Thaumaturgy, custom cantrip…" />
        <ListField label="Feats" values={feats} onChange={setFeats} />
      </Collapsible>
      <PairList label="Racial traits and features" items={traits} onChange={setTraits} />
      <Text label="Other notes" value={notes} onChange={setNotes} multiline />
      <SaveButtons disabled={!name.trim()} onSave={() => onSave(entry)} onCancel={onCancel} />
    </form>
  );
}

export function CustomSubraceForm({ onSave, onCancel, parentRaces, initialParent = "" }: { onSave: (e: CatalogEntry) => void; onCancel: () => void; parentRaces: string[]; initialParent?: string }) {
  const [name, setName] = useState("");
  const [parent, setParent] = useState(initialParent);
  const [description, setDescription] = useState("");
  const [increases, setIncreases] = useState<Partial<Record<AbilityKey, string>>>({});
  const [movement, setMovement] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [weapons, setWeapons] = useState<string[]>([]);
  const [armor, setArmor] = useState<string[]>([]);
  const [tools, setTools] = useState<string[]>([]);
  const [senses, setSenses] = useState<string[]>([]);
  const [resistances, setResistances] = useState<string[]>([]);
  const [immunities, setImmunities] = useState<string[]>([]);
  const [conditions, setConditions] = useState<string[]>([]);
  const [traits, setTraits] = useState<Pair[]>([]);
  const [spells, setSpells] = useState<string[]>([]);
  const [feats, setFeats] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  const bonusText = ABILITIES.filter((a) => increases[a.key]?.trim()).map((a) => `${a.label} ${increases[a.key]!.trim()}`).join(", ");
  const entry: CatalogEntry = {
    id: `initial:subrace:${name.trim().toLowerCase()}`, source: "homebrew", category: "subrace", name: name.trim(), description,
    ...(parent.trim() ? { parent: parent.trim() } : {}),
    languages: nonEmpty(languages).join("\n"), tools: nonEmpty(tools).join("\n"),
    armorWeapons: [...nonEmpty(armor), ...nonEmpty(weapons)].join("\n"),
    skills: nonEmpty(skills),
    abilityBonuses: Object.fromEntries(ABILITIES.filter((a) => Number(increases[a.key]) > 0).map((a) => [a.key, Number(increases[a.key])])) as Partial<Record<AbilityKey, number>>,
    traits: [
      bonusText && { name: "Ability Score Increase", description: bonusText },
      listToTrait("Additional movement", movement), listToTrait("Senses", senses), listToTrait("Damage Resistances", resistances),
      listToTrait("Damage Immunities", immunities), listToTrait("Condition Immunities", conditions),
      listToTrait("Subrace Spells", spells), listToTrait("Feats", feats),
      ...pairsToTraits(traits),
    ].filter((t): t is { name: string; description: string } => !!t),
    details: notes.trim() ? [["Notes", notes.trim()]] : [],
  };
  return (
    <form onKeyDown={advanceOnEnter} className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(entry); }}>
      <Text label="Subrace name (required)" value={name} onChange={setName} placeholder="e.g. Dusk Elf" />
      <Field label="Parent race (optional)">
        <select className="squire-input" value={parentRaces.includes(parent) ? parent : "__custom"} onChange={(e) => setParent(e.target.value === "__custom" ? "" : e.target.value)}>
          <option value="">No parent race</option>
          {parentRaces.map((r) => <option key={r} value={r}>{r}</option>)}
          <option value="__custom">Custom parent race…</option>
        </select>
        {!parentRaces.includes(parent) && <input className="squire-input mt-2" value={parent} placeholder="Parent race name" aria-label="Custom parent race" onChange={(e) => setParent(e.target.value)} />}
      </Field>
      <Text label="Description" value={description} onChange={setDescription} multiline />
      <Collapsible title="Additional benefits">
        <AbilityIncreases values={increases} onChange={setIncreases} />
        <ListField label="Additional movement speeds" values={movement} onChange={setMovement} />
        <ListField label="Additional languages" values={languages} onChange={setLanguages} />
        <SkillSelect label="Additional skill proficiencies" values={skills} onChange={setSkills} />
        <ListField label="Additional weapon proficiencies" values={weapons} onChange={setWeapons} />
        <ListField label="Additional armor proficiencies" values={armor} onChange={setArmor} />
        <ListField label="Additional tool proficiencies" values={tools} onChange={setTools} />
        <ListField label="Additional senses" values={senses} onChange={setSenses} />
        <ListField label="Resistances or immunities" values={resistances} onChange={setResistances} />
        <ListField label="Damage immunities" values={immunities} onChange={setImmunities} />
        <ListField label="Condition immunities" values={conditions} onChange={setConditions} />
        <ListField label="Subrace spells" values={spells} onChange={setSpells} />
        <ListField label="Feats" values={feats} onChange={setFeats} />
      </Collapsible>
      <PairList label="Subrace traits and features" items={traits} onChange={setTraits} />
      <Text label="Other notes" value={notes} onChange={setNotes} multiline />
      <SaveButtons disabled={!name.trim()} onSave={() => onSave(entry)} onCancel={onCancel} />
    </form>
  );
}

export function CustomClassForm({ onSave, onCancel, initialEntry }: { onSave: (e: CatalogEntry) => void; onCancel: () => void; initialEntry?: CatalogEntry }) {
  const detail = (label: string) => initialEntry?.details?.find(([key]) => key === label)?.[1] ?? "";
  const storedSkillChoices = initialEntry?.skillChoices ?? "";
  const skillChoiceMatch = storedSkillChoices.match(/choose\s+(?:any\s+)?(\d+)/i);
  const storedSkillLabels = storedSkillChoices.includes(":") ? storedSkillChoices.slice(storedSkillChoices.indexOf(":") + 1).split(",").map((v) => v.trim()) : [];
  const storedEquipment = (initialEntry?.items ?? []).map((value) => {
    const match = value.match(/^(.*?)\s*\((.*)\)$/);
    return { name: (match?.[1] ?? value).trim(), description: (match?.[2] ?? "").trim() };
  });
  const storedFeatures = (initialEntry?.traits ?? []).filter((trait) => trait.name !== "Spellcasting").map((trait) => {
    const match = trait.description.match(/^Level (\d+):\s*/);
    return { name: trait.name, description: trait.description.replace(/^Level \d+:\s*/, ""), ...(match ? { level: match[1] } : {}) };
  });
  const spellcastingTrait = initialEntry?.traits?.find((trait) => trait.name === "Spellcasting");
  const [name, setName] = useState(initialEntry?.name ?? "");
  const [description, setDescription] = useState(initialEntry?.description ?? "");
  const [primaryAbility, setPrimaryAbility] = useState(ABILITIES.find((a) => a.label === detail("Primary ability"))?.key ?? "");
  const [hitDie, setHitDie] = useState(initialEntry?.hitDie ?? "d8");
  const [multiclassReq, setMulticlassReq] = useState(detail("Multiclass prerequisites"));
  const [saves, setSaves] = useState<AbilityKey[]>(initialEntry?.saves ?? []);
  const [armor, setArmor] = useState<string[]>([]);
  const [weapons, setWeapons] = useState<string[]>((initialEntry?.armorWeapons ?? "").split("\n").filter(Boolean));
  const [tools, setTools] = useState<string[]>((initialEntry?.tools ?? "").split("\n").filter(Boolean));
  const [skillChoices, setSkillChoices] = useState<string[]>(storedSkillLabels.map((label) => SKILLS.find((s) => s.label.toLowerCase() === label.toLowerCase())?.key).filter((key): key is string => !!key));
  const [skillCount, setSkillCount] = useState(skillChoiceMatch?.[1] ?? "");
  const [equipment, setEquipment] = useState<Pair[]>(storedEquipment);
  const [currency, setCurrency] = useState(detail("Starting currency"));
  const [features, setFeatures] = useState<Pair[]>(storedFeatures);
  const [hasSpellcasting, setHasSpellcasting] = useState(Boolean(initialEntry?.spellcasting || spellcastingTrait));
  const [spellAbility, setSpellAbility] = useState(initialEntry?.spellcasting ?? "");
  const [spellNotes, setSpellNotes] = useState(spellcastingTrait?.description ?? "");
  const [multiclassProfs, setMulticlassProfs] = useState<string[]>(detail("Multiclass proficiencies").split(";").map((v) => v.trim()).filter(Boolean));

  const saveAbility = ABILITIES.find((a) => a.key === primaryAbility || a.label.toLowerCase() === spellAbility.toLowerCase())?.key;
  const skillChoicesText = [skillCount.trim() && `Choose ${skillCount.trim()}`, skillChoices.map((k) => SKILLS.find((s) => s.key === k)?.label).filter(Boolean).join(", ")].filter(Boolean).join(": ");
  const entry: CatalogEntry = {
    id: initialEntry?.id ?? `initial:class:${name.trim().toLowerCase()}`, source: "homebrew", category: "class", name: name.trim(), description,
    ...(hitDie ? { hitDie } : {}), ...(hasSpellcasting && saveAbility ? { spellcasting: saveAbility } : {}),
    saves, ...(skillChoicesText ? { skillChoices: skillChoicesText } : {}),
    armorWeapons: [...nonEmpty(armor), ...nonEmpty(weapons)].join("\n"), tools: nonEmpty(tools).join("\n"),
    items: equipment.filter((p) => p.name.trim()).map((p) => `${p.name.trim()}${p.description.trim() ? ` (${p.description.trim()})` : ""}`),
    traits: [
      ...pairsToTraits(features),
      hasSpellcasting && spellNotes.trim() ? { name: "Spellcasting", description: spellNotes.trim() } : undefined,
    ].filter((t): t is { name: string; description: string } => !!t),
    details: [
      primaryAbility && ["Primary ability", ABILITIES.find((a) => a.key === primaryAbility)?.label ?? primaryAbility],
      currency.trim() && ["Starting currency", currency.trim()],
      multiclassReq.trim() && ["Multiclass prerequisites", multiclassReq.trim()],
      nonEmpty(multiclassProfs).length && ["Multiclass proficiencies", nonEmpty(multiclassProfs).join("; ")],
    ].filter((d): d is [string, string] => !!d),
  };
  return (
    <form className="flex flex-col gap-4" onKeyDown={advanceOnEnter} onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(entry); }}>
      <Text label="Class name (required)" value={name} onChange={setName} placeholder="e.g. Runecaster" />
      <Text label="Description" value={description} onChange={setDescription} multiline />
      <Collapsible title="General and initial proficiencies" defaultOpen>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Primary ability">
            <select className="squire-input" value={primaryAbility} onChange={(e) => setPrimaryAbility(e.target.value)}>
              <option value="">—</option>
              {ABILITIES.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
            </select>
          </Field>
          <Field label="Hit die">
            <select className="squire-input" value={hitDie} onChange={(e) => setHitDie(e.target.value)}>
              {["d6", "d8", "d10", "d12"].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Saving throw proficiencies">
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
            {ABILITIES.map((a) => (
              <label key={a.key} className="flex items-center gap-2">
                <input type="checkbox" className="size-5 accent-foreground" checked={saves.includes(a.key)}
                  onChange={(e) => setSaves(e.target.checked ? [...saves, a.key] : saves.filter((s) => s !== a.key))} />
                <span>{a.label}</span>
              </label>
            ))}
          </div>
        </Field>
        <ListField label="Armor proficiencies" values={armor} onChange={setArmor} />
        <ListField label="Weapon proficiencies" values={weapons} onChange={setWeapons} />
        <ListField label="Tool proficiencies" values={tools} onChange={setTools} />
        <SkillSelect label="Available skill choices" values={skillChoices} onChange={setSkillChoices} max={Number.parseInt(skillCount, 10) || undefined} />
        <Text label="Number of skill choices allowed" value={skillCount} onChange={setSkillCount} placeholder="2 (leave empty for no limit)" />
      </Collapsible>
      <Collapsible title="Starting equipment">
        <PairList label="Equipment entries" items={equipment} onChange={setEquipment} />
        <Text label="Starting currency" value={currency} onChange={setCurrency} placeholder="e.g. 10 gp" />
      </Collapsible>
      <Collapsible title="Class progression (levels 1–20)">
        <p className="text-sm text-muted-foreground">Add features at any level. You don't need to fill every level.</p>
        <PairList label="Class features by level" items={features} onChange={setFeatures} withLevel />
      </Collapsible>
      <Collapsible title="Spellcasting (optional)">
        <label className="flex items-center gap-3">
          <input type="checkbox" className="size-5 accent-foreground" checked={hasSpellcasting} onChange={(e) => setHasSpellcasting(e.target.checked)} />
          <span>This class has spellcasting</span>
        </label>
        {hasSpellcasting && (
          <>
            <Field label="Spellcasting ability">
              <select className="squire-input" value={primaryAbility} onChange={(e) => setPrimaryAbility(e.target.value)}>
                <option value="">—</option>
                {ABILITIES.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
              </select>
            </Field>
            <Text label="Spellcasting details (type, cantrips, slots, ritual casting…)" value={spellNotes} onChange={setSpellNotes} multiline placeholder="Half progression, known spells, ritual casting…" />
          </>
        )}
      </Collapsible>
      <Collapsible title="Multiclassing (optional)">
        <Text label="Multiclass prerequisites" value={multiclassReq} onChange={setMulticlassReq} placeholder="e.g. Intelligence 13" />
        <ListField label="Proficiencies gained when multiclassing" values={multiclassProfs} onChange={setMulticlassProfs} />
      </Collapsible>
      <SaveButtons disabled={!name.trim()} onSave={() => onSave(entry)} onCancel={onCancel} />
    </form>
  );
}

export function CustomSubclassForm({ onSave, onCancel, parentClasses, initialParent = "" }: { onSave: (e: CatalogEntry) => void; onCancel: () => void; parentClasses: string[]; initialParent?: string }) {
  const [name, setName] = useState("");
  const [parent, setParent] = useState(initialParent);
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState("1");
  const [features, setFeatures] = useState<Pair[]>([]);
  const [profs, setProfs] = useState<string[]>([]);
  const [spells, setSpells] = useState<string[]>([]);
  const [feats, setFeats] = useState<string[]>([]);
  const [resources, setResources] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  const entry: CatalogEntry = {
    id: `initial:subclass:${name.trim().toLowerCase()}`, source: "homebrew", category: "subclass", name: name.trim(), description,
    ...(parent.trim() ? { parent: parent.trim() } : {}),
    traits: [
      listToTrait("Additional proficiencies", profs), listToTrait("Spells", spells), listToTrait("Feats", feats), listToTrait("Resource pools", resources),
      ...pairsToTraits(features),
    ].filter((t): t is { name: string; description: string } => !!t),
    details: [
      ["Subclass selection level", level.trim() || "1"],
      ...(notes.trim() ? [["Notes", notes.trim()] as [string, string]] : []),
    ],
  };
  return (
    <form onKeyDown={advanceOnEnter} className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(entry); }}>
      <Text label="Subclass name (required)" value={name} onChange={setName} placeholder="e.g. Path of the Storm" />
      <Field label="Parent class (optional)">
        <select className="squire-input" value={parentClasses.includes(parent) ? parent : "__custom"} onChange={(e) => setParent(e.target.value === "__custom" ? "" : e.target.value)}>
          <option value="">No parent class</option>
          {parentClasses.map((c) => <option key={c} value={c}>{c}</option>)}
          <option value="__custom">Custom parent class…</option>
        </select>
        {!parentClasses.includes(parent) && <input className="squire-input mt-2" value={parent} placeholder="Parent class name" aria-label="Custom parent class" onChange={(e) => setParent(e.target.value)} />}
      </Field>
      <Text label="Description" value={description} onChange={setDescription} multiline />
      <Field label="Level at which this subclass is chosen">
        <select className="squire-input" value={level} onChange={(e) => setLevel(e.target.value)}>
          {Array.from({ length: 20 }, (_, i) => <option key={i + 1} value={String(i + 1)}>{i + 1}</option>)}
        </select>
      </Field>
      <Collapsible title="Subclass progression (levels 1–20)">
        <p className="text-sm text-muted-foreground">Add features at any level. You don't need to fill every level.</p>
        <PairList label="Subclass features by level" items={features} onChange={setFeatures} withLevel />
      </Collapsible>
      <Collapsible title="Additional benefits">
        <ListField label="Additional proficiencies" values={profs} onChange={setProfs} />
        <ListField label="Spells" values={spells} onChange={setSpells} />
        <ListField label="Feats" values={feats} onChange={setFeats} />
        <ListField label="Resource pools" values={resources} onChange={setResources} placeholder="e.g. 3 uses per long rest…" />
      </Collapsible>
      <Text label="Other notes" value={notes} onChange={setNotes} multiline />
      <SaveButtons disabled={!name.trim()} onSave={() => onSave(entry)} onCancel={onCancel} />
    </form>
  );
}

export function CustomBackgroundForm({ onSave, onCancel }: { onSave: (e: CatalogEntry) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [tools, setTools] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [equipment, setEquipment] = useState<Pair[]>([]);
  const [currency, setCurrency] = useState("");
  const [features, setFeatures] = useState<Pair[]>([]);
  const [feats, setFeats] = useState<string[]>([]);
  const [personality, setPersonality] = useState("");
  const [ideals, setIdeals] = useState("");
  const [bonds, setBonds] = useState("");
  const [flaws, setFlaws] = useState("");

  const entry: CatalogEntry = {
    id: `initial:background:${name.trim().toLowerCase()}`, source: "homebrew", category: "background", name: name.trim(), description,
    languages: nonEmpty(languages).join("\n"), tools: nonEmpty(tools).join("\n"),
    skills: nonEmpty(skills),
    items: equipment.filter((p) => p.name.trim()).map((p) => `${p.name.trim()}${p.description.trim() ? ` (${p.description.trim()})` : ""}`),
    traits: [listToTrait("Feats", feats), ...pairsToTraits(features)].filter((t): t is { name: string; description: string } => !!t),
    details: [
      currency.trim() && ["Starting currency", currency.trim()],
      personality.trim() && ["Personality traits (suggestion)", personality.trim()],
      ideals.trim() && ["Ideals (suggestion)", ideals.trim()],
      bonds.trim() && ["Bonds (suggestion)", bonds.trim()],
      flaws.trim() && ["Flaws (suggestion)", flaws.trim()],
    ].filter((d): d is [string, string] => !!d),
  };
  return (
    <form onKeyDown={advanceOnEnter} className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(entry); }}>
      <Text label="Background name (required)" value={name} onChange={setName} placeholder="e.g. Wandering Chef" />
      <Text label="Description" value={description} onChange={setDescription} multiline />
      <Collapsible title="Proficiencies" defaultOpen>
        <SkillSelect label="Skill proficiencies" values={skills} onChange={setSkills} />
        <ListField label="Tool proficiencies" values={tools} onChange={setTools} />
        <ListField label="Languages" values={languages} onChange={setLanguages} />
      </Collapsible>
      <Collapsible title="Starting equipment">
        <PairList label="Equipment entries" items={equipment} onChange={setEquipment} />
        <Text label="Starting currency" value={currency} onChange={setCurrency} placeholder="e.g. 15 gp" />
      </Collapsible>
      <PairList label="Background features" items={features} onChange={setFeatures} />
      <ListField label="Feats and other benefits" values={feats} onChange={setFeats} />
      <Collapsible title="Roleplaying suggestions (optional)">
        <p className="text-sm text-muted-foreground">These are suggestions only, not mechanical benefits.</p>
        <Text label="Personality traits" value={personality} onChange={setPersonality} multiline />
        <Text label="Ideals" value={ideals} onChange={setIdeals} multiline />
        <Text label="Bonds" value={bonds} onChange={setBonds} multiline />
        <Text label="Flaws" value={flaws} onChange={setFlaws} multiline />
      </Collapsible>
      <SaveButtons disabled={!name.trim()} onSave={() => onSave(entry)} onCancel={onCancel} />
    </form>
  );
}
