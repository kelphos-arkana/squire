import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { CatalogEntry, CategoryId } from "@/lib/catalog";
import { uid } from "@/lib/character";

type ItemKind = "weapon" | "armor" | "shield" | "magic" | "consumable" | "other";
type Step = "name" | "type" | "damageCount" | "damageDie" | "damageType" | "addDamage" | "armorClass" | "effect" | "review";
type Props = { open: boolean; onOpenChange: (open: boolean) => void; language: "en-US" | "es-MX"; onComplete: (entry: CatalogEntry) => void };

const TYPES: { value: ItemKind; label: string; category: CategoryId }[] = [
  { value: "weapon", label: "Weapon", category: "weapon" },
  { value: "armor", label: "Armor", category: "armor" },
  { value: "shield", label: "Shield", category: "shield" },
  { value: "magic", label: "Magic item", category: "gear" },
  { value: "consumable", label: "Consumable", category: "gear" },
  { value: "other", label: "Other", category: "otherEquipment" },
];
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const NUMBER_WORDS: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", uno: "1", una: "1", dos: "2", tres: "3", cuatro: "4", cinco: "5", seis: "6", siete: "7", ocho: "8", nueve: "9", diez: "10" };
const DAMAGE_ALIASES: Record<string, string> = {
 acid: "acid", acidic: "acid", acido: "acid", bludgeoning: "bludgeoning", contundente: "bludgeoning",
 cold: "cold", frio: "cold", hielo: "cold", fire: "fire", fuego: "fire", flame: "fire",
 force: "force", fuerza: "force", lightning: "lightning", electric: "lightning", electricity: "lightning", electrico: "lightning",
 necrotic: "necrotic", necrotico: "necrotic", piercing: "piercing", pierce: "piercing", perforante: "piercing",
 poison: "poison", veneno: "poison", psychic: "psychic", psiquico: "psychic", radiant: "radiant", radiante: "radiant",
 slashing: "slashing", slash: "slashing", flashing: "slashing", "is flashing": "slashing", cortante: "slashing",
 thunder: "thunder", trueno: "thunder", sonico: "thunder"
};
function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) { const cur = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  }
  return row[b.length];
}
function parseDamageInput(raw: string): { damage: string; damageType: string } | null {
  const words = normalize(raw).split(" ").filter(Boolean).map(word => NUMBER_WORDS[word] ?? word);
  const expanded = words.join(" ").replace(/\\b(?:dee|de|d)\\b/g, "d").replace(/\\s*d\\s*/g, "d");
  const dice = expanded.match(/(\\d+)d(\\d+)(?:\\s*([+-])\\s*(\\d+))?/i);
  if (!dice) return null;
  const damage = dice[0].replace(/\\s/g, "");
  const remainder = expanded.replace(dice[0], " ").trim();
  const tokens = remainder.split(" ");
  let damageType = "";
  for (const [alias, canonical] of Object.entries(DAMAGE_ALIASES).sort((a, b) => b[0].length - a[0].length)) {
    if (remainder.includes(alias)) { damageType = canonical; break; }
  }
  if (!damageType) {
    const candidate = tokens.find(token => token.length >= 6 && editDistance(token, "slashing") <= 2);
    if (candidate) damageType = "slashing";
  }
  return { damage, damageType };
}
const DICE_TYPES = [4, 6, 8, 10, 12];
const DAMAGE_TYPES = ["Slashing", "Piercing", "Bludgeoning", "Fire", "Cold", "Lightning", "Poison", "Acid", "Necrotic", "Radiant", "Psychic", "Thunder", "Force"];
const prompts: Record<Step, string> = {
  name: "What is the item's name?",
  type: "What type of item is it? Weapon, armor, shield, magic item, consumable, or other.",
  damageCount: "How many damage dice? Choose one to ten.", damageDie: "Choose d4, d6, d8, d10, or d12.", damageType: "Choose the damage type from the list.", addDamage: "Add another damage type? Say yes or no.",
  armorClass: "What armor class does it provide? For armor, include its category: light, medium, or heavy. For a shield, say its AC bonus, usually 2. Say skip if unknown.",
  effect: "Describe the item's effect, or say none.",
  review: "Review the item details before adding it.",
};
const spanishPrompts: Record<Step, string> = {
  name: "¿Cómo se llama el objeto?",
  type: "¿Qué tipo de objeto es? Arma, armadura, escudo, objeto mágico, consumible u otro.",
  damageCount: "¿Cuántos dados de daño? Elige del uno al diez.", damageDie: "Elige d4, d6, d8, d10 o d12.", damageType: "Elige el tipo de daño de la lista.", addDamage: "¿Agregar otro tipo de daño? Di sí o no.",
  armorClass: "¿Qué clase de armadura proporciona? Para armadura, incluye ligera, media o pesada. Para escudo, di su bonificación de CA, normalmente 2. Di omitir si no lo sabes.",
  effect: "Describe el efecto del objeto o di ninguno.",
  review: "Revisa los datos antes de añadir el objeto.",
};
type Draft = { name: string; kind: ItemKind; damage: string; damageType: string; damageParts: { count: number; die: number; type: string }[]; pendingDamageCount: number; pendingDamageDie: number; armorClass: string; armorCategory: "light" | "medium" | "heavy"; effect: string };
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

export function VoiceCustomItemCreation({ open, onOpenChange, language, onComplete }: Props) {
  const [step, setStep] = useState<Step>("name");
  const [draft, setDraft] = useState<Draft>({ name: "", kind: "other", damage: "", damageType: "", damageParts: [], pendingDamageCount: 1, pendingDamageDie: 6, armorClass: "", armorCategory: "light", effect: "" });
  const [answer, setAnswer] = useState("");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const recognitionRef = useRef<Recognition | null>(null);
  const spanish = language === "es-MX";
  const prompt = (spanish ? spanishPrompts : prompts)[step];
  const speak = (message: string) => {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message); utterance.lang = language; window.speechSynthesis.speak(utterance);
  };
  const information = () => {
    const messages: Record<Step, string> = {
      name: spanish ? "Di el nombre que quieres darle al objeto." : "Say the name you want to give this item.",
      type: spanish ? "El tipo determina cómo Squire trata el objeto. Las armas generan ataques; las armaduras y escudos modifican la clase de armadura; los demás se guardan en la mochila." : "The type determines how Squire handles the item. Weapons create attacks; armor and shields affect armor class; other items are stored in the backpack.",
      damageCount: "Say how many damage dice.", damageDie: "Choose a die size.", damageType: "Choose a damage type.", addDamage: "Say yes or no.",
      armorClass: spanish ? "Para armadura, indica la clase de armadura y si es ligera, media o pesada. Para escudo, indica su bonificación." : "For armor, give its armor class and whether it is light, medium, or heavy. For a shield, give its bonus.",
      effect: spanish ? "Describe qué hace el objeto. El efecto se guarda como descripción; todavía no automatiza reglas especiales." : "Describe what the item does. The effect is saved as a description; special rules are not automated yet.",
      review: spanish ? "Revisa el resumen y confirma para guardar el objeto." : "Review the summary and confirm to save the item.",
    }; speak(messages[step]);
  };
  const showOptions = () => {
    if (step === "type") { const labels = spanish ? ["Arma", "Armadura", "Escudo", "Objeto mágico", "Consumible", "Otro"] : TYPES.map(type => type.label); speak((spanish ? "Tipos disponibles: " : "Available types: ") + labels.map((label, index) => (index + 1) + ": " + label).join(". ") + ". Say the number or name."); }
    else if (step === "damageCount") speak("One, two, three, four, five, six, seven, eight, nine, ten.");
    else if (step === "damageDie") speak("d4, d6, d8, d10, d12.");
    else if (step === "damageType") speak((spanish ? ["Cortante","Perforante","Contundente","Fuego","Frío","Relámpago","Veneno","Ácido","Necrótico","Radiante","Psíquico","Trueno","Fuerza"] : DAMAGE_TYPES).join(", "));
    else if (step === "addDamage") speak("Say yes to add another damage type, or no to continue.");
    else if (step === "armorClass") speak(spanish ? "Armadura ligera, media o pesada con su clase de armadura. Escudo con su bonificación, normalmente dos." : "Light, medium, or heavy armor with its armor class. Shield with its bonus, usually two.");
    else speak(prompt);
  };
  const handleTranscript = (raw: string) => {
    const value = normalize(raw);
    if (/^(information|info|informacion)$/.test(value)) { information(); return; }
    if (/^(options|option|opciones|opcion)$/.test(value)) { showOptions(); return; }
    if (/^(repeat|again|repite|repetir)$/.test(value)) { speak(prompt); return; }
    if (/^(cancel|cancel creation|cancelar|cancela)$/.test(value)) { close(); return; }
    if (/^(back|go back|atras|regresar)$/.test(value)) { setAnswer(""); setStep(step === "type" ? "name" : step === "damageCount" ? "type" : step === "damageDie" ? "damageCount" : step === "damageType" ? "damageDie" : step === "addDamage" ? "damageType" : step === "armorClass" ? "type" : "effect"); return; }
    if (step === "type") {
      const words = ["one", "two", "three", "four", "five", "six", "uno", "dos", "tres", "cuatro", "cinco", "seis"];
      const wordIndex = words.indexOf(value); const numeric = Number.parseInt(value, 10);
      const index = Number.isInteger(numeric) && numeric >= 1 && numeric <= 6 ? numeric - 1 : wordIndex >= 0 ? wordIndex % 6 : -1;
      const aliases: Record<ItemKind, string[]> = { weapon: ["weapon", "weapons", "arma", "armas"], armor: ["armor", "armour", "armadura", "armaduras"], shield: ["shield", "shields", "escudo", "escudos"], magic: ["magic", "magic item", "objeto magico"], consumable: ["consumable", "consumible", "potion"], other: ["other", "otro", "otra cosa"] };
      const found = index >= 0 ? TYPES[index] : TYPES.find(type => aliases[type.value].includes(value) || normalize(type.label) === value);
      if (!found) { speak(spanish ? "No reconocí el tipo. Di Options para escuchar la lista." : "I did not recognize that type. Say Options to hear the list."); return; }
      update({ kind: found.value }); setAnswer(""); setStep(found.value === "armor" || found.value === "shield" ? "armorClass" : "damageCount"); return;
    }
    if (step === "damageCount") { const n = Number.parseInt(NUMBER_WORDS[value] ?? value, 10); if (!Number.isInteger(n) || n < 1 || n > 10) { speak("Choose a number from one to ten."); return; } update({ pendingDamageCount: n }); setStep("damageDie"); return; }
    if (step === "damageDie") { const n = Number(value.replace(/[^0-9]/g, "")); if (![4,6,8,10,12].includes(n)) { speak("Choose d4, d6, d8, d10, or d12."); return; } update({ pendingDamageDie: n }); setStep("damageType"); return; }
    if (step === "damageType") { const aliases: Record<string,string[]> = { slashing:["slashing","slash","flashing","cortante"], piercing:["piercing","pierce","perforante"], bludgeoning:["bludgeoning","contundente"], fire:["fire","fuego"], cold:["cold","frio","hielo"], lightning:["lightning","electric","electrico"], poison:["poison","veneno"], acid:["acid","acido"], necrotic:["necrotic","necrotico"], radiant:["radiant","radiante"], psychic:["psychic","psiquico"], thunder:["thunder","trueno"], force:["force","fuerza"] }; const found = Object.entries(aliases).find(([, names]) => names.includes(value)); if (!found) { speak("Say Options to hear the damage types."); return; } const parts = [...draft.damageParts, { count:draft.pendingDamageCount, die:draft.pendingDamageDie, type:found[0] }]; update({ damageParts:parts, damage:parts.map(p=>String(p.count)+"d"+String(p.die)).join(" + "), damageType:parts.map(p=>p.type).join(" + ") }); setStep("addDamage"); return; }
    if (step === "addDamage") { if (/^(yes|yeah|y|si|sí)$/.test(value)) { update({pendingDamageCount:1,pendingDamageDie:6}); setStep("damageCount"); return; } if (/^(no|nope)$/.test(value)) { setStep("effect"); return; } speak("Please say yes or no."); return; }
    setAnswer(raw); next(raw);
  };
  useEffect(() => {
    if (!open || typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const message = step === "review"
      ? (spanish
        ? `Revisa el objeto. Nombre: ${draft.name}. Tipo: ${TYPES.find(type => type.value === draft.kind)?.label}. Daño: ${draft.damage || "ninguno"} ${draft.damageType}. Clase de armadura: ${draft.armorClass || "no aplica"}. Efecto: ${draft.effect || "ninguno"}. Pulsa confirmar para añadirlo.`
        : `Review the item. Name: ${draft.name}. Type: ${TYPES.find(type => type.value === draft.kind)?.label}. Damage: ${draft.damage || "none"} ${draft.damageType}. Armor class: ${draft.armorClass || "not applicable"}. Effect: ${draft.effect || "none"}. Choose confirm to add it.`)
      : prompt;
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = language;
    window.speechSynthesis.speak(utterance);
    return () => window.speechSynthesis.cancel();
  }, [open, step, language, prompt, draft]);
  const close = () => { recognitionRef.current?.stop(); recognitionRef.current = null; setListening(false); onOpenChange(false); };
  const update = (patch: Partial<Draft>) => setDraft(current => ({ ...current, ...patch }));
  const next = (raw = answer) => {
    const value = raw.trim();
    setError("");
    if (step === "name") {
      if (!value) { setError("Please provide an item name."); return; }
      update({ name: value }); setAnswer(""); setStep("type"); return;
    }
    if (step === "type") {
      const v = normalize(value);
      const found = TYPES.find(type => normalize(type.value) === v || normalize(type.label) === v || (type.value === "weapon" && /weapon|arma/.test(v)) || (type.value === "armor" && /armor|armadura/.test(v)) || (type.value === "shield" && /shield|escudo/.test(v)) || (type.value === "magic" && /magic|magico|mágico/.test(v)) || (type.value === "consumable" && /consumable|consumible/.test(v)) || (type.value === "other" && /other|otro/.test(v)));
      if (!found) { setError("Choose weapon, armor, shield, magic item, consumable, or other."); return; }
      update({ kind: found.value }); setAnswer("");
      setStep(found.value === "armor" || found.value === "shield" ? "armorClass" : "damageCount"); return;
    }
    if (step === "armorClass") {
      if (/^(skip|none|no|omitir|ninguno|ninguna)$/i.test(value) && draft.kind === "armor") { setError("Custom armor needs an AC value to calculate your armor class."); return; }
      if (!/^(skip|none|no|omitir|ninguno|ninguna)$/i.test(value)) {
        const number = value.match(/\+?\d+/);
        if (!number) { setError("Say an AC value such as 12, +2, or light 12."); return; }
        const category = /heavy|pesada/.test(normalize(value)) ? "heavy" : /medium|media/.test(normalize(value)) ? "medium" : "light";
        update({ armorClass: number[0].replace(/^\+/, ""), armorCategory: category });
      } else update({ armorClass: "", armorCategory: "light" });
      setAnswer(""); setStep("effect"); return;
    }
    if (step === "effect") {
      update({ effect: /^(none|no effect|ninguno|ninguna|sin efecto)$/i.test(value) ? "" : value });
      setAnswer(""); setStep("review"); return;
    }
  };
  const listen = () => {
    const Constructor = (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;
    if (!Constructor) { setError("Speech recognition is unavailable. You can type the answer instead."); return; }
    recognitionRef.current?.stop();
    const recognition = new Constructor();
    recognition.lang = language; recognition.continuous = false; recognition.interimResults = false;
    recognition.onresult = event => { const text = event.results[0]?.[0]?.transcript?.trim() ?? ""; setListening(false); recognitionRef.current = null; handleTranscript(text); };
    recognition.onerror = () => { setListening(false); setError("I couldn't hear that. Please try again or type your answer."); };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition; setError(""); setListening(true);
    try { recognition.start(); } catch { setListening(false); setError("I couldn't start the microphone."); }
  };
  const add = () => {
    const type = TYPES.find(candidate => candidate.value === draft.kind)!;
    const details: [string, string][] = [];
    if (draft.kind === "weapon") details.push(["Category", "Simple Melee"]);
    if (draft.kind === "armor") {
      details.push(["Category", draft.armorCategory === "light" ? "Light Armor" : draft.armorCategory === "medium" ? "Medium Armor" : "Heavy Armor"]);
      if (draft.armorClass) details.push(["Armor Class", draft.armorClass]);
    }
    if (draft.kind === "shield" && draft.armorClass) details.push(["Armor Class", draft.armorClass]);
    const description = [draft.effect, draft.kind === "magic" ? "Magic item." : "", draft.kind === "consumable" ? "Consumable item." : ""].filter(Boolean).join("\n");
    onComplete({
      id: `hb:${uid()}`, source: "homebrew", category: type.category, name: draft.name,
      description, details, ...(draft.damage ? { damage: draft.damage } : {}),
      ...(draft.damageType ? { damageType: draft.damageType } : {}),
      ...(draft.damageParts.length ? { damageParts: draft.damageParts.map(part => ({ damage: String(part.count) + "d" + String(part.die), damageType: part.type })) } : {}),
      effects: draft.effect,
    });
    setDraft({ name: "", kind: "other", damage: "", damageType: "", damageParts: [], pendingDamageCount: 1, pendingDamageDie: 6, armorClass: "", armorCategory: "light", effect: "" });
    setAnswer(""); setStep("name"); close();
  };
  return (
    <Dialog open={open} onOpenChange={value => { if (!value) close(); }}>
      <DialogContent onInteractOutside={event => event.preventDefault()} onEscapeKeyDown={event => event.preventDefault()} className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{spanish ? "Crear objeto personalizado" : "Create custom item"}</DialogTitle><DialogDescription>{prompt}</DialogDescription></DialogHeader>
        {step !== "review" ? (
          <div className="flex flex-col gap-3">
            {step === "type" ? (
              <div className="grid grid-cols-2 gap-2">{TYPES.map(type => <Button key={type.value} type="button" variant={draft.kind === type.value ? "default" : "outline"} onClick={() => { update({ kind: type.value }); setAnswer(type.label); }}>{type.label}</Button>)}</div>
            ) : step === "damageCount" ? (
              <div className="grid grid-cols-5 gap-2">{Array.from({length:10},(_,i)=>i+1).map(n=><Button key={n} type="button" variant="outline" onClick={()=>{update({pendingDamageCount:n});setStep("damageDie");}}>{n}</Button>)}</div>
            ) : step === "damageDie" ? (
              <div className="grid grid-cols-5 gap-2">{DICE_TYPES.map(n=><Button key={n} type="button" variant="outline" onClick={()=>{update({pendingDamageDie:n});setStep("damageType");}}>d{n}</Button>)}</div>
            ) : step === "damageType" ? (
              <div className="grid grid-cols-2 gap-2">{DAMAGE_TYPES.map(type=><Button key={type} type="button" variant="outline" onClick={()=>{const part={count:draft.pendingDamageCount,die:draft.pendingDamageDie,type:type.toLowerCase()};const parts=[...draft.damageParts,part];update({damageParts:parts,damage:parts.map(p=>String(p.count)+"d"+String(p.die)).join(" + "),damageType:parts.map(p=>p.type).join(" + ")});setStep("addDamage");}}>{type}</Button>)}</div>
            ) : step === "addDamage" ? (
              <div className="grid grid-cols-2 gap-2"><Button type="button" onClick={()=>{update({pendingDamageCount:1,pendingDamageDie:6});setStep("damageCount");}}>Yes, add another</Button><Button type="button" variant="outline" onClick={()=>setStep("effect")}>No, continue</Button></div>
            ) : (
              <input autoFocus value={answer} onChange={event => setAnswer(event.target.value)} onKeyDown={event => { if (event.key === "Enter") next(); }} placeholder={spanish ? "Escribe o dicta tu respuesta" : "Type or dictate your answer"} className="squire-input w-full" />
            )}
            {step === "damageCount" && <Button type="button" variant="ghost" onClick={()=>{update({damageParts:[],damage:"",damageType:""});setStep("effect");}}>No damage</Button>}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => speak(prompt)}>Repeat</Button>
              <Button type="button" variant="outline" onClick={information}>Information</Button>
              <Button type="button" variant="outline" onClick={showOptions}>Options</Button>
              <Button type="button" variant="outline" onClick={listen} disabled={listening}><Mic className="mr-2 size-4" />{listening ? "Listening…" : "Speak"}</Button>
              {listening && <Button type="button" variant="outline" onClick={() => recognitionRef.current?.stop()}><Square className="mr-2 size-4" />Stop</Button>}
              {step !== "name" && <Button type="button" variant="ghost" onClick={() => { setAnswer(""); setStep(step === "review" ? "effect" : step === "effect" ? (draft.kind === "armor" || draft.kind === "shield" ? "armorClass" : "addDamage") : step === "damageCount" ? "type" : step === "damageDie" ? "damageCount" : step === "damageType" ? "damageDie" : step === "addDamage" ? "damageType" : step === "armorClass" ? "type" : "name"); }}>Back</Button>}
              <Button type="button" onClick={() => next()}>{spanish ? "Continuar" : "Continue"}</Button>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="font-semibold">Name</dt><dd>{draft.name}</dd>
              <dt className="font-semibold">Type</dt><dd>{TYPES.find(type => type.value === draft.kind)?.label}</dd>
              {draft.damage && <><dt className="font-semibold">Damage</dt><dd>{draft.damage} {draft.damageType}</dd></>}
              {draft.armorClass && <><dt className="font-semibold">AC</dt><dd>{draft.armorClass}</dd></>}
              {draft.effect && <><dt className="font-semibold">Effect</dt><dd>{draft.effect}</dd></>}
            </dl>
            <p className="text-sm text-muted-foreground">The item will be saved to your custom catalog and added to this character's backpack. You can equip it afterward.</p>
            <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setStep("effect")}>Back</Button><Button type="button" onClick={add}>Confirm and add item</Button></div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
