import { useState } from "react";
import { Button } from "@/components/ui/button";
import { uid, type Character, type ClassFeature, type ClassChoice, type ClassChoiceCategory } from "@/lib/character";
import { Grid, TextField } from "./fields";
import { classChoiceEligibility, eldritchInvocationDescription, pactBoonDescription } from "@/lib/class-choice-rules";

const CHOICES: Record<ClassChoiceCategory, string[]> = {
  "fighting-style": ["Archery", "Defense", "Dueling", "Great Weapon Fighting", "Protection", "Two-Weapon Fighting"],
  metamagic: ["Careful Spell", "Distant Spell", "Empowered Spell", "Extended Spell", "Heightened Spell", "Quickened Spell", "Subtle Spell", "Twinned Spell"],
  "pact-boon": ["Pact of the Chain", "Pact of the Blade", "Pact of the Tome"],
  invocation: ["Agonizing Blast", "Armor of Shadows", "Beast Speech", "Beguiling Influence", "Book of Ancient Secrets", "Devil's Sight", "Eldritch Sight", "Eldritch Spear", "Eyes of the Rune Keeper", "Fiendish Vigor", "Mask of Many Faces", "Misty Visions", "Repelling Blast", "Thirsting Blade", "Voice of the Chain Master", "Whispers of the Grave"],
};
const emptyFeature = (): ClassFeature => ({
  id: uid(), name: "", source: "class", description: "", activation: "",
  usesMax: 0, usesCurrent: 0, recharge: "none",
});

export function ClassFeatures({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const features = character.sheet.classFeatures ?? [];
  const [draft, setDraft] = useState<ClassFeature | null>(null);
  const [choiceCategory, setChoiceCategory] = useState<ClassChoiceCategory>("fighting-style");
  const [choiceName, setChoiceName] = useState(CHOICES["fighting-style"][0]);
  const [choiceNotice, setChoiceNotice] = useState("");
  const choices = character.sheet.classChoices ?? [];
  const selectedEligibility = classChoiceEligibility(character, choiceCategory, choiceName);
  const selectedDescription = choiceCategory === "pact-boon" ? pactBoonDescription(choiceName) : choiceCategory === "invocation" ? eldritchInvocationDescription(choiceName) : "";
  const addChoice = () => {
    const eligibility = classChoiceEligibility(character, choiceCategory, choiceName);
    if (!eligibility.eligible) {
      setChoiceNotice(eligibility.reason ?? "This class choice is not available yet.");
      return;
    }
    if (choices.some((entry) => entry.category === choiceCategory && entry.name.trim().toLowerCase() === choiceName.trim().toLowerCase())) {
      setChoiceNotice("This choice is already recorded.");
      return;
    }
    const next: ClassChoice = { id: uid(), category: choiceCategory, name: choiceName, description: selectedDescription };
    onChange({ ...character, sheet: { ...character.sheet, classChoices: [...choices, next] } });
    setChoiceNotice(choiceName + " added.");
  };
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
      <fieldset className="flex flex-col gap-3 border border-border p-3">
        <legend className="px-1 font-display text-lg font-semibold">Class Choices</legend>
        <p className="text-sm text-muted-foreground">Choose class options only when the character meets their class and level requirements. To cast with Metamagic, say “cast [spell] with [Metamagic option]” using the voice assistant.</p>
        <Grid>
          <div className="flex flex-col gap-1"><label className="text-sm font-semibold">Choice type</label><select className="squire-input min-h-11" value={choiceCategory} onChange={(event) => { const next = event.target.value as ClassChoiceCategory; setChoiceCategory(next); setChoiceName(CHOICES[next][0]); }}><option value="fighting-style">Fighting Style</option><option value="metamagic">Metamagic</option><option value="pact-boon">Pact Boon</option><option value="invocation">Eldritch Invocation</option></select></div>
          <div className="flex flex-col gap-1"><label className="text-sm font-semibold">Choice</label><select className="squire-input min-h-11" value={choiceName} onChange={(event) => setChoiceName(event.target.value)}>{CHOICES[choiceCategory].map((name) => <option key={name} value={name}>{name}</option>)}</select></div>
        </Grid>
        <Button type="button" variant="outline" className="squire-btn h-auto self-start" onClick={addChoice} disabled={!selectedEligibility.eligible || choices.some((entry) => entry.category === choiceCategory && entry.name === choiceName)}>Add choice</Button>
        {!selectedEligibility.eligible && <p className="text-sm text-destructive" role="status">{selectedEligibility.reason}</p>}
        {selectedDescription && <p className="text-sm text-muted-foreground">{selectedDescription}</p>}
        {choiceNotice && <p className="text-sm" role="status" aria-live="polite">{choiceNotice}</p>}
        {choices.length ? <ul className="flex flex-col gap-2">{choices.map((choice) => <li key={choice.id} className="flex flex-col gap-3 border-t border-border pt-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1"><strong>{choice.name}</strong><p className="text-xs text-muted-foreground">{choice.category}</p>{(choice.description || (choice.category === "invocation" ? eldritchInvocationDescription(choice.name) : "")) && <p className="mt-1 text-sm text-muted-foreground">{choice.description || eldritchInvocationDescription(choice.name)}</p>}
            {choice.category === "invocation" && choice.name.toLowerCase() === "armor of shadows" && <div className="mt-2 flex flex-col items-start gap-1">
              <Button type="button" variant="outline" className="squire-btn h-auto whitespace-nowrap" disabled={Boolean(character.statistics?.armor?.itemId)} onClick={() => onChange({ ...character, sheet: { ...character.sheet, mageArmorActive: character.sheet.mageArmorActive !== true } })}>{character.sheet.mageArmorActive ? "Deactivate Mage Armor" : "Activate Mage Armor"}</Button>
              {character.statistics?.armor?.itemId && <p className="text-xs text-muted-foreground">Mage Armor cannot be active while wearing armor.</p>}
              {character.sheet.mageArmorActive && <p className="text-xs text-muted-foreground">Armor Class uses 13 + Dexterity modifier while unarmored.</p>}
            </div>}
          </div>
          <Button type="button" variant="outline" className="squire-btn h-auto whitespace-nowrap" onClick={() => onChange({ ...character, sheet: { ...character.sheet, classChoices: choices.filter((entry) => entry.id !== choice.id), ...(choice.category === "invocation" && choice.name.toLowerCase() === "armor of shadows" ? { mageArmorActive: false } : {}) } })}>Remove</Button>
        </li>)}</ul> : <p className="text-sm text-muted-foreground">No class choices recorded yet.</p>}
      </fieldset>
      {features.length === 0 && <p className="text-sm text-muted-foreground">No class features or feats added yet.</p>}
      <ul className="flex flex-col gap-3">
        {features.map((feature) => (
          <li key={feature.id} className="border border-border p-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <strong>{feature.name || "Unnamed feature"}</strong>
                <p className="text-xs uppercase text-muted-foreground">{feature.source} {feature.activation ? " · " + feature.activation : ""}</p>
                {feature.description && <p className="mt-2 whitespace-pre-wrap text-sm">{feature.description}</p>}
                {feature.usesMax > 0 && <p className="mt-2 text-sm font-semibold">Uses: {feature.usesCurrent} / {feature.usesMax} · {feature.recharge === "short" ? "Short rest" : feature.recharge === "long" ? "Long rest" : "Manual recovery"}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {feature.usesMax > 0 && <Button type="button" variant="outline" className="squire-btn h-auto whitespace-nowrap" disabled={feature.usesCurrent <= 0} onClick={() => update({ ...feature, usesCurrent: Math.max(0, feature.usesCurrent - 1) })}>Use</Button>}
                {feature.usesMax > 0 && <Button type="button" variant="outline" className="squire-btn h-auto whitespace-nowrap" disabled={feature.usesCurrent >= feature.usesMax} onClick={() => update({ ...feature, usesCurrent: Math.min(feature.usesMax, feature.usesCurrent + 1) })}>Restore 1</Button>}
                <Button type="button" variant="outline" className="squire-btn h-auto whitespace-nowrap" onClick={() => setDraft({ ...feature })}>Edit</Button>
                <Button type="button" variant="outline" className="squire-btn h-auto whitespace-nowrap" onClick={() => onChange({ ...character, sheet: { ...character.sheet, classFeatures: features.filter((entry) => entry.id !== feature.id) } })}>Delete</Button>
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
          <div className="flex flex-wrap gap-2"><Button type="submit" className="squire-btn squire-btn-primary h-auto" disabled={!draft.name.trim()}>Save</Button><Button type="button" variant="outline" className="squire-btn h-auto whitespace-nowrap" onClick={() => setDraft(null)}>Cancel</Button></div>
        </form>
      ) : <div className="flex flex-wrap gap-2 self-start"><Button type="button" variant="outline" className="squire-btn h-auto whitespace-nowrap" onClick={() => setDraft(emptyFeature())}>Add class feature</Button><Button type="button" variant="outline" className="squire-btn h-auto whitespace-nowrap" onClick={startFeat}>Agregar feat</Button></div>}
    </div>
  );
}
