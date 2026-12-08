import { useId } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ABILITIES, uid, type AbilityKey, type Character } from "@/lib/character";
import { calculations, type Statistics } from "@/lib/statistics";
import { Grid, TextField, CheckField } from "./fields";
import { DerivedControls } from "./StatisticsContext";

export function Choice({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) {
  const id = useId();
  return <div className="flex min-w-0 flex-col gap-1"><label htmlFor={id} className="text-sm font-semibold uppercase text-muted-foreground">{label}</label><select id={id} className="squire-input min-w-0" value={value} onChange={e => onChange(e.target.value)}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>;
}
export const abilityOptions = ABILITIES.map(a => ({ value: a.key, label: a.label }));
export function StatisticsConfiguration({ character: c, onChange, kind }: { character: Character; onChange: (c: Character) => void; kind: "status" | "modifiers" }) {
  const stats = c.statistics;
  if (!stats) return null;
  const set = (patch: Partial<Statistics>) => onChange({ ...c, statistics: { ...stats, ...patch } });
  if (kind === "modifiers") return <fieldset className="mt-5 border border-foreground p-3">
    <legend className="px-1 font-display text-lg font-semibold">Additional bonuses and effects</legend>
    <ul className="flex flex-col gap-4">{(stats.modifiers ?? []).map(m => <li key={m.id} className="border-b border-border pb-3">
      <Grid><TextField label="Bonus source" value={m.label} onChange={label => set({ modifiers: stats.modifiers?.map(x => x.id === m.id ? { ...x, label } : x) ?? [] })} commitOnBlur />
        <Choice label="Applies to" value={m.target} options={calculations(c).filter(d => d.key !== "sheet:hitDice").map(d => ({ value: d.key, label: d.label }))} onChange={target => set({ modifiers: stats.modifiers?.map(x => x.id === m.id ? { ...x, target } : x) ?? [] })} />
        <TextField label="Bonus or penalty" value={m.value} onChange={value => set({ modifiers: stats.modifiers?.map(x => x.id === m.id ? { ...x, value } : x) ?? [] })} commitOnBlur />
        <CheckField label="Active" checked={m.enabled} onChange={enabled => set({ modifiers: stats.modifiers?.map(x => x.id === m.id ? { ...x, enabled } : x) ?? [] })} />
      </Grid><Button type="button" variant="outline" className="squire-btn h-auto mt-2" aria-label={`Remove bonus ${m.label || "source"}`} onClick={() => set({ modifiers: stats.modifiers?.filter(x => x.id !== m.id) ?? [] })}><Trash2 aria-hidden />Remove</Button>
    </li>)}</ul>
    <Button type="button" variant="outline" className="squire-btn h-auto mt-3" onClick={() => set({ modifiers: [...(stats.modifiers ?? []), { id: uid(), target: "sheet:initiative", label: "", value: "0", enabled: false }] })}><Plus aria-hidden />Add bonus or effect</Button>
  </fieldset>;
  const hp = stats.hp;
  const armor = stats.armor ?? { rule: "unarmored" as const, base: "10", shield: "0", itemId: "" };
  const armorItems = c.sheet.items.filter(i => SRD.find(e => e.id === i.origin?.entryId)?.category === "armor");
  const armorTypes = [
    { value: "unarmored", label: "Unarmored — AC 10 + DEX", rule: "unarmored", base: "10" },
    { value: "padded", label: "Padded (Light) — AC 11 + DEX", rule: "light", base: "11" },
    { value: "leather", label: "Leather (Light) — AC 11 + DEX", rule: "light", base: "11" },
    { value: "studded-leather", label: "Studded leather (Light) — AC 12 + DEX", rule: "light", base: "12" },
    { value: "hide", label: "Hide (Medium) — AC 12 + DEX (max +2)", rule: "medium", base: "12" },
    { value: "chain-shirt", label: "Chain shirt (Medium) — AC 13 + DEX (max +2)", rule: "medium", base: "13" },
    { value: "scale-mail", label: "Scale mail (Medium) — AC 14 + DEX (max +2)", rule: "medium", base: "14" },
    { value: "breastplate", label: "Breastplate (Medium) — AC 14 + DEX (max +2)", rule: "medium", base: "14" },
    { value: "half-plate", label: "Half plate (Medium) — AC 15 + DEX (max +2)", rule: "medium", base: "15" },
    { value: "ring-mail", label: "Ring mail (Heavy) — AC 14", rule: "heavy", base: "14" },
    { value: "chain-mail", label: "Chain mail (Heavy) — AC 16", rule: "heavy", base: "16" },
    { value: "splint", label: "Splint (Heavy) — AC 17", rule: "heavy", base: "17" },
    { value: "plate", label: "Plate (Heavy) — AC 18", rule: "heavy", base: "18" },
    { value: "custom", label: "Custom armor", rule: "custom", base: armor.base },
  ] as const;
  const legacyType = armor.itemId ? "custom" : "unarmored";
  const selectedArmor = armorTypes.find(option => option.value === (armor as typeof armor & { type?: string }).type)
    ?? armorTypes.find(option => option.value === legacyType)!;
  return <div className="mt-5 flex flex-col gap-4">
    <fieldset className="border border-foreground p-3"><legend className="px-1 font-display text-lg font-semibold">Hit point calculation</legend>
      <Choice label="Hit point method" value={hp?.method ?? "none"} options={[{ value: "none", label: "Not configured" }, { value: "average", label: "Fixed average per level" }, { value: "rolled", label: "Enter rolls per level" }]} onChange={method => {
        if (method === "none") { const { hp: _hp, ...rest } = stats; onChange({ ...c, statistics: rest }); }
        else set({ hp: { method: method as "average" | "rolled", firstClassId: hp?.firstClassId ?? c.classes[0]?.id ?? "", rolls: hp?.rolls ?? {} } });
      }} />
      {hp && <><Choice label="First-level class" value={hp.firstClassId} options={c.classes.map(k => ({ value: k.id, label: k.name || "Unnamed class" }))} onChange={firstClassId => set({ hp: { ...hp, firstClassId } })} />
        {hp.method === "rolled" && c.classes.map(cls => <TextField key={cls.id} label={`${cls.name || "Class"} hit rolls by class level (comma-separated)`} value={(hp.rolls[cls.id] ?? []).join(", ")} commitOnBlur onChange={v => set({ hp: { ...hp, rolls: { ...hp.rolls, [cls.id]: v.split(",").map(x => x.trim()) } } })} />)}
      </>}
    </fieldset>
    <fieldset className="border border-foreground p-3"><legend className="px-1 font-display text-lg font-semibold">Armor configuration</legend><Grid>
      <Choice label="Armor type" value={selectedArmor.value} options={armorTypes.map(option => ({ value: option.value, label: option.label }))} onChange={type => {
        const selected = armorTypes.find(option => option.value === type) ?? armorTypes[0];
        set({ armor: { ...armor, type, itemId: "", rule: selected.rule, base: selected.base } });
      }} />
      {selectedArmor.value === "custom" && <TextField label="Armor base" value={armor.base} commitOnBlur onChange={base => set({ armor: { ...armor, base } })} />}
      <TextField label="Shield AC bonus" value={armor.shield} commitOnBlur onChange={shield => set({ armor: { ...armor, shield } })} />
    </Grid></fieldset>
  </div>;
}
export function ActionStatistics({ character: c, onChange, id, name, spell = false }: { character: Character; onChange: (c: Character) => void; id: string; name: string; spell?: boolean }) {
  const stats = c.statistics;
  if (!stats) return null;
  const link = stats.links?.[id];
  const set = (value: NonNullable<Statistics["links"]>[string] | null) => {
    const links = { ...stats.links };
    if (value) links[id] = value; else delete links[id];
    onChange({ ...c, statistics: { ...stats, links } });
  };
  const key = `${spell ? "spell" : "attack"}:${id}${spell ? ":bonus" : ""}`;
  return <fieldset className="mt-3 min-w-0 border-t border-border pt-3"><legend className="text-sm font-semibold">{name || "Action"} statistics</legend>
    <CheckField label="Link to character statistics" checked={Boolean(link)} onChange={enabled => set(enabled ? { ability: "str", proficient: true } : null)} />
    {link && <><Grid>
      <Choice label="Attack ability" value={link.ability} options={abilityOptions} onChange={ability => set({ ...link, ability: ability as AbilityKey })} />
      <CheckField label="Proficient attack" checked={link.proficient} onChange={proficient => set({ ...link, proficient })} />
      {spell && <Choice label="Spellcasting class" value={link.spellListId ?? ""} options={[{ value: "", label: "Use configured ability" }, ...c.sheet.spellLists.map(l => ({ value: l.id, label: l.className || "Spell list" }))]} onChange={spellListId => { const { spellListId: _id, ...rest } = link; set(spellListId ? { ...rest, spellListId } : rest); }} />}
    </Grid><DerivedControls statKey={key} label={`${name} attack bonus`} />
    {spell && <DerivedControls statKey={`spell:${id}:saveDC`} label={`${name} save DC`} />}</>}
  </fieldset>;
}