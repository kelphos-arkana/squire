import { useState, type ReactNode } from "react";
import { BookOpen } from "lucide-react";
import { ABILITIES, SKILLS, uid, type Character, type Dnd5eSheet, type SpellLevel } from "@/lib/character";
import { Section } from "./Section";
import { CheckField, EditableList, Grid, TextField } from "./fields";

type Upd = (patch: Partial<Dnd5eSheet>) => void;

export function CharacterSheet({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const s = character.sheet;
  const set: Upd = (patch) => onChange({ ...character, sheet: { ...s, ...patch } });
  const txt = (k: { [K in keyof Dnd5eSheet]: Dnd5eSheet[K] extends string ? K : never }[keyof Dnd5eSheet], label: string, extra?: { multiline?: boolean; className?: string }) => (
    <TextField label={label} value={s[k]} onChange={(v) => set({ [k]: v } as Partial<Dnd5eSheet>)} {...extra} />
  );

  return (
    <div className="flex flex-col gap-3">
      <Section title="Character">
        <Grid>
          <TextField label="Name" value={character.name} onChange={(name) => onChange({ ...character, name })} />
          <TextField label="Total level" value={character.level} onChange={(level) => onChange({ ...character, level })} />
          {txt("race", "Race")}
          {txt("background", "Background")}
          {txt("alignment", "Alignment")}
          {txt("xp", "Experience points")}
        </Grid>
        <h3 className="mt-6 mb-2 font-display text-xl font-semibold">Classes</h3>
        <EditableList
          items={character.classes} onChange={(classes) => onChange({ ...character, classes })}
          make={() => ({ id: uid(), name: "", level: "1" })} addLabel="Add class" itemLabel={(c) => c.name || "class"}
          render={(c, u) => <Grid><TextField label="Class" value={c.name} onChange={(name) => u({ name })} /><TextField label="Class level" value={c.level} onChange={(level) => u({ level })} /></Grid>}
        />
      </Section>

      <Section title="Status">
        <Grid>
          {txt("hpCurrent", "Current hit points")}
          {txt("hpMax", "Maximum hit points")}
          {txt("hpTemp", "Temporary hit points")}
          {txt("ac", "Armor class")}
          {txt("speed", "Speed")}
          {txt("initiative", "Initiative")}
          {txt("hitDice", "Hit dice")}
          {txt("proficiency", "Proficiency bonus")}
          {txt("passivePerception", "Passive perception")}
          <div className="flex items-end"><CheckField label="Inspiration" checked={s.inspiration} onChange={(inspiration) => set({ inspiration })} /></div>
        </Grid>
        <div className="mt-4">{txt("conditions", "Conditions and status effects", { multiline: true })}</div>
        <fieldset className="mt-4 border border-foreground p-3">
          <legend className="px-1 font-display text-lg font-semibold">Death saving throws</legend>
          <DeathRow label="Successes" value={s.deathSuccesses} onChange={(deathSuccesses) => set({ deathSuccesses })} />
          <DeathRow label="Failures" value={s.deathFailures} onChange={(deathFailures) => set({ deathFailures })} />
        </fieldset>
      </Section>

      <Section title="Attributes">
        <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3">
          {ABILITIES.map((a) => (
            <li key={a.key} className="border border-foreground p-3">
              <h3 className="mb-2 text-center font-display text-xl font-semibold">{a.label}</h3>
              <div className="grid grid-cols-2 gap-2">
                <TextField label="Score" value={s.abilities[a.key].score} onChange={(score) => set({ abilities: { ...s.abilities, [a.key]: { ...s.abilities[a.key], score } } })} />
                <TextField label="Modifier" value={s.abilities[a.key].mod} onChange={(mod) => set({ abilities: { ...s.abilities, [a.key]: { ...s.abilities[a.key], mod } } })} />
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Saving Throws">
        <ProfList rows={ABILITIES.map((a) => ({ key: a.key, label: a.label, sub: "", ...s.saves[a.key] }))}
          onChange={(key, patch) => set({ saves: { ...s.saves, [key]: { ...s.saves[key as keyof Dnd5eSheet["saves"]], ...patch } } })} />
      </Section>

      <Section title="Skills">
        <ProfList rows={SKILLS.map((k) => ({ key: k.key, label: k.label, sub: ABILITIES.find((a) => a.key === k.ability)!.short, ...(s.skills[k.key] ?? { value: "+0", proficient: false }) }))}
          onChange={(key, patch) => set({ skills: { ...s.skills, [key]: { value: "+0", proficient: false, ...s.skills[key], ...patch } } })} />
      </Section>

      <Section title="Combat">
        <EditableList items={s.attacks} onChange={(attacks) => set({ attacks })} addLabel="Add attack or ability" itemLabel={(a) => a.name || "attack"}
          make={() => ({ id: uid(), name: "", bonus: "", damage: "", damageType: "", effects: "", saveRequired: false, saveAbility: "", saveDC: "" })}
          render={(a, u) => (
            <>
              <Grid>
                <TextField label="Name" value={a.name} onChange={(name) => u({ name })} />
                <TextField label="Attack bonus" value={a.bonus} onChange={(bonus) => u({ bonus })} />
                <TextField label="Damage dice" value={a.damage} onChange={(damage) => u({ damage })} />
                <TextField label="Damage type" value={a.damageType} onChange={(damageType) => u({ damageType })} />
              </Grid>
              <TextField label="Additional effects" value={a.effects} onChange={(effects) => u({ effects })} multiline />
              <CheckField label="Requires a saving throw" checked={a.saveRequired} onChange={(saveRequired) => u({ saveRequired })} />
              {a.saveRequired && <Grid><TextField label="Saving throw ability" value={a.saveAbility} onChange={(saveAbility) => u({ saveAbility })} /><TextField label="Saving throw difficulty (DC)" value={a.saveDC} onChange={(saveDC) => u({ saveDC })} /></Grid>}
            </>
          )} />
      </Section>

      <Section title="Backpack">
        <fieldset className="mb-4 border border-foreground p-3">
          <legend className="px-1 font-display text-lg font-semibold">Currency</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(["cp", "sp", "gp", "pp"] as const).map((k) => (
              <TextField key={k} label={{ cp: "Copper (CP)", sp: "Silver (SP)", gp: "Gold (GP)", pp: "Platinum (PP)" }[k]} value={s.currency[k]} inputMode="numeric" onChange={(v) => set({ currency: { ...s.currency, [k]: v } })} />
            ))}
          </div>
        </fieldset>
        <EditableList items={s.items} onChange={(items) => set({ items })} addLabel="Add item" itemLabel={(i) => i.name || "item"}
          make={() => ({ id: uid(), name: "", quantity: "1", notes: "" })}
          render={(i, u) => (<><Grid><TextField label="Item" value={i.name} onChange={(name) => u({ name })} /><TextField label="Quantity" value={i.quantity} onChange={(quantity) => u({ quantity })} /></Grid><TextField label="Notes" value={i.notes} onChange={(notes) => u({ notes })} /></>)} />
      </Section>

      <Section title="Languages & Proficiencies">
        <div className="flex flex-col gap-4">
          {txt("languages", "Languages", { multiline: true })}
          {txt("tools", "Tool proficiencies", { multiline: true })}
          {txt("kits", "Kits", { multiline: true })}
          {txt("otherProficiencies", "Other proficiencies", { multiline: true })}
        </div>
      </Section>

      <Section title="Traits & Abilities">
        <EditableList items={s.traits} onChange={(traits) => set({ traits })} addLabel="Add trait or ability" itemLabel={(t) => t.name || "trait"}
          make={() => ({ id: uid(), name: "", kind: "", description: "" })}
          render={(t, u) => (<><Grid><TextField label="Name" value={t.name} onChange={(name) => u({ name })} /><TextField label="Type (feat, racial, class…)" value={t.kind} onChange={(kind) => u({ kind })} /></Grid><TextField label="Description" value={t.description} onChange={(description) => u({ description })} multiline /></>)} />
      </Section>

      <Section title="Magic">
        <h3 className="mb-2 font-display text-xl font-semibold">Spellcasting classes</h3>
        <EditableList items={s.spellLists} onChange={(spellLists) => set({ spellLists })} addLabel="Add spell list" itemLabel={(l) => l.className || "spell list"}
          make={() => ({ id: uid(), className: "", ability: "", saveDC: "", attackBonus: "" })}
          render={(l, u) => (<Grid>
            <TextField label="Class" value={l.className} onChange={(className) => u({ className })} />
            <TextField label="Spellcasting ability" value={l.ability} onChange={(ability) => u({ ability })} />
            <TextField label="Spell save DC" value={l.saveDC} onChange={(saveDC) => u({ saveDC })} />
            <TextField label="Spell attack bonus" value={l.attackBonus} onChange={(attackBonus) => u({ attackBonus })} />
          </Grid>)} />
        <div className="mt-6 flex flex-col gap-2">
          {s.spellLevels.map((lvl, i) => (
            <SpellLevelGroup key={i} index={i} level={lvl} onChange={(next) => set({ spellLevels: s.spellLevels.map((x, j) => (j === i ? next : x)) })} />
          ))}
        </div>
      </Section>

      <Section title="Extras">
        <div className="flex flex-col gap-4">
          {txt("appearance", "Physical appearance", { multiline: true })}
          {txt("personality", "Personality traits", { multiline: true })}
          {txt("ideals", "Ideals", { multiline: true })}
          {txt("bonds", "Bonds", { multiline: true })}
          {txt("flaws", "Flaws", { multiline: true })}
        </div>
      </Section>
    </div>
  );
}

function DeathRow({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-24 font-semibold">{label}</span>
      {[1, 2, 3].map((n) => (
        <CheckField key={n} label={`${label} ${n}`} visibleLabel={false} checked={value >= n} onChange={(c) => onChange(c ? n : n - 1)} />
      ))}
      <span className="text-muted-foreground">{value} / 3</span>
    </div>
  );
}

function ProfList({ rows, onChange }: { rows: { key: string; label: string; sub: string; value: string; proficient: boolean }[]; onChange: (key: string, patch: { value: string } | { proficient: boolean }) => void }) {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[auto_5rem_minmax(0,1fr)] items-center gap-3 py-1">
          <CheckField label={`${r.label} proficient`} visibleLabel={false} checked={r.proficient} onChange={(proficient) => onChange(r.key, { proficient })} />
          <input aria-label={`${r.label} modifier`} value={r.value} onChange={(e) => onChange(r.key, { value: e.target.value })}
            className="squire-input text-center text-xl font-semibold" />
          <span className="min-w-0 text-lg">
            {r.label} {r.sub && <span className="text-muted-foreground">({r.sub})</span>}
            {r.proficient && <span className="ml-2 text-sm font-semibold uppercase">● Proficient</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SpellLevelGroup({ index, level, onChange }: { index: number; level: SpellLevel; onChange: (l: SpellLevel) => void }) {
  const title = index === 0 ? "Cantrips" : `Level ${index}`;
  return (
    <Section title={title} level={3}>
      {index > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <TextField label="Available slots" value={level.current} inputMode="numeric" onChange={(current) => onChange({ ...level, current })} />
          <TextField label="Maximum slots" value={level.max} inputMode="numeric" onChange={(max) => onChange({ ...level, max })} />
        </div>
      )}
      <EditableList items={level.spells} onChange={(spells) => onChange({ ...level, spells })} addLabel={`Add ${index === 0 ? "cantrip" : "spell"}`} itemLabel={(sp) => sp.name || "spell"}
        make={() => ({ id: uid(), name: "", description: "" })}
        render={(sp, u) => <SpellEntry name={sp.name} description={sp.description} onName={(name) => u({ name })} onDescription={(description) => u({ description })} />} />
    </Section>
  );
}

function SpellEntry({ name, description, onName, onDescription }: { name: string; description: string; onName: (v: string) => void; onDescription: (v: string) => void }): ReactNode {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TextField label="Spell name" value={name} onChange={onName} />
      <button type="button" className="squire-btn self-start" aria-expanded={open} onClick={() => setOpen(!open)}>
        <BookOpen aria-hidden className="size-5" /> {open ? "Hide description" : "Show description"}
      </button>
      {open && <TextField label="Description" value={description} onChange={onDescription} multiline />}
    </>
  );
}
