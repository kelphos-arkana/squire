import { useMemo, useState } from "react";
import type { Character } from "@/lib/character";
import { CATEGORIES, GROUPS, SOURCE_LABEL, allEntries, applyChanges, categoryLabel, changesFor, homebrewStore, searchCatalog, useHomebrew, type CatalogEntry, type CategoryId, type Source } from "@/lib/catalog";
import { TextField } from "./fields";

const GROUP_LABEL = { identity: "Identity", proficiencies: "Proficiencies", equipment: "Equipment", features: "Features", spells: "Spells" } as const;
type Group = keyof typeof GROUP_LABEL;
const blank = (): CatalogEntry => ({ id: "", source: "homebrew", category: "ability", name: "", description: "", values: "", effects: "", related: "", notes: "" });

export function CatalogBrowser({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const homebrew = useHomebrew();
  const [group, setGroup] = useState<Group>("identity");
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<"all" | Source>("all");
  const [review, setReview] = useState<CatalogEntry | null>(null);
  const [form, setForm] = useState<CatalogEntry | null>(null);
  const [msg, setMsg] = useState("");
  const results = useMemo(() => searchCatalog(allEntries(homebrew), { categories: GROUPS[group], query, source }), [homebrew, group, query, source]);

  if (review) return <Review entry={review} character={character} onCancel={() => setReview(null)} onApply={(c, n) => { onChange(c); setReview(null); setMsg(`${review.name}: ${n} change${n === 1 ? "" : "s"} applied.`); }} />;
  if (form) return <HomebrewForm entry={form} onCancel={() => setForm(null)} onSave={(e) => { const saved = homebrewStore.upsert(e); setForm(null); setMsg(`Saved “${saved.name}” to your homebrew.`); }} />;

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="font-semibold">{msg}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Content type
          <select value={group} onChange={(e) => setGroup(e.target.value as Group)} className="squire-input normal-case text-foreground">
            {(Object.keys(GROUP_LABEL) as Group[]).map((g) => <option key={g} value={g}>{GROUP_LABEL[g]}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Source
          <select value={source} onChange={(e) => setSource(e.target.value as "all" | Source)} className="squire-input normal-case text-foreground">
            <option value="all">All</option><option value="official">{SOURCE_LABEL.official}</option><option value="homebrew">{SOURCE_LABEL.homebrew}</option>
          </select>
        </label>
        <TextField label="Search" value={query} onChange={setQuery} />
      </div>
      <button type="button" className="squire-btn self-start" onClick={() => setForm(blank())}>Create homebrew entry</button>
      <p className="text-muted-foreground">{results.length} result{results.length === 1 ? "" : "s"}</p>
      <ul className="flex max-h-[32rem] flex-col gap-2 overflow-y-auto">
        {results.map((e) => (
          <li key={e.id} className="border border-foreground p-3">
            <div className="flex flex-col gap-1">
              <span className="font-display text-lg font-semibold">{e.name}{e.parent && <span className="font-normal text-muted-foreground"> ({e.parent})</span>}</span>
              <span className="text-sm">{categoryLabel(e.category)} · <span className="font-semibold">{SOURCE_LABEL[e.source]}</span></span>
              {e.description && <p className="line-clamp-2 text-sm text-muted-foreground">{e.description}</p>}
              <div className="mt-1 flex flex-wrap gap-2">
                <button type="button" className="squire-btn" onClick={() => setReview(e)}>Review and add<span className="sr-only"> {e.name}</span></button>
                {e.source === "homebrew" && <>
                  <button type="button" className="squire-btn" onClick={() => setForm(e)}>Edit<span className="sr-only"> {e.name}</span></button>
                  <button type="button" className="squire-btn" onClick={() => { if (confirm(`Delete “${e.name}” from homebrew? Characters keep their copies.`)) homebrewStore.remove(e.id); }}>Delete<span className="sr-only"> {e.name}</span></button>
                </>}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">Official content from the System Reference Document 5.1 by Wizards of the Coast LLC, licensed under CC BY 4.0 (creativecommons.org/licenses/by/4.0).</p>
    </div>
  );
}

function Review({ entry, character, onCancel, onApply }: { entry: CatalogEntry; character: Character; onCancel: () => void; onApply: (c: Character, n: number) => void }) {
  const changes = useMemo(() => changesFor(entry, character), [entry, character]);
  const [on, setOn] = useState(() => new Set(changes.filter((c) => c.defaultOn).map((c) => c.id)));
  const picked = changes.filter((c) => on.has(c.id));
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-display text-xl font-semibold">Review: {entry.name}</h3>
      <p>{SOURCE_LABEL[entry.source]}. Choose what to add. Nothing changes until you press Apply.</p>
      {entry.description && <p className="whitespace-pre-line text-muted-foreground">{entry.description}</p>}
      <ul className="flex flex-col gap-2">
        {changes.map((c) => (
          <li key={c.id} className="border border-foreground p-3">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" className="mt-1 size-6 shrink-0 accent-foreground" checked={on.has(c.id)}
                onChange={(e) => setOn((s) => { const n = new Set(s); if (e.target.checked) n.add(c.id); else n.delete(c.id); return n; })} />
              <span className="min-w-0"><span className="font-semibold">{c.label}</span><br /><span className="text-sm text-muted-foreground">{c.detail}</span></span>
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="squire-btn" disabled={!picked.length} onClick={() => onApply(applyChanges(character, picked), picked.length)}>Apply {picked.length} change{picked.length === 1 ? "" : "s"}</button>
        <button type="button" className="squire-btn" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

function HomebrewForm({ entry, onCancel, onSave }: { entry: CatalogEntry; onCancel: () => void; onSave: (e: CatalogEntry) => void }) {
  const [e, setE] = useState(entry);
  const f = (k: "name" | "description" | "values" | "effects" | "related" | "notes", label: string, multiline = false) =>
    <TextField label={label} value={e[k] ?? ""} multiline={multiline} onChange={(v) => setE({ ...e, [k]: v })} />;
  return (
    <form className="flex flex-col gap-3" onSubmit={(ev) => { ev.preventDefault(); if (e.name.trim()) onSave(e); }}>
      <h3 className="font-display text-xl font-semibold">{entry.id ? "Edit" : "New"} homebrew entry</h3>
      <label className="flex flex-col gap-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Category
        <select value={e.category} onChange={(x) => setE({ ...e, category: x.target.value as CategoryId })} className="squire-input normal-case text-foreground">
          {CATEGORIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {f("name", "Name")}
      {f("description", "Description", true)}
      {f("values", "Values (damage, cost, bonuses…)")}
      {f("effects", "Effects", true)}
      {f("related", "Related to (class, race…)")}
      {f("notes", "Notes", true)}
      {e.category === "spell" && <TextField label="Spell level (0 = cantrip)" value={e.spell?.level ?? "0"} onChange={(level) => setE({ ...e, spell: { rollMode: "neither", saveAbility: "", damage: "", damageType: "", ...e.spell, level } })} />}
      {GROUPS.equipment.includes(e.category) && <TextField label="Damage dice (optional)" value={e.damage ?? ""} onChange={(damage) => setE({ ...e, damage: damage || undefined })} />}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="squire-btn" disabled={!e.name.trim()}>Save homebrew</button>
        <button type="button" className="squire-btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
