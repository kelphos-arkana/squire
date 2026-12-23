import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { localizeVoiceMessage } from "@/lib/voice-localization";
import type { CatalogEntry, CategoryId } from "@/lib/catalog";
import { uid } from "@/lib/character";

type ItemKind = "weapon" | "rangedWeapon" | "ammo" | "armor" | "shield" | "magic" | "consumable" | "other";
type Step = "name" | "type" | "ammoType" | "quantity" | "damageCount" | "damageDie" | "damageType" | "addDamage" | "armorClass" | "effect" | "review";
type Props = { open: boolean; onOpenChange: (open: boolean) => void; language: "en-US" | "es-MX"; onComplete: (entry: CatalogEntry) => void; voiceMode?: boolean };

const TYPES: { value: ItemKind; label: string; category: CategoryId }[] = [
  { value: "weapon", label: "Melee weapon", category: "weapon" },
  { value: "rangedWeapon", label: "Ranged weapon", category: "weapon" },
  { value: "ammo", label: "Ammo", category: "gear" },
  { value: "armor", label: "Armor", category: "armor" },
  { value: "shield", label: "Shield", category: "shield" },
  { value: "magic", label: "Magic item", category: "gear" },
  { value: "consumable", label: "Consumable", category: "gear" },
  { value: "other", label: "Other", category: "otherEquipment" },
];
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const NUMBER_WORDS: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", uno: "1", una: "1", dos: "2", tres: "3", cuatro: "4", cinco: "5", seis: "6", siete: "7", ocho: "8", nueve: "9", diez: "10" };
const DICE_TYPES = [4, 6, 8, 10, 12];
const DAMAGE_TYPES = ["Slashing", "Piercing", "Bludgeoning", "Fire", "Cold", "Lightning", "Poison", "Acid", "Necrotic", "Radiant", "Psychic", "Thunder", "Force"];
const DAMAGE_TYPE_ES = ["Cortante", "Perforante", "Contundente", "Fuego", "Frío", "Relámpago", "Veneno", "Ácido", "Necrótico", "Radiante", "Psíquico", "Trueno", "Fuerza"];
const prompts: Record<Step, string> = {
  name: "What is the item's name?",
  type: "What type of item is it? Melee weapon, ranged weapon, ammo, armor, shield, magic item, consumable, or other.",
  ammoType: "What ammunition does it use? Arrows, bolts, darts, sling bullets, needles, or another type.",
  quantity: "How many units of ammunition do you have?",
  damageCount: "How many damage dice? Choose one to ten.", damageDie: "Choose d4, d6, d8, d10, or d12.", damageType: "Choose the damage type from the list.", addDamage: "Add another damage type? Say yes or no.",
  armorClass: "What armor class does it provide? For armor, include its category: light, medium, or heavy. For a shield, say its AC bonus, usually 2. Say skip if unknown.",
  effect: "Describe the item's effect, or say none.",
  review: "Review the item details before adding it.",
};
const spanishPrompts: Record<Step, string> = {
  name: "¿Cómo se llama el objeto?",
  type: "¿Qué tipo de objeto es? Arma cuerpo a cuerpo, arma a distancia, munición, armadura, escudo, objeto mágico, consumible u otro.",
  ammoType: "¿Qué tipo de munición utiliza? Flechas, saetas, dardos, balas de honda, agujas u otro tipo.",
  quantity: "¿Cuántas unidades de munición tienes?",
  damageCount: "¿Cuántos dados de daño? Elige del uno al diez.", damageDie: "Elige d4, d6, d8, d10 o d12.", damageType: "Elige el tipo de daño de la lista.", addDamage: "¿Agregar otro tipo de daño? Di sí o no.",
  armorClass: "¿Qué clase de armadura proporciona? Para armadura, incluye ligera, media o pesada. Para escudo, di su bonificación de CA, normalmente 2. Di omitir si no lo sabes.",
  effect: "Describe el efecto del objeto o di ninguno.",
  review: "Revisa los datos antes de añadir el objeto.",
};
type Draft = { name: string; kind: ItemKind; ammoType: string; quantity: string; damage: string; damageType: string; damageParts: { count: number; die: number; type: string }[]; pendingDamageCount: number; pendingDamageDie: number; armorClass: string; armorCategory: "light" | "medium" | "heavy"; effect: string };
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

export function VoiceCustomItemCreation({ open, onOpenChange, language, onComplete, voiceMode = true }: Props) {
  const [step, setStep] = useState<Step>("name");
  const [draft, setDraft] = useState<Draft>({ name: "", kind: "other", ammoType: "Arrows", quantity: "20", damage: "", damageType: "", damageParts: [], pendingDamageCount: 1, pendingDamageDie: 6, armorClass: "", armorCategory: "light", effect: "" });
  const [answer, setAnswer] = useState("");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const recognitionRef = useRef<Recognition | null>(null);
  const spanish = language === "es-MX";
  const prompt = (spanish ? spanishPrompts : prompts)[step];
  const speak = (message: string) => {
    const localizedMessage = localizeVoiceMessage(message, language);
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(localizedMessage); utterance.lang = language; window.speechSynthesis.speak(utterance);
  };
  const information = () => {
    const messages: Record<Step, string> = {
      name: spanish ? "Di el nombre que quieres darle al objeto." : "Say the name you want to give this item.",
      type: spanish ? "El tipo determina cómo Squire trata el objeto. Las armas generan ataques; las armaduras y escudos modifican la clase de armadura; los demás se guardan en la mochila." : "The type determines how Squire handles the item. Weapons create attacks; armor and shields affect armor class; other items are stored in the backpack.",
      ammoType: spanish ? "Indica qué tipo de munición utiliza el arma o qué tipo de munición es este objeto." : "Say what ammunition the weapon uses or what type of ammunition this item is.",
      quantity: spanish ? "Indica cuántas unidades tienes." : "Say how many units you have.",
      damageCount: spanish ? "Di cuántos dados de daño quieres." : "Say how many damage dice.", damageDie: spanish ? "Elige un dado de cuatro, seis, ocho, diez o doce caras." : "Choose d4, d6, d8, d10, or d12.", damageType: spanish ? "Elige el tipo de daño de la lista." : "Choose a damage type.", addDamage: spanish ? "Di sí para agregar otro tipo de daño o no para continuar." : "Say yes or no.",
      armorClass: spanish ? "Para armadura, indica la clase de armadura y si es ligera, media o pesada. Para escudo, indica su bonificación." : "For armor, give its armor class and whether it is light, medium, or heavy. For a shield, give its bonus.",
      effect: spanish ? "Describe qué hace el objeto. El efecto se guarda como descripción; todavía no automatiza reglas especiales." : "Describe what the item does. The effect is saved as a description; special rules are not automated yet.",
      review: spanish ? "Revisa el resumen y confirma para guardar el objeto." : "Review the summary and confirm to save the item.",
    }; speak(messages[step]);
  };
  const showOptions = () => {
    if (step === "type") { const labels = spanish ? ["Arma cuerpo a cuerpo", "Arma a distancia", "Munición", "Armadura", "Escudo", "Objeto mágico", "Consumible", "Otro"] : TYPES.map(type => type.label); speak((spanish ? "Tipos disponibles: " : "Available types: ") + labels.map((label, index) => (index + 1) + ": " + label).join(". ") + ". Say the number or name."); }
    else if (step === "ammoType") speak(spanish ? "Flechas, saetas o virotes, dardos, balas de honda, agujas o cualquier otro tipo." : "Arrows, bolts, darts, sling bullets, needles, or any other ammunition type.");
    else if (step === "quantity") speak(spanish ? "Di la cantidad como un número." : "Say the quantity as a number.");
    else if (step === "damageCount") speak(spanish ? "Uno, dos, tres, cuatro, cinco, seis, siete, ocho, nueve o diez." : "One, two, three, four, five, six, seven, eight, nine, ten.");
    else if (step === "damageDie") speak("d4, d6, d8, d10, d12.");
    else if (step === "damageType") speak((spanish ? DAMAGE_TYPE_ES : DAMAGE_TYPES).join(", "));
    else if (step === "addDamage") speak(spanish ? "Di sí para agregar otro tipo de daño, o no para continuar." : "Say yes to add another damage type, or no to continue.");
    else if (step === "armorClass") speak(spanish ? "Armadura ligera, media o pesada con su clase de armadura. Escudo con su bonificación, normalmente dos." : "Light, medium, or heavy armor with its armor class. Shield with its bonus, usually two.");
    else speak(prompt);
  };
  const handleTranscript = (raw: string) => {
    const value = normalize(raw);
    const englishCommand = /^(please|can you|could you|show|open|close|what|how|who|which|where|tell me|list|use|create|new|cancel|stop|repeat|again|back|previous|information|info|options|option|help|choose|say|roll|cast|equip|add|remove|confirm|yes|no)\\b/;
    const spanishCommand = /^(por favor|puedes|podrias|muestra|abre|cierra|que|como|quien|cual|donde|dime|lista|usa|crear|nueva|nuevo|cancelar|cancela|repite|repetir|atras|regresar|anterior|informacion|opciones|opcion|ayuda|elige|di|tira|lanza|equipa|agrega|quita|confirmar|si|no)\\b/;
    if (spanish && englishCommand.test(value) && !spanishCommand.test(value)) { speak("Squire is set to Spanish. Please give the command in Spanish."); return; }
    if (!spanish && spanishCommand.test(value) && !englishCommand.test(value)) { speak("Squire is set to English. Please give the command in English."); return; }
    if (/^(information|info|informacion)$/.test(value)) { information(); return; }
    if (/^(options|option|opciones|opcion)$/.test(value)) { showOptions(); return; }
    if (/^(repeat|again|repite|repetir)$/.test(value)) { speak(prompt); return; }
    if (/^(cancel|cancel creation|cancelar|cancela)$/.test(value)) { close(); return; }
    if (/^(back|go back|atras|regresar)$/.test(value)) { setAnswer(""); setStep(step === "type" ? "name" : step === "ammoType" ? "type" : step === "quantity" ? "ammoType" : step === "damageCount" ? (draft.kind === "rangedWeapon" ? "ammoType" : "type") : step === "damageDie" ? "damageCount" : step === "damageType" ? "damageDie" : step === "addDamage" ? "damageType" : step === "armorClass" ? "type" : "effect"); return; }
    if (step === "type") {
      const words = ["one", "two", "three", "four", "five", "six", "seven", "eight", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho"];
      const wordIndex = words.indexOf(value); const numeric = Number.parseInt(value, 10);
      const index = Number.isInteger(numeric) && numeric >= 1 && numeric <= TYPES.length ? numeric - 1 : wordIndex >= 0 ? wordIndex % 8 : -1;
      const aliases: Record<ItemKind, string[]> = { weapon: ["weapon", "melee weapon", "arma", "arma cuerpo a cuerpo"], rangedWeapon: ["ranged weapon", "ranged", "arma a distancia", "arma distancia"], ammo: ["ammo", "ammunition", "municion", "municiones"], armor: ["armor", "armour", "armadura", "armaduras"], shield: ["shield", "shields", "escudo", "escudos"], magic: ["magic", "magic item", "objeto magico"], consumable: ["consumable", "consumible", "potion"], other: ["other", "otro", "otra cosa"] };
      const found = index >= 0 ? TYPES[index] : TYPES.find(type => aliases[type.value].includes(value) || normalize(type.label) === value);
      if (!found) { speak(spanish ? "No reconocí el tipo. Di Options para escuchar la lista." : "I did not recognize that type. Say Options to hear the list."); return; }
      update({ kind: found.value }); setAnswer(""); setStep(found.value === "armor" || found.value === "shield" ? "armorClass" : found.value === "ammo" || found.value === "rangedWeapon" ? "ammoType" : "damageCount"); return;
    }
    if (step === "ammoType") { if (!raw.trim()) { speak("Please provide an ammunition type."); return; } update({ ammoType: raw.trim() }); setAnswer(""); setStep(draft.kind === "ammo" ? "quantity" : "damageCount"); return; }
    if (step === "quantity") { const n = Number.parseInt(NUMBER_WORDS[value] ?? value, 10); if (!Number.isInteger(n) || n < 1 || n > 9999) { speak("Choose a quantity between one and 9999."); return; } update({ quantity: String(n) }); setStep("effect"); return; }
    if (step === "damageCount") { const n = Number.parseInt(NUMBER_WORDS[value] ?? value, 10); if (!Number.isInteger(n) || n < 1 || n > 10) { speak(spanish ? "Elige un número del uno al diez." : "Choose a number from one to ten."); return; } update({ pendingDamageCount: n }); setStep("damageDie"); return; }
    if (step === "damageDie") { const n = Number(value.replace(/[^0-9]/g, "") || NUMBER_WORDS[value] || 0); if (![4,6,8,10,12].includes(n)) { speak(spanish ? "Elige d4, d6, d8, d10 o d12." : "Choose d4, d6, d8, d10, or d12."); return; } update({ pendingDamageDie: n }); setStep("damageType"); return; }
    if (step === "damageType") { const aliases: Record<string,string[]> = { slashing:["slashing","slash","flashing","is flashing","cortante"], piercing:["piercing","pierce","perforante"], bludgeoning:["bludgeoning","contundente"], fire:["fire","fuego"], cold:["cold","frio","hielo"], lightning:["lightning","electric","electrico"], poison:["poison","veneno"], acid:["acid","acido"], necrotic:["necrotic","necrotico"], radiant:["radiant","radiante"], psychic:["psychic","psiquico"], thunder:["thunder","trueno"], force:["force","fuerza"] }; const found = Object.entries(aliases).find(([, names]) => names.includes(value)); if (!found) { speak(spanish ? "Di Opciones para escuchar los tipos de daño." : "Say Options to hear the damage types."); return; } const parts = [...draft.damageParts, { count:draft.pendingDamageCount, die:draft.pendingDamageDie, type:found[0] }]; update({ damageParts:parts, damage:parts.map(p=>String(p.count)+"d"+String(p.die)).join(" + "), damageType:parts.map(p=>p.type).join(" + ") }); setStep("addDamage"); return; }
    if (step === "addDamage") { if (/^(yes|yeah|y|si|sí)$/.test(value)) { update({pendingDamageCount:1,pendingDamageDie:6}); setStep("damageCount"); return; } if (/^(no|nope)$/.test(value)) { setStep("effect"); return; } speak(spanish ? "Di sí o no." : "Please say yes or no."); return; }
    setAnswer(raw); next(raw);
  };
  useEffect(() => {
    if (!voiceMode || !open || typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const message = step === "review"
      ? (spanish
        ? `Revisa el objeto. Nombre: ${draft.name}. Tipo: ${TYPES.find(type => type.value === draft.kind)?.label}. Munición: ${draft.ammoType}. Cantidad: ${draft.quantity}. Daño: ${draft.damage || "ninguno"} ${draft.damageType}. Clase de armadura: ${draft.armorClass || "no aplica"}. Efecto: ${draft.effect || "ninguno"}. Pulsa confirmar para añadirlo.`
        : `Review the item. Name: ${draft.name}. Type: ${TYPES.find(type => type.value === draft.kind)?.label}. Ammo: ${draft.ammoType}. Quantity: ${draft.quantity}. Damage: ${draft.damage || "none"} ${draft.damageType}. Armor class: ${draft.armorClass || "not applicable"}. Effect: ${draft.effect || "none"}. Choose confirm to add it.`)
      : prompt;
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = language;
    window.speechSynthesis.speak(utterance);
    return () => window.speechSynthesis.cancel();
  }, [open, step, language, prompt, draft, voiceMode]);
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
      const found = TYPES.find(type => normalize(type.value) === v || normalize(type.label) === v) ?? TYPES.find(type => (type.value === "weapon" && /^(weapon|arma|melee weapon|arma cuerpo a cuerpo)$/.test(v)) || (type.value === "rangedWeapon" && /^(ranged|ranged weapon|arma a distancia)$/.test(v)) || (type.value === "ammo" && /^(ammo|ammunition|municion)$/.test(v)) || (type.value === "armor" && /armor|armadura/.test(v)) || (type.value === "shield" && /shield|escudo/.test(v)) || (type.value === "magic" && /magic|magico/.test(v)) || (type.value === "consumable" && /consumable|consumible/.test(v)) || (type.value === "other" && /other|otro/.test(v)));
      if (!found) { setError("Choose melee weapon, ranged weapon, ammo, armor, shield, magic item, consumable, or other."); return; }
      update({ kind: found.value }); setAnswer("");
      setStep(found.value === "armor" || found.value === "shield" ? "armorClass" : found.value === "ammo" || found.value === "rangedWeapon" ? "ammoType" : "damageCount"); return;
    }
    if (step === "ammoType") { if (!value) { setError("Provide an ammunition type."); return; } update({ ammoType: value }); setAnswer(draft.kind === "ammo" ? draft.quantity : ""); setStep(draft.kind === "ammo" ? "quantity" : "damageCount"); return; }
    if (step === "quantity") { const n = Number.parseInt(value, 10); if (!Number.isInteger(n) || n < 1 || n > 9999) { setError("Enter a quantity from 1 to 9999."); return; } update({ quantity: String(n) }); setAnswer(""); setStep("effect"); return; }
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
    if (draft.kind === "rangedWeapon") { details.push(["Category", "Simple Ranged"]); details.push(["Ammo", draft.ammoType]); }
    if (draft.kind === "ammo") { details.push(["Item Type", "Ammo"]); details.push(["Ammo Type", draft.ammoType]); }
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
      ...(draft.kind === "ammo" ? { ammoQuantity: Number(draft.quantity) || 1 } : {}),
    });
    setDraft({ name: "", kind: "other", ammoType: "Arrows", quantity: "20", damage: "", damageType: "", damageParts: [], pendingDamageCount: 1, pendingDamageDie: 6, armorClass: "", armorCategory: "light", effect: "" });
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
            ) : step === "ammoType" ? (
              <><div className="grid grid-cols-2 gap-2">{(spanish ? ["Flechas", "Saetas", "Dardos", "Balas de honda", "Agujas", "Piedras"] : ["Arrows", "Bolts", "Darts", "Sling bullets", "Needles", "Stones"]).map(value => <Button key={value} type="button" variant="outline" onClick={() => { update({ ammoType: value }); setAnswer(draft.kind === "ammo" ? draft.quantity : ""); setStep(draft.kind === "ammo" ? "quantity" : "damageCount"); }}>{value}</Button>)}</div><input value={answer} onChange={event => setAnswer(event.target.value)} placeholder={spanish ? "Otro tipo de munición" : "Other ammunition type"} className="squire-input w-full" /></>
            ) : step === "quantity" ? (
              <input autoFocus inputMode="numeric" value={answer} onChange={event => setAnswer(event.target.value)} placeholder={spanish ? "Cantidad" : "Quantity"} className="squire-input w-full" />
            ) : step === "damageCount" ? (
              <div className="grid grid-cols-5 gap-2">{Array.from({length:10},(_,i)=>i+1).map(n=><Button key={n} type="button" variant="outline" onClick={()=>{update({pendingDamageCount:n});setStep("damageDie");}}>{n}</Button>)}</div>
            ) : step === "damageDie" ? (
              <div className="grid grid-cols-5 gap-2">{DICE_TYPES.map(n=><Button key={n} type="button" variant="outline" onClick={()=>{update({pendingDamageDie:n});setStep("damageType");}}>d{n}</Button>)}</div>
            ) : step === "damageType" ? (
              <div className="grid grid-cols-2 gap-2">{DAMAGE_TYPES.map((type,index)=><Button key={type} type="button" variant="outline" onClick={()=>{const part={count:draft.pendingDamageCount,die:draft.pendingDamageDie,type:type.toLowerCase()};const parts=[...draft.damageParts,part];update({damageParts:parts,damage:parts.map(p=>String(p.count)+"d"+String(p.die)).join(" + "),damageType:parts.map(p=>p.type).join(" + ")});setStep("addDamage");}}>{spanish ? DAMAGE_TYPE_ES[index] : type}</Button>)}</div>
            ) : step === "addDamage" ? (
              <div className="grid grid-cols-2 gap-2"><Button type="button" onClick={()=>{update({pendingDamageCount:1,pendingDamageDie:6});setStep("damageCount");}}>{spanish ? "Sí, agregar otro" : "Yes, add another"}</Button><Button type="button" variant="outline" onClick={()=>setStep("effect")}>{spanish ? "No, continuar" : "No, continue"}</Button></div>
            ) : (
              <input autoFocus value={answer} onChange={event => setAnswer(event.target.value)} onKeyDown={event => { if (event.key === "Enter") next(); }} placeholder={spanish ? "Escribe o dicta tu respuesta" : "Type or dictate your answer"} className="squire-input w-full" />
            )}
            {step === "damageCount" && <Button type="button" variant="ghost" onClick={()=>{update({damageParts:[],damage:"",damageType:""});setStep("effect");}}>{spanish ? "Sin daño" : "No damage"}</Button>}
            <div className="flex flex-wrap gap-2">
              {voiceMode && <>
              <Button type="button" variant="outline" onClick={() => speak(prompt)}>Repeat</Button>
              <Button type="button" variant="outline" onClick={information}>Information</Button>
              <Button type="button" variant="outline" onClick={showOptions}>Options</Button>
              <Button type="button" variant="outline" onClick={listen} disabled={listening}><Mic className="mr-2 size-4" />{listening ? "Listening…" : "Speak"}</Button>
              {listening && <Button type="button" variant="outline" onClick={() => recognitionRef.current?.stop()}><Square className="mr-2 size-4" />Stop</Button>}
              </>}
              {step !== "name" && <Button type="button" variant="ghost" onClick={() => { setAnswer(""); setStep(step === "review" ? "effect" : step === "effect" ? (draft.kind === "armor" || draft.kind === "shield" ? "armorClass" : draft.kind === "ammo" ? "quantity" : "addDamage") : step === "quantity" ? "ammoType" : step === "ammoType" ? "type" : step === "damageCount" ? (draft.kind === "rangedWeapon" ? "ammoType" : "type") : step === "damageDie" ? "damageCount" : step === "damageType" ? "damageDie" : step === "addDamage" ? "damageType" : step === "armorClass" ? "type" : "name"); }}>Back</Button>}
              <Button type="button" onClick={() => next()}>{spanish ? "Continuar" : "Continue"}</Button>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="font-semibold">Name</dt><dd>{draft.name}</dd>
              <dt className="font-semibold">Type</dt><dd>{TYPES.find(type => type.value === draft.kind)?.label}</dd>
              {(draft.kind === "ammo" || draft.kind === "rangedWeapon") && <><dt className="font-semibold">Ammo</dt><dd>{draft.ammoType}</dd></>}
              {draft.kind === "ammo" && <><dt className="font-semibold">Quantity</dt><dd>{draft.quantity}</dd></>}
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
