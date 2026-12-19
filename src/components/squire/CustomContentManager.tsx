import { useMemo, useState } from "react";
import { CATEGORIES, homebrewStore, useHomebrew, type CategoryId, type CatalogEntry } from "@/lib/catalog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const MANAGED_CATEGORIES: CategoryId[] = ["race", "subrace", "class", "subclass", "background"];

export function CustomContentManager({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const entries = useHomebrew();
  const [category, setCategory] = useState<CategoryId>("race");
  const [message, setMessage] = useState("");
  const visible = useMemo(() => entries.filter((entry) => entry.category === category).sort((a, b) => a.name.localeCompare(b.name)), [entries, category]);

  const changeCategory = (entry: CatalogEntry, next: CategoryId) => {
    if (next === entry.category) return;
    if (!window.confirm(`Move “${entry.name}” from ${label(entry.category)} to ${label(next)}? It will appear only in the new category from now on.`)) return;
    homebrewStore.upsert({ ...entry, category: next });
    setCategory(next);
    setMessage(`“${entry.name}” moved to ${label(next)}.`);
  };

  const remove = (entry: CatalogEntry) => {
    if (!window.confirm(`Delete “${entry.name}” permanently from your custom content? Existing characters keep the information already copied to their sheets.`)) return;
    homebrewStore.remove(entry.id);
    setMessage(`“${entry.name}” deleted.`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">Manage custom content</DialogTitle>
          <DialogDescription>Each item belongs to one category. Move an item if it was saved under the wrong type, or delete it if it was created by mistake. Official SRD content cannot be changed here.</DialogDescription>
        </DialogHeader>
        <label className="flex flex-col gap-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Category
          <select className="squire-input normal-case text-foreground" value={category} onChange={(event) => { setCategory(event.target.value as CategoryId); setMessage(""); }}>
            {MANAGED_CATEGORIES.map((item) => <option key={item} value={item}>{label(item)}</option>)}
            <option disabled>──────────</option>
            {CATEGORIES.filter(([id]) => !MANAGED_CATEGORIES.includes(id)).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        {message && <p role="status" className="font-semibold">{message}</p>}
        <p className="text-sm text-muted-foreground">{visible.length} custom {visible.length === 1 ? "entry" : "entries"} in {label(category)}.</p>
        {visible.length === 0 ? <p className="rounded border border-border p-4 text-muted-foreground">No custom entries in this category.</p> : (
          <ul className="flex flex-col gap-2">
            {visible.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-3 border border-foreground p-3">
                <div>
                  <p className="font-display text-lg font-semibold">{entry.name}</p>
                  {entry.parent && <p className="text-sm text-muted-foreground">Parent: {entry.parent}</p>}
                  {entry.description && <p className="text-sm text-muted-foreground">{entry.description}</p>}
                </div>
                <label className="flex flex-col gap-1 text-sm font-semibold">
                  Correct category
                  <select className="squire-input" value={entry.category} onChange={(event) => changeCategory(entry, event.target.value as CategoryId)}>
                    {CATEGORIES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </label>
                <button type="button" className="squire-btn self-start" onClick={() => remove(entry)}>Delete custom entry<span className="sr-only"> {entry.name}</span></button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="squire-btn self-start" onClick={() => onOpenChange(false)}>Close</button>
      </DialogContent>
    </Dialog>
  );
}

function label(category: CategoryId) {
  return CATEGORIES.find(([id]) => id === category)?.[1] ?? category;
}
