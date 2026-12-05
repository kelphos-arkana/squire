import { useId, useState, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { DerivedControls } from "./StatisticsContext";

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

export function EditableList<T extends { id: string }>({ items, onChange, make, render, addLabel, itemLabel }: {
  items: T[]; onChange: (v: T[]) => void; make: () => T; addLabel: string; itemLabel: (t: T, i: number) => string;
  render: (t: T, update: (patch: Partial<T>) => void) => ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 && <p className="text-muted-foreground">Nothing here yet.</p>}
      <ul className="flex flex-col gap-3">
        {items.map((t, i) => (
          <li key={t.id} className="border border-foreground p-3">
            <div className="flex flex-col gap-3">
              {render(t, (patch) => onChange(items.map((x) => (x.id === t.id ? { ...x, ...patch } : x))))}
              <button type="button" onClick={() => onChange(items.filter((x) => x.id !== t.id))} className="squire-btn self-start">
                <Trash2 aria-hidden className="size-5" /> Remove<span className="sr-only"> {itemLabel(t, i)}</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onChange([...items, make()])} className="squire-btn self-start">
        <Plus aria-hidden className="size-5" /> {addLabel}
      </button>
    </div>
  );
}
