import { useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GAME_SYSTEMS, type Character, type GameSystemId } from "@/lib/character";
import { TextField } from "./fields";

export interface CharacterFormValues { name: string; system: GameSystemId; className: string; level: string; image: string }

async function resizeImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = url; });
  const scale = Math.min(1, 320 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = img.width * scale; canvas.height = img.height * scale;
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(url);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function CharacterForm({ open, onOpenChange, initial, onSubmit }: { open: boolean; onOpenChange: (o: boolean) => void; initial?: Character | undefined; onSubmit: (v: CharacterFormValues) => void }) {
  const [v, setV] = useState<CharacterFormValues>(() => ({
    name: initial?.name ?? "", system: initial?.system ?? "dnd5e",
    className: initial?.classes.map((c) => c.name).join(" / ") ?? "", level: initial?.level ?? "1", image: initial?.image ?? "",
  }));
  const [error, setError] = useState("");
  const set = (p: Partial<CharacterFormValues>) => setV((x) => ({ ...x, ...p }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!v.name.trim()) { setError("Please give your character a name."); return; }
    onSubmit({ ...v, name: v.name.trim() });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">{initial ? "Edit character" : "New character"}</DialogTitle>
          <DialogDescription>You can change all of this later.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <TextField label="Name" value={v.name} onChange={(name) => { set({ name }); setError(""); }} />
          {error && <p role="alert" className="font-semibold text-destructive">⚠ {error}</p>}
          <div className="flex flex-col gap-1">
            <label htmlFor="cf-system" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Game system</label>
            <select id="cf-system" value={v.system} onChange={(e) => set({ system: e.target.value as GameSystemId })} className="squire-input">
              {GAME_SYSTEMS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
          <TextField label="Class (use / for multiclass)" value={v.className} onChange={(className) => set({ className })} />
          <TextField label="Level" value={v.level} inputMode="numeric" onChange={(level) => set({ level })} />
          <div className="flex flex-col gap-2">
            <label htmlFor="cf-image" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Image (optional)</label>
            <input id="cf-image" type="file" accept="image/*" className="squire-input"
              onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ image: await resizeImage(f) }); }} />
            {v.image && (
              <div className="flex items-center gap-3">
                <img src={v.image} alt="Selected character image" className="size-20 border border-foreground object-cover" />
                <button type="button" className="squire-btn" onClick={() => set({ image: "" })}>Remove image</button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" className="squire-btn squire-btn-primary">{initial ? "Save changes" : "Create character"}</button>
            <button type="button" className="squire-btn" onClick={() => onOpenChange(false)}>Cancel</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
