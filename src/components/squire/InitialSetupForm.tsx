import { useMemo, useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { newCharacter, type Character } from "@/lib/character";
import { applyInitialSetup } from "@/lib/catalog";
import { SRD, SUBCLASS_LEVELS } from "@/lib/srd";
import { resizeImage } from "./CharacterForm";
import { TextField } from "./fields";

const CUSTOM = "custom:";
const of = (category: string, parent?: string) =>
  SRD.filter((e) => e.category === category && (!parent || e.parent === parent)).map((e) => e.name).sort((a, b) => a.localeCompare(b));

function ChoiceField({ label, options, value, onChange, allowEmpty, disabled, hint }: {
  label: string; options: string[]; value: string; onChange: (v: string) => void; allowEmpty?: boolean; disabled?: boolean; hint?: string | undefined;
}) {
  const isCustom = value.startsWith(CUSTOM);
  const customName = isCustom ? value.slice(CUSTOM.length) : "";
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{label}</label>
      <select className="squire-input" value={isCustom ? CUSTOM : value} disabled={disabled} onChange={(e) => onChange(e.target.value === CUSTOM ? `${CUSTOM}` : e.target.value)}>
        {allowEmpty && <option value="">—</option>}
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
        <option value={CUSTOM}>Custom…</option>
      </select>
      {isCustom && (
        <input className="squire-input" placeholder={`Custom ${label.toLowerCase()}`} value={customName}
          onChange={(e) => onChange(`${CUSTOM}${e.target.value}`)} aria-label={`Custom ${label.toLowerCase()} name`} />
      )}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function InitialSetupForm({ open, onOpenChange, onSubmit }: { open: boolean; onOpenChange: (o: boolean) => void; onSubmit: (c: Character) => void }) {
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [race, setRace] = useState("");
  const [subrace, setSubrace] = useState("");
  const [cls, setCls] = useState("");
  const [level, setLevel] = useState("1");
  const [subclass, setSubclass] = useState("");
  const [background, setBackground] = useState("");
  const [error, setError] = useState("");
  const isCustom = (v: string) => v === "" || v.startsWith(CUSTOM);

  const races = useMemo(() => of("race"), []);
  const classes = useMemo(() => of("class"), []);
  const backgrounds = useMemo(() => of("background"), []);
  const subraces = useMemo(() => (isCustom(race) ? [] : of("subrace", race)), [race]);
  const subclasses = useMemo(() => (isCustom(cls) ? [] : of("subclass", cls)), [cls]);
  const isClassCustom = cls.startsWith(CUSTOM);
  const subclassLevel = isClassCustom ? 1 : SUBCLASS_LEVELS[cls] ?? 3;
  const canChooseSubclass = isClassCustom || (Number.parseInt(level, 10) >= subclassLevel && subclasses.length > 0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError("Please give your character a name."); return; }
    const base = newCharacter({ name: name.trim(), image });
    const character = applyInitialSetup(base, {
      name: name.trim(),
      race: race,
      subrace: isCustom(race) ? "" : subrace,
      className: cls,
      classLevel: level,
      subclass: canChooseSubclass ? subclass : "",
      background,
    });
    onSubmit(character);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">New character</DialogTitle>
          <DialogDescription>Set up your character's identity. You can change everything later on the character sheet.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <TextField label="Character name" value={name} onChange={(v) => { setName(v); setError(""); }} />
          {error && <p role="alert" className="font-semibold text-destructive">⚠ {error}</p>}

          <ChoiceField label="Race" options={races} value={race} onChange={(v) => { setRace(v); setSubrace(""); }} allowEmpty />
          {!isCustom(race) && subraces.length > 0 && (
            <ChoiceField label="Subrace" options={subraces} value={subrace} onChange={setSubrace} allowEmpty />
          )}
          {!isCustom(race) && subraces.length === 0 && race !== "" && (
            <p className="text-sm text-muted-foreground">{race} has no subraces.</p>
          )}

          <ChoiceField label="Class" options={classes} value={cls} onChange={(v) => { setCls(v); setSubclass(""); }} allowEmpty />
          <div className="flex min-w-0 flex-col gap-1">
            <label className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Class level</label>
            <select className="squire-input" value={level} onChange={(e) => setLevel(e.target.value)}>
              {Array.from({ length: 20 }, (_, i) => String(i + 1)).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>

          {cls !== "" && canChooseSubclass && (
            <ChoiceField
              label={`Subclass (from level ${subclassLevel})`}
              options={cls.startsWith(CUSTOM) ? [] : subclasses}
              value={subclass} onChange={setSubclass} allowEmpty hint={cls.startsWith(CUSTOM) ? undefined : `Available at level ${subclassLevel}.`}
            />
          )}
          {cls !== "" && !canChooseSubclass && !cls.startsWith(CUSTOM) && (
            <p className="text-sm text-muted-foreground">{cls} chooses a subclass at level {subclassLevel}.</p>
          )}

          <ChoiceField label="Background" options={backgrounds} value={background} onChange={setBackground} allowEmpty />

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

          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" className="squire-btn squire-btn-primary">Create character</button>
            <button type="button" className="squire-btn" onClick={() => onOpenChange(false)}>Cancel</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
