import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

/** Collapsible sheet section: the whole heading row (arrows on both sides) toggles it. */
export function Section({ title, children, level = 2, defaultOpen = false, summary }: { title: string; children: ReactNode; level?: 2 | 3; defaultOpen?: boolean; summary?: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const sectionRef = useRef<HTMLElement>(null);
  const id = useId();

  useEffect(() => {
    const handleNavigation = (event: Event) => {
      const command = (event as CustomEvent<{ action: "open" | "close" | "openAll" | "closeAll"; section?: string }>).detail;
      if (command.action === "openAll" || command.action === "closeAll") {
        setOpen(command.action === "openAll");
        return;
      }
      if (command.section !== title) return;
      if (command.action === "open") {
        // Reveal collapsed ancestors so nested destinations are visible.
        let parent = sectionRef.current?.parentElement?.closest("section");
        while (parent) {
          const headingButton = parent.querySelector<HTMLButtonElement>(":scope > h2 > button, :scope > h3 > button");
          if (headingButton?.getAttribute("aria-expanded") === "false") headingButton.click();
          parent = parent.parentElement?.closest("section") ?? null;
        }
        setOpen(true);
      } else {
        setOpen(false);
      }
    };
    window.addEventListener("squire:section-navigation", handleNavigation);
    return () => window.removeEventListener("squire:section-navigation", handleNavigation);
  }, [title]);
  const Arrow = open ? ArrowUp : ArrowDown;
  const H = level === 2 ? "h2" : "h3";
  return (
    <section ref={sectionRef} className={level === 2 ? "border-2 border-foreground" : "border border-foreground"}>
      <H className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className={`grid w-full grid-cols-[3.5rem_minmax(0,1fr)_3.5rem] items-stretch text-center font-display hover:bg-accent ${level === 2 ? "min-h-16 text-2xl" : "min-h-12 text-xl"}`}
        >
          <span className="flex items-center justify-center border-r-2 border-foreground"><Arrow aria-hidden className="size-7" /></span>
          <span className="flex items-center justify-center gap-2 px-2 font-semibold"><span>{title}</span>{summary && <span className="font-sans text-base tabular-nums">{summary}</span>}</span>
          <span className="flex items-center justify-center border-l-2 border-foreground"><Arrow aria-hidden className="size-7" /></span>
        </button>
      </H>
      <div id={id} hidden={!open}>
        {open && (
          <div className="border-t-2 border-foreground p-4">
            {children}
            <div className="mt-5 border-t border-border pt-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={`Collapse ${title} section`}
                className="flex min-h-12 w-full items-center justify-center gap-2 border border-foreground px-4 py-2 font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ArrowUp aria-hidden className="size-5" />
                <span>Collapse section</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
