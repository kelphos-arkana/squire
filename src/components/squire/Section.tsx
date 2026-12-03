import { useId, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

/** Collapsible sheet section: the whole heading row (arrows on both sides) toggles it. */
export function Section({ title, children, level = 2, defaultOpen = false }: { title: string; children: ReactNode; level?: 2 | 3; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const Arrow = open ? ArrowUp : ArrowDown;
  const H = level === 2 ? "h2" : "h3";
  return (
    <section className={level === 2 ? "border-2 border-foreground" : "border border-foreground"}>
      <H className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className={`grid w-full grid-cols-[3.5rem_minmax(0,1fr)_3.5rem] items-stretch text-center font-display hover:bg-accent ${level === 2 ? "min-h-16 text-2xl" : "min-h-12 text-xl"}`}
        >
          <span className="flex items-center justify-center border-r-2 border-foreground"><Arrow aria-hidden className="size-7" /></span>
          <span className="flex items-center justify-center px-2 font-semibold">{title}<span className="sr-only">{open ? " (expanded)" : " (collapsed)"}</span></span>
          <span className="flex items-center justify-center border-l-2 border-foreground"><Arrow aria-hidden className="size-7" /></span>
        </button>
      </H>
      {open && <div id={id} className="border-t-2 border-foreground p-4">{children}</div>}
    </section>
  );
}
