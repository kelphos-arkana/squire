import { useEffect, useMemo, useRef, useState } from "react";
import { Languages, Mic, Square } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SRD } from "@/lib/srd";

type Step = "name" | "class" | "race" | "background" | "alignment";
export type VoiceCreationDraft = { name: string; className: string; race: string; background: string; alignment: string };
type Props = { open: boolean; onOpenChange: (open: boolean) => void; onComplete: (draft: VoiceCreationDraft) => void };

const ALIGNMENTS = ["Lawful Good", "Neutral Good", "Chaotic Good", "Lawful Neutral", "True Neutral", "Chaotic Neutral", "Lawful Evil", "Neutral Evil", "Chaotic Evil", "Unaligned"];
const STEP_ORDER: Step[] = ["name", "class", "race", "background", "alignment"];
const LABELS: Record<Step, string> = { name: "Name", class: "Class", race: "Race", background: "Background", alignment: "Alignment" };
const INFORMATION: Record<Step, string> = {
  name: "Your character's name. Say the name you want to use.",
  class: "Your class defines your character's main abilities, combat role, and special features.",
  race: "Your race describes your character's ancestry and grants traits such as movement, senses, and other features.",
  background: "Your background describes what your character did before becoming an adventurer. It can grant skills and other proficiencies.",
  alignment: "Alignment is a brief description of your character's moral outlook and attitude toward order and chaos.",
};
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const choicesFor = (step: Step) => step === "class" || step === "race" || step === "background"
  ? SRD.filter((entry) => entry.category === step).map((entry) => entry.name).sort((a, b) => a.localeCompare(b))
  : step === "alignment" ? ALIGNMENTS : [];

type SpeechResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type SpeechErrorEvent = { error: string };
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: SpeechResultEvent) => void) | null; onerror: ((event: SpeechErrorEvent) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void; abort: () => void };
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

export function VoiceCharacterCreation({ open, onOpenChange, onComplete }: Props) {
  const [step, setStep] = useState<Step>("name");
  const [draft, setDraft] = useState<VoiceCreationDraft>({ name: "", className: "", race: "", background: "", alignment: "" });
  const [notice, setNotice] = useState("Creating character. Name?");
  const [heard, setHeard] = useState("");
  const [error, setError] = useState("");
  const [language, setLanguage] = useState<"en-US" | "es-MX">(() => typeof window !== "undefined" && window.localStorage.getItem("squire.voice-language") === "es-MX" ? "es-MX" : "en-US");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<Recognition | null>(null);
  const stepRef = useRef<Step>("name");
  const draftRef = useRef(draft);
  const options = useMemo(() => choicesFor(step), [step]);

  useEffect(() => {
    if (!open || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance("Creating character. Name?");
    utterance.lang = language;
    window.speechSynthesis.speak(utterance);
    return () => window.speechSynthesis.cancel();
  }, [open, language]);

  const speak = (message: string) => {
    setNotice(message);
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = language;
    utterance.onend = () => setListening(false);
    window.speechSynthesis.speak(utterance);
  };
  const updateDraft = (next: VoiceCreationDraft) => { draftRef.current = next; setDraft(next); };
  const prompt = (next: Step) => {
    stepRef.current = next;
    setStep(next);
    speak(LABELS[next] + "?");
  };
  const close = () => {
    recognitionRef.current?.abort();
    window.speechSynthesis?.cancel();
    setListening(false);
    onOpenChange(false);
  };
  const handleTranscript = (raw: string) => {
    const text = normalize(raw);
    setHeard(raw);
    setError("");
    if (/^(cancel|cancel creation|stop|cancelar|cancela)$/.test(text)) { speak("Creation cancelled."); close(); return; }
    if (/^(repeat|again|repite|repetir)$/.test(text)) { speak(LABELS[stepRef.current] + "?"); return; }
    if (/^(go back|back|previous|atras|regresar|anterior)$/.test(text)) {
      const index = STEP_ORDER.indexOf(stepRef.current);
      if (index > 0) prompt(STEP_ORDER[index - 1]); else speak("This is the first step. Name?");
      return;
    }
    if (/^(information|info|informacion|información)$/.test(text)) { speak(INFORMATION[stepRef.current]); return; }
    if (/^(options|option|opciones|opcion|opción)$/.test(text)) {
      const current = stepRef.current;
      if (current === "name") speak("Say the name you want for your character.");
      else speak("Available " + LABELS[current].toLowerCase() + " options are: " + choicesFor(current).join(", ") + ".");
      return;
    }
    if (/^(help|ayuda)$/.test(text)) { speak("You can say your choice, Information, Options, Repeat, Go back, or Cancel creation."); return; }

    const current = stepRef.current;
    if (current === "name") {
      if (!raw.trim()) { speak("I didn't hear a name. Name?"); return; }
      const next = { ...draftRef.current, name: raw.trim() };
      updateDraft(next);
      prompt("class");
      return;
    }
    const choices = choicesFor(current);
    const selected = choices.find((choice) => normalize(choice) === text)
      ?? choices.find((choice) => text.includes(normalize(choice)) || normalize(choice).includes(text));
    if (!selected) { speak("I couldn't match that to an available " + LABELS[current].toLowerCase() + ". Say Options to hear the list, or try again."); return; }
    const key = current === "class" ? "className" : current;
    const next = { ...draftRef.current, [key]: selected };
    updateDraft(next);
    const index = STEP_ORDER.indexOf(current);
    if (index < STEP_ORDER.length - 1) prompt(STEP_ORDER[index + 1]);
    else {
      const message = "Basic character details saved. Continue with ability scores, hit points, skills, equipment, and spells.";
      setNotice(message);
      if ("speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined") {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(message);
        utterance.lang = language;
        utterance.onend = () => { onComplete(next); close(); };
        window.speechSynthesis.speak(utterance);
      } else {
        onComplete(next);
        close();
      }
    }
  };

  const startListening = () => {
    const Constructor = (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;
    if (!Constructor) { setError("Speech recognition is unavailable. Try the latest Chrome on Android."); return; }
    window.speechSynthesis?.cancel();
    const recognition = new Constructor();
    recognition.lang = language;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => handleTranscript(event.results[0]?.[0]?.transcript ?? "");
    recognition.onerror = (event) => { setListening(false); setError(event.error === "not-allowed" ? "Microphone permission was denied." : "I couldn't understand that. Please try again."); };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try { setListening(true); recognition.start(); } catch { setListening(false); setError("I couldn't start the microphone. Please try again."); }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">Create new character</DialogTitle>
          <DialogDescription>Voice-guided character creation. Say your choice, Information, or Options. You can also use Repeat, Go back, and Cancel creation.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4" aria-live="polite">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Current section</p>
          <p className="font-display text-3xl font-bold">{LABELS[step]}</p>
          <p className="text-lg">{notice}</p>
          {heard && <p className="text-sm text-muted-foreground">Heard: “{heard}”</p>}
          {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
          <button type="button" onClick={startListening} className="squire-btn squire-btn-primary min-h-16 justify-center text-2xl">
            {listening ? <Square aria-hidden className="size-6" /> : <Mic aria-hidden className="size-6" />}
            {listening ? "Listening" : "A la orden"}
          </button>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="squire-btn" onClick={() => speak(INFORMATION[step])}>Information</button>
            <button type="button" className="squire-btn" onClick={() => speak(step === "name" ? "Say the name you want for your character." : "Available options are: " + options.join(", "))}>Options</button>
            <button type="button" className="squire-btn" onClick={() => speak(LABELS[step] + "?")}>Repeat</button>
          </div>
          <button type="button" className="squire-btn self-start" onClick={close}>Cancel creation</button>
          <button type="button" aria-label="Change voice language" className="squire-btn self-start" onClick={() => { const next = language === "en-US" ? "es-MX" : "en-US"; setLanguage(next); window.localStorage.setItem("squire.voice-language", next); }}>
            <Languages aria-hidden className="size-4" /> {language === "en-US" ? "English" : "Español"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
