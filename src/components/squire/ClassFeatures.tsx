import { useState } from "react";
import { Button } from "@/components/ui/button";
import { uid, type Character, type ClassFeature } from "@/lib/character";
import { Grid, TextField } from "./fields";

const emptyFeature = (): ClassFeature => ({
  id: uid(), name: "", source: "class", description: "", activation: "",
  usesMax: 0, usesCurrent: 0, recharge: "none",
});

export function ClassFeatures({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const features = character.sheet.classFeatures ?? [];
  const [draft, setDraft] = useState<ClassFeature | null>(null);
  const startFeat = () => setDraft({ ...emptyFeature(), source: "feat" });
  const save = (feature: ClassFeature) => {
    const next = features.some((entry) => entry.id === feature.id)
      ? features.map((entry) => entry.id === feature.id ? feature : entry)
      : [...features, feature];
    onChange({ ...character, sheet: { ...character.sheet, classFeatures: next } });
    setDraft(null);
  };
  const update = (feature: ClassFeature) => onChange({
    ...character,
    sheet: { ...character.sheet, classFeatures: features.map((entry) => entry.id === feature.id ? feature : entry) },
  });
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Track class, subclass, racial and feat abilities here. Add the rules text and usage limits from your character options; Squire will track uses and restore them on the selected rest.</p>
      {features.length === 0 && <p className="text-sm text-muted-foreground">No class features or feats added yet.</p>}
      <ul className="flex flex-col gap-3">
        {features.map((feature) => (
          <li key={feature.id} className="border border-border p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <strong>{feature.name || "Unnamed feature"}</strong>
                <p className="text-xs uppercase text-muted-foreground">{feature.source} {feature.activation ? " · " + feature.activation : ""}</p>
                {feature.description && <p className="mt-2 whitespace-pre-wrap text-sm">{feature.description}</p>}
                {feature.usesMax > 0 && <p className="mt-2 text-sm font-semibold">Uses: {feature.usesCurrent} / {feature.usesMax} · {feature.recharge === "short" ? "Short rest" : feature.recharge === "long" ? "Long rest" : "Manual recovery"}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {feature.usesMax > 0 && <Button type="button" variant="outline" className="squire-btn h-auto" disabled={feature.usesCurrent <= 0} onClick={() => update({ ...feature, usesCurrent: Math.max(0, feature.usesCurrent - 1) })}>Use</Button>}
                {feature.usesMax > 0 && <Button type="button" variant="outline" className="squire-btn h-auto" disabled={feature.usesCurrent >= feature.usesMax} onClick={() => update({ ...feature, usesCurrent: Math.min(feature.usesMax, feature.usesCurrent + 1) })}>Restore 1</Button>}
                <Button type="button" variant="outline" className="squire-btn h-auto" onClick={() => setDraft({ ...feature })}>Edit</Button>
                <Button type="button" variant="outline" className="squire-btn h-auto" onClick={() => onChange({ ...character, sheet: { ...character.sheet, classFeatures: features.filter((entry) => entry.id !== feature.id) } })}>Delete</Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {draft ? (
        <form className="flex flex-col gap-3 border border-border p-3" onSubmit={(event) => { event.preventDefault(); save({ ...draft, usesCurrent: Math.max(0, Math.min(draft.usesMax, draft.usesCurrent)) }); }}>
          <h3 className="font-semibold">{features.some((entry) => entry.id === draft.id) ? "Edit feature" : "Add feature or feat"}</h3>
          <Grid>
            <TextField label="Name" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
            <div className="flex flex-col gap-1"><label className="text-sm font-semibold">Source</label><select className="squire-input min-h-11" value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value as ClassFeature["source"] })}><option value="class">Class</option><option value="subclass">Subclass</option><option value="feat">Feat</option><option value="racial">Racial</option><option value="other">Other</option></select></div>
            <TextField label="Activation (action, bonus action, reaction…)" value={draft.activation} onChange={(activation) => setDraft({ ...draft, activation })} />
            <TextField label="Maximum uses (0 = unlimited)" value={String(draft.usesMax)} inputMode="numeric" onChange={(value) => { const usesMax = Math.max(0, Math.min(999, Number.parseInt(value, 10) || 0)); setDraft({ ...draft, usesMax, usesCurrent: Math.min(usesMax, draft.usesCurrent) }); }} />
            {draft.usesMax > 0 && <><TextField label="Current uses" value={String(draft.usesCurrent)} inputMode="numeric" onChange={(value) => setDraft({ ...draft, usesCurrent: Math.max(0, Math.min(draft.usesMax, Number.parseInt(value, 10) || 0)) })} /><div className="flex flex-col gap-1"><label className="text-sm font-semibold">Recovery</label><select className="squire-input min-h-11" value={draft.recharge} onChange={(event) => setDraft({ ...draft, recharge: event.target.value as ClassFeature["recharge"] })}><option value="short">Short rest</option><option value="long">Long rest</option><option value="none">Manual</option></select></div></>}
          </Grid>
          <TextField label="Description / rules" value={draft.description} multiline onChange={(description) => setDraft({ ...draft, description })} />
          <div className="flex flex-wrap gap-2"><Button type="submit" className="squire-btn squire-btn-primary h-auto" disabled={!draft.name.trim()}>Save</Button><Button type="button" variant="outline" className="squire-btn h-auto" onClick={() => setDraft(null)}>Cancel</Button></div>
        </form>
      ) : <div className="flex flex-wrap gap-2 self-start"><Button type="button" variant="outline" className="squire-btn h-auto" onClick={() => setDraft(emptyFeature())}>Add class feature</Button><Button type="button" variant="outline" className="squire-btn h-auto" onClick={startFeat}>Agregar feat</Button></div>}
    </div>
  );
}
