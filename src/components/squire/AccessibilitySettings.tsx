import { useEffect, useState, type ReactNode } from "react";
import { Accessibility, RotateCcw } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

type Preferences = {
  darkMode: boolean;
  colorVision: "standard" | "protanopia" | "deuteranopia" | "tritanopia";
  lowVision: boolean;
  reducedMobility: boolean;
  simplified: boolean;
  textSize: "100" | "125" | "150" | "175";
  readableFont: boolean;
  contrast: "standard" | "high" | "maximum";
  controlSize: "standard" | "large" | "extra";
  spacing: "standard" | "comfortable" | "wide";
  reduceDecoration: boolean;
  confirmDestructive: boolean;
  reduceMotion: boolean;
};

const defaults: Preferences = {
  darkMode: true,
  colorVision: "standard",
  lowVision: false,
  reducedMobility: false,
  simplified: false,
  textSize: "100",
  readableFont: false,
  contrast: "standard",
  controlSize: "standard",
  spacing: "standard",
  reduceDecoration: false,
  confirmDestructive: true,
  reduceMotion: false,
};

const STORAGE_KEY = "squire-accessibility-preferences";
const DARK_MODE_MIGRATION_KEY = "squire-dark-mode-default-v2";

function applyPreferences(p: Preferences) {
  const root = document.documentElement;
  root.dataset.theme = p.darkMode ? "dark" : "light";
  root.dataset.colorVision = p.colorVision;
  root.dataset.profileLowVision = String(p.lowVision);
  root.dataset.profileReducedMobility = String(p.reducedMobility);
  root.dataset.profileSimplified = String(p.simplified);
  root.dataset.textSize = p.textSize;
  root.dataset.readableFont = String(p.readableFont);
  root.dataset.contrast = p.contrast;
  root.dataset.controlSize = p.controlSize;
  root.dataset.spacing = p.spacing;
  root.dataset.reduceDecoration = String(p.reduceDecoration);
  root.dataset.confirmDestructive = String(p.confirmDestructive);
  root.dataset.reduceMotion = String(p.reduceMotion);
}

function Toggle({ checked, onChange, title, description }: { checked: boolean; onChange: (value: boolean) => void; title: string; description: string }) {
  return (
    <label className="flex min-h-16 cursor-pointer items-center justify-between gap-4 border-b border-border py-3">
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted-foreground">{description}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-6 shrink-0 accent-foreground" />
    </label>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <label className="flex flex-col gap-2 border-b border-border py-3">
      <span className="font-semibold">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="squire-input">
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

export function AccessibilitySettings({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(defaults);
  const [ready, setReady] = useState(false);
  const [deleteModeArmed, setDeleteModeArmed] = useState(false);

  useEffect(() => {
    const handler = (event: Event) => setDeleteModeArmed((event as CustomEvent<boolean>).detail);
    window.addEventListener("squire:delete-mode", handler);
    return () => window.removeEventListener("squire:delete-mode", handler);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = { ...defaults, ...JSON.parse(saved) } as Preferences;
        if (localStorage.getItem(DARK_MODE_MIGRATION_KEY) !== "true") {
          parsed.darkMode = true;
          localStorage.setItem(DARK_MODE_MIGRATION_KEY, "true");
        }
        setPreferences(parsed);
      } else {
        localStorage.setItem(DARK_MODE_MIGRATION_KEY, "true");
      }
    } catch {
      // Invalid or unavailable local preferences should never prevent the sheet from opening.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    applyPreferences(preferences);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences)); } catch {
      // The current session still uses the selected preferences if storage is unavailable.
    }
  }, [preferences, ready]);

  // Apply each change immediately as well as keeping React state and local storage in sync.
  // Profiles are starting presets, not locks: individual controls can always override them.
  const commitPreferences = (next: Preferences) => {
    setPreferences(next);
    if (!ready) return;
    applyPreferences(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {
      // Keep the current session usable even when browser storage is unavailable.
    }
  };

  const update = <K extends keyof Preferences,>(key: K, value: Preferences[K]) => {
    commitPreferences({ ...preferences, [key]: value });
  };

  const toggleLowVision = (enabled: boolean) => {
    commitPreferences({
      ...preferences,
      lowVision: enabled,
      ...(enabled ? { textSize: "125", readableFont: true, contrast: "high", controlSize: "large", spacing: "comfortable" } : {}),
    });
  };
  const toggleMobility = (enabled: boolean) => {
    commitPreferences({
      ...preferences,
      reducedMobility: enabled,
      ...(enabled ? { controlSize: "large", spacing: "comfortable", confirmDestructive: true } : {}),
    });
  };
  const toggleSimplified = (enabled: boolean) => {
    commitPreferences({ ...preferences, simplified: enabled });
  };
  const reset = () => commitPreferences(defaults);

  return (
    <>
      {children}
      <Dialog>
        <DialogTrigger asChild>
          <button type="button" className="fixed right-3 top-3 z-50 flex min-h-12 items-center gap-2 border-2 border-foreground bg-card px-3 font-semibold shadow-md hover:bg-accent" aria-label="Open accessibility settings">
            <Accessibility aria-hidden className="size-6" />
            <span className="hidden sm:inline">Accessibility</span>
          </button>
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto rounded-none border-2 border-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-2xl">
              <Accessibility aria-hidden className="size-7" /> Accessibility settings
            </DialogTitle>
            <DialogDescription>Combine profiles and adjust each setting. Your choices are saved on this device and do not change character data.</DialogDescription>
          </DialogHeader>

          <section className="mt-2">
            <h3 className="font-display text-xl font-bold">Profiles</h3>
            <p className="text-sm text-muted-foreground">Profiles apply a useful starting configuration. You can customize every setting below.</p>
            <Toggle checked={preferences.lowVision} onChange={toggleLowVision} title="Low vision" description="Larger text, stronger contrast, larger controls and more spacing." />
            <Toggle checked={preferences.reducedMobility} onChange={toggleMobility} title="Reduced mobility" description="Larger touch targets, more space and protection for destructive actions." />
            <Toggle checked={preferences.simplified} onChange={toggleSimplified} title="Simplified interface" description="Reduces decorative styling while keeping all character information and features available." />
          </section>

          <section className="mt-5">
            <h3 className="font-display text-xl font-bold">Visual presentation</h3>
            <Toggle checked={preferences.darkMode} onChange={(v) => update("darkMode", v)} title="Dark mode" description="Charcoal backgrounds with warm gold text and details. Saved on this device." />
            <Choice label="Color vision palette" value={preferences.colorVision} onChange={(v) => update("colorVision", v)} options={[
              { value: "standard", label: "Standard colors" }, { value: "protanopia", label: "Protanopia (red perception)" }, { value: "deuteranopia", label: "Deuteranopia (green perception)" }, { value: "tritanopia", label: "Tritanopia (blue-yellow perception)" },
            ]} />
            <p className="py-2 text-sm text-muted-foreground">Uses alternative, high-distinction colors. It does not simulate color blindness; important information should never depend on color alone.</p>
            <Choice label="Text size" value={preferences.textSize} onChange={(v) => update("textSize", v)} options={[
              { value: "100", label: "Standard" }, { value: "125", label: "Large (125%)" }, { value: "150", label: "Extra large (150%)" }, { value: "175", label: "Maximum (175%)" },
            ]} />
            <Toggle checked={preferences.readableFont} onChange={(v) => update("readableFont", v)} title="Readable sans-serif font" description="Use a simpler letter shape for functional text while keeping decorative headings." />
            <Choice label="Contrast" value={preferences.contrast} onChange={(v) => update("contrast", v)} options={[
              { value: "standard", label: "Standard" }, { value: "high", label: "High contrast" }, { value: "maximum", label: "Maximum contrast" },
            ]} />
            <Choice label="Spacing" value={preferences.spacing} onChange={(v) => update("spacing", v)} options={[
              { value: "standard", label: "Standard" }, { value: "comfortable", label: "Comfortable" }, { value: "wide", label: "Extra wide" },
            ]} />
            <Toggle checked={preferences.reduceDecoration} onChange={(v) => update("reduceDecoration", v)} title="Reduce decoration" description="Use a plainer presentation without hiding content." />
          </section>

          <section className="mt-5">
            <h3 className="font-display text-xl font-bold">Interaction</h3>
            <Choice label="Control size" value={preferences.controlSize} onChange={(v) => update("controlSize", v)} options={[
              { value: "standard", label: "Standard" }, { value: "large", label: "Large" }, { value: "extra", label: "Extra large" },
            ]} />
            <Toggle checked={preferences.confirmDestructive} onChange={(v) => update("confirmDestructive", v)} title="Confirm destructive actions" description="Keep confirmation steps for deleting or removing information." />
          </section>

          <div className="mt-4 rounded-md border-2 border-destructive/60 p-3">
              <h3 className="font-semibold">Character deletion mode</h3>
              <p className="mt-1 text-sm text-muted-foreground">Turn this on temporarily to reveal permanent-delete buttons on the character list. It turns off after a deletion or when you turn it off here.</p>
              <Toggle checked={deleteModeArmed} onChange={(enabled) => { setDeleteModeArmed(enabled); window.dispatchEvent(new CustomEvent("squire:delete-mode", { detail: enabled })); }} title="Enable permanent character deletion" description="Keep this off during normal use to prevent accidental deletion." />
            </div>

          <section className="mt-5">
            <h3 className="font-display text-xl font-bold">Comfort</h3>
            <Toggle checked={preferences.reduceMotion} onChange={(v) => update("reduceMotion", v)} title="Reduce motion" description="Limit animations and transitions throughout the app." />
          </section>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t-2 border-foreground pt-4">
            <button type="button" onClick={reset} className="squire-btn"><RotateCcw aria-hidden className="size-5" /> Reset settings</button>
            <p className="text-sm text-muted-foreground">Saved automatically on this device.</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
