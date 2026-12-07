import { useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Character } from "@/lib/character";
import { TextField } from "./fields";

export interface CharacterFormValues { name: string; image: string }

export async function resizeImage(file: File): Promise<string> {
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
  const [v, setV] = useState<CharacterFormValues>(() => ({ name: initial?.name ?? "", image: initial?.image ?? "" }));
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
          <DialogDescription>{initial ? "Update this character’s name or photograph." : "Add class, level, and other details on the character sheet."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <TextField label="Character name" value={v.name} onChange={(name) => { set({ name }); setError(""); }} />
          {error && <p role="alert" className="font-semibold text-destructive">⚠ {error}</p>}
          <div className="flex flex-col gap-2">
            <label htmlFor="cf-image" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Character photograph (optional)</label>
            <input id="cf-image" type="file" accept="image/*" className="squire-input"
              onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ image: await resizeImage(f) }); }} />
            {v.image && (
              <div className="flex items-center gap-3">
                <img src={v.image} alt="Selected character photograph" className="size-20 border border-foreground object-cover" />
                <button type="button" className="squire-btn" onClick={() => set({ image: "" })}>Remove photograph</button>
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
