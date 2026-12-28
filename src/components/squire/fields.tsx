import { useId, useState, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { DerivedControls } from "./StatisticsContext";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function TextField({ label, value, onChange, className = "", inputMode, multiline, statKey, commitOnBlur = false }: { label: string; value: string; onChange: (v: string) => void; className?: string; inputMode?: "numeric" | "text"; multiline?: boolean; statKey?: string; commitOnBlur?: boolean }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{label}</label>
      {multiline ? (
        <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} rows={3} className="squire-input min-h-24" />
      ) : (
        <input id={id} value={draft ?? value} inputMode={inputMode} onChange={(e) => commitOnBlur ? setDraft(e.target.value) : onChange(e.target.value)} onBlur={() => { if (draft !== null) { onChange(draft); setDraft(null); } }} className="squire-input" />
      )}
      {statKey && <DerivedControls statKey={statKey} label={label} />}
    </div>
  );
}

export function CheckField({ label, checked, onChange, visibleLabel = true }: { label: string; checked: boolean; onChange: (v: boolean) => void; visibleLabel?: boolean }) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-6 accent-foreground" aria-label={visibleLabel ? undefined : label} />
      {visibleLabel ? <span>{label}</span> : null}
    </label>
  );
}

export function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>;
}

export function EditableList<T extends { id: string }>({ items, onChange, make, render, addLabel, itemLabel, summary, details, renderActions, layout = "default", showAddButton = true }: {
  items: T[]; onChange: (v: T[]) => void; make: () => T; addLabel: string; itemLabel: (t: T, i: number) => string; showAddButton?: boolean;
  render: (t: T, update: (patch: Partial<T>) => void) => ReactNode;
  summary?: (t: T, i: number) => ReactNode;
  details?: (t: T, i: number) => ReactNode;
  renderActions?: (t: T, i: number) => ReactNode;
  layout?: "default" | "inventory";
}) {
  const [editing, setEditing] = useState<string[]>([]);
  const [selectedDetails, setSelectedDetails] = useState<{ title: string; content: ReactNode } | null>(null);
  const toggleEditing = (id: string) => setEditing((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  const addItem = () => {
    const item = make();
    onChange([...items, item]);
    setEditing((current) => [...current, item.id]);
  };

  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 && <p className="text-muted-foreground">Nothing here yet.</p>}
      <ul className="flex flex-col gap-3">
        {items.map((t, i) => {
          const isEditing = editing.includes(t.id);
          const label = itemLabel(t, i);
          const isLongInventoryName = layout === "inventory" && label.trim().length > 24;
          return (
            <li key={t.id} className={`border border-foreground p-3 ${isLongInventoryName ? "py-4" : ""}`}>
              {isEditing ? (
                <div className="flex flex-col gap-3">
                  {render(t, (patch) => onChange(items.map((x) => (x.id === t.id ? { ...x, ...patch } : x))))}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => toggleEditing(t.id)} className="squire-btn">Done</button>
                    <button type="button" onClick={() => { if (document.documentElement.dataset.confirmDestructive === "true" && !window.confirm(`Remove ${itemLabel(t, i)}? This cannot be undone.`)) return; onChange(items.filter((x) => x.id !== t.id)); setEditing((current) => current.filter((x) => x !== t.id)); }} className="squire-btn">
                      <Trash2 aria-hidden className="size-5" /> Remove<span className="sr-only"> {itemLabel(t, i)}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className={isLongInventoryName
                  ? "grid min-w-0 grid-cols-1 gap-y-3"
                  : layout === "inventory"
                    ? "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2"
                    : "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:flex sm:flex-wrap sm:justify-between"}>
                  <div className={isLongInventoryName ? "flex min-w-0 flex-col items-start gap-y-1" : "flex min-w-0 flex-wrap items-baseline gap-x-2"}>
                    {details && details(t, i) ? (
                      <button type="button" onClick={() => setSelectedDetails({ title: label, content: details(t, i) })} className={`min-w-0 text-left font-semibold underline decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isLongInventoryName ? "whitespace-normal break-normal" : "break-words"}`}>
                        {label}
                      </button>
                    ) : <div className={`min-w-0 font-semibold ${isLongInventoryName ? "whitespace-normal break-normal" : "break-words"}`}>{label}</div>}
                    {summary && <div className={`text-sm text-muted-foreground ${layout === "inventory" && !isLongInventoryName ? "whitespace-nowrap" : ""}`}>{summary(t, i)}</div>}
                  </div>
                  <div className={`flex min-w-0 flex-wrap items-center gap-2 ${isLongInventoryName ? "justify-start" : "justify-end"} ${layout === "inventory" ? "squire-inventory-actions" : ""}`}>
                    {renderActions?.(t, i)}
                    <button type="button" onClick={() => toggleEditing(t.id)} className="squire-btn">
                      Edit<span className="sr-only"> {itemLabel(t, i)}</span>
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {showAddButton && (
      <button type="button" onClick={addItem} className="squire-btn self-start">
        <Plus aria-hidden className="size-5" /> {addLabel}
      </button>
      )}
      <Dialog open={selectedDetails !== null} onOpenChange={(open) => { if (!open) setSelectedDetails(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedDetails?.title}</DialogTitle>
            <DialogDescription>Details</DialogDescription>
          </DialogHeader>
          <div className="whitespace-pre-wrap text-base leading-relaxed">{selectedDetails?.content}</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
