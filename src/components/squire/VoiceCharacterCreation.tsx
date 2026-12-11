import { useEffect, useRef, useState } from "react";
import { Languages, Mic, Square } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ABILITIES, SKILLS, type AbilityKey } from "@/lib/character";
import { allEntries, homebrewStore, type CatalogEntry } from "@/lib/catalog";
import { SRD, SUBCLASS_LEVELS } from "@/lib/srd";
import { getSpellcastingProgress } from "@/lib/spell-progression";
import { abilityModifier } from "@/lib/statistics";
import type { HitPointResult } from "./HitPointSetup";
import type { InitialSpellSelectionData } from "./InitialSpellSelection";

type AbilityMethod = "manual" | "rolling" | "pointBuy" | "standardArray";
type VoiceStep = string;
export type VoiceCreationDraft = {
  name: string; className: string; race: string; subrace: string; background: string; alignment: string; level: string; subclass: string;
  abilityMethod: AbilityMethod; abilityScores: Record<AbilityKey, number>; abilityRollTotals: number[]; abilityChoices: AbilityKey[];
  classSkills: string[]; startingEquipmentSelections: Record<string, string[]>; hitPoints?: HitPointResult; spellSelections: InitialSpellSelectionData[];
};
type Props = { open: boolean; onOpenChange: (open: boolean) => void; onComplete: (draft: VoiceCreationDraft) => void };
const ALIGNMENTS = ["Lawful Good", "Neutral Good", "Chaotic Good", "Lawful Neutral", "True Neutral", "Chaotic Neutral", "Lawful Evil", "Neutral Evil", "Chaotic Evil", "Unaligned"];
const METHODS: { key: AbilityMethod; label: string }[] = [
  { key: "manual", label: "Manual assignment" }, { key: "standardArray", label: "Standard array" },
  { key: "pointBuy", label: "Point buy" }, { key: "rolling", label: "Roll 4d6, drop the lowest" },
];
const costs: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const numbers: Record<string, number> = { one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,uno:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veinte:20 };
const parseNumber = (text: string) => { const digit = text.match(/\d+/)?.[0]; if (digit) return Number(digit); const word = text.split(" ").find((part) => numbers[part] !== undefined); return word ? numbers[word] : NaN; };
const rollScores = () => Array.from({ length: 6 }, () => { const dice = Array.from({ length: 4 }, () => Math.floor(Math.random() * 6) + 1); return dice.reduce((sum, die) => sum + die, 0) - Math.min(...dice); });
const sides = (die: string) => Math.max(2, Number.parseInt(die.replace(/[^0-9]/g, ""), 10) || 8);
const average = (die: string) => Math.ceil(sides(die) / 2) + 1;
const rollDie = (die: string) => Math.floor(Math.random() * sides(die)) + 1;
const abilityKeys = ABILITIES.map((ability) => ability.key);
const abilityLabel = (key: AbilityKey) => ABILITIES.find((ability) => ability.key === key)?.label ?? key;
const entries = () => allEntries(homebrewStore.list());
const getEntry = (category: string, name: string, parent?: string) => entries().find((entry) => entry.category === category && entry.name.toLowerCase() === name.toLowerCase() && (!parent || entry.parent === parent));
const skillChoices = (entry: CatalogEntry | undefined) => {
  const raw = entry?.skillChoices ?? "";
  const match = raw.match(/choose\s+(?:any\s+)?(\d+)/i);
  const count = match ? Number(match[1]) : 0;
  const listed = raw.includes(":") ? raw.slice(raw.indexOf(":") + 1).trim() : "";
  const options = listed ? listed.split(",").map((label) => SKILLS.find((skill) => skill.label.toLowerCase() === label.trim().toLowerCase())?.key).filter((key): key is string => !!key) : SKILLS.map((skill) => skill.key);
  return { count, options };
};
const skillKey = (text: string) => SKILLS.find((skill) => normalize(skill.label) === text || normalize(skill.key) === text)?.key;
const bonusChoices = (d: VoiceCreationDraft) => getEntry("race", d.race)?.abilityBonusChoices ?? getEntry("subrace", d.subrace, d.race)?.abilityBonusChoices;
const finalScores = (d: VoiceCreationDraft) => Object.fromEntries(abilityKeys.map((key) => {
  const fixed = (getEntry("race", d.race)?.abilityBonuses?.[key] ?? 0) + (getEntry("subrace", d.subrace, d.race)?.abilityBonuses?.[key] ?? 0);
  const flexible = d.abilityChoices.includes(key) ? (bonusChoices(d)?.amount ?? 0) : 0;
  return [key, d.abilityScores[key] + fixed + flexible];
})) as Record<AbilityKey, number>;
const progressFor = (d: VoiceCreationDraft) => {
  const entry = getEntry("class", d.className);
  const ability = entry?.spellcasting ?? getSpellcastingProgress(d.className, Number(d.level), 0).ability;
  return getSpellcastingProgress(d.className, Number(d.level), abilityModifier(finalScores(d)[ability] ?? 10));
};
const equipmentChoices = (d: VoiceCreationDraft) => getEntry("class", d.className)?.startingEquipment?.choices ?? [];
const spellOptions = (className: string, level: number) => entries().filter((entry) => entry.category === "spell" && Number(entry.spell?.level ?? 0) === level && (entry.spell?.classes?.some((name) => name.toLowerCase() === className.toLowerCase()) || (entry.source === "homebrew" && (entry.parent ?? "").toLowerCase() === className.toLowerCase()))).sort((a,b) => a.name.localeCompare(b.name));
const spellSelection = (d: VoiceCreationDraft): InitialSpellSelectionData => d.spellSelections.find((selection) => selection.className === d.className) ?? { className: d.className, mode: progressFor(d).mode, spellIds: [], cantripIds: [], preparedIds: [] };

function stepsFor(d: VoiceCreationDraft): VoiceStep[] {
  const subraces = SRD.filter((entry) => entry.category === "subrace" && entry.parent === d.race);
  const subclasses = SRD.filter((entry) => entry.category === "subclass" && entry.parent === d.className);
  const threshold = SUBCLASS_LEVELS[d.className] ?? 3;
  const skillCount = skillChoices(getEntry("class", d.className)).count;
  const steps: string[] = ["name","class","race"];
  if (subraces.length) steps.push("subrace");
  steps.push("background","alignment","level");
  if (Number(d.level) >= threshold && subclasses.length) steps.push("subclass");
  steps.push("abilityMethod");
  abilityKeys.forEach((key) => steps.push("ability:" + key));
  for (let i=0;i<(bonusChoices(d)?.count ?? 0);i++) steps.push("bonus:" + i);
  for (let i=0;i<skillCount;i++) steps.push("skill:" + i);
  equipmentChoices(d).forEach((choice) => {
    if (choice.options) {
      steps.push("equipment:" + choice.id);
      const selected = d.startingEquipmentSelections[choice.id] ?? [];
      const option = choice.options.find((candidate) => candidate.label === selected[0]);
      const pickFrom = option?.pickFrom;
      const count = option?.pickCount ?? 1;
      if (pickFrom) for (let i=0;i<count;i++) steps.push("equipment-pick:" + choice.id + ":" + i);
    } else if (choice.pickFrom) {
      for (let i=0;i<(choice.pickCount ?? 1);i++) steps.push("equipment-pick:" + choice.id + ":" + i);
    }
  });
  steps.push("hpMethod");
  const p = progressFor(d);
  if (p.mode !== "none") {
    if (p.mode === "known") {
      for (let i=0;i<p.spellsKnown;i++) steps.push("spell:main:" + i);
    } else if (p.mode === "spellbook") {
      for (let i=0;i<6+Math.max(0,Number(d.level)-1)*2;i++) steps.push("spell:main:" + i);
      steps.push("spell-count:prepared");
      for (let i=0;i<(spellSelection(d).preparedIds.length);i++) steps.push("spell:prepared:" + i);
    } else {
      steps.push("spell-count:main");
      for (let i=0;i<spellSelection(d).spellIds.length;i++) steps.push("spell:main:" + i);
    }
    for (let i=0;i<p.cantrips;i++) steps.push("spell:cantrip:" + i);
  }
  steps.push("review");
  return steps;
}
const labelFor = (step: string) => {
  if (step.startsWith("ability:")) return abilityLabel(step.split(":")[1] as AbilityKey);
  if (step.startsWith("bonus:")) return "Racial ability bonus " + (Number(step.split(":")[1])+1);
  if (step.startsWith("skill:")) return "Class skill " + (Number(step.split(":")[1])+1);
  if (step.startsWith("equipment")) return "Starting equipment";
  if (step.startsWith("spell-count:")) return "Number of spells";
  if (step.startsWith("spell:")) return step.includes("cantrip") ? "Cantrip" : step.includes("prepared") ? "Prepared spell" : "Spell";
  const labels: Record<string,string> = { name:"Name",class:"Class",race:"Race",subrace:"Subrace",background:"Background",alignment:"Alignment",level:"Character level",subclass:"Subclass",abilityMethod:"Ability score method",hpMethod:"Hit point method",review:"Review character" };
  return labels[step] ?? step;
};

type ResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type ErrorEvent = { error: string };
type Recognition = { lang:string; continuous:boolean; interimResults:boolean; onresult:((event:ResultEvent)=>void)|null; onerror:((event:ErrorEvent)=>void)|null; onend:(()=>void)|null; start:()=>void; stop:()=>void; abort:()=>void };
type SpeechWindow = Window & { SpeechRecognition?:new()=>Recognition; webkitSpeechRecognition?:new()=>Recognition };

export function VoiceCharacterCreation({ open, onOpenChange, onComplete }: Props) {
  const [draft,setDraft] = useState<VoiceCreationDraft>({ name:"",className:"",race:"",subrace:"",background:"",alignment:"",level:"1",subclass:"",abilityMethod:"standardArray",abilityScores:{str:0,dex:0,con:0,int:0,wis:0,cha:0},abilityRollTotals:[],abilityChoices:[],classSkills:[],startingEquipmentSelections:{},spellSelections:[] });
  const [step,setStep] = useState("name");
  const [notice,setNotice] = useState("Creating character. Name?");
  const [heard,setHeard] = useState("");
  const [error,setError] = useState("");
  const [language,setLanguage] = useState<"en-US"|"es-MX">(()=>typeof window!=="undefined"&&window.localStorage.getItem("squire.voice-language")==="es-MX"?"es-MX":"en-US");
  const [listening,setListening] = useState(false);
  const [optionOffset,setOptionOffset] = useState(0);
  const recognitionRef = useRef<Recognition|null>(null);
  const stepRef = useRef("name");
  const draftRef = useRef(draft);
  const update = (next:VoiceCreationDraft) => { draftRef.current=next; setDraft(next); };
  const options = (current:string,d:VoiceCreationDraft):string[] => {
    if(current==="class"||current==="race"||current==="background") return SRD.filter((entry)=>entry.category===current).map((entry)=>entry.name).sort();
    if(current==="subrace") return SRD.filter((entry)=>entry.category==="subrace"&&entry.parent===d.race).map((entry)=>entry.name).sort();
    if(current==="alignment") return ALIGNMENTS;
    if(current==="subclass") return SRD.filter((entry)=>entry.category==="subclass"&&entry.parent===d.className).map((entry)=>entry.name).sort();
    if(current==="level") return Array.from({length:20},(_,i)=>String(i+1));
    if(current==="abilityMethod") return METHODS.map((method)=>method.label);
    if(current==="hpMethod") return ["Use average","Roll hit dice"];
    if(current.startsWith("ability:")) {
      const key=current.split(":")[1] as AbilityKey;
      if(d.abilityMethod==="standardArray") return [15,14,13,12,10,8].filter((value)=>!abilityKeys.some((other)=>other!==key&&d.abilityScores[other]===value)).map(String);
      if(d.abilityMethod==="pointBuy") return Array.from({length:8},(_,i)=>String(i+8));
      if(d.abilityMethod==="rolling") { const remaining=[...d.abilityRollTotals]; abilityKeys.forEach((other)=>{if(other!==key&&d.abilityScores[other]>0){const i=remaining.indexOf(d.abilityScores[other]);if(i>=0)remaining.splice(i,1);}}); return remaining.map(String); }
      return Array.from({length:18},(_,i)=>String(i+3));
    }
    if(current.startsWith("bonus:")) return ABILITIES.filter((ability)=>!d.abilityChoices.includes(ability.key)&&!(bonusChoices(d)?.exclude??[]).includes(ability.key)).map((ability)=>ability.label);
    if(current.startsWith("skill:")) return skillChoices(getEntry("class",d.className)).options.map((key)=>SKILLS.find((skill)=>skill.key===key)?.label??key).filter((label)=>!d.classSkills.includes(skillKey(normalize(label))??""));
    if(current.startsWith("equipment:")||current.startsWith("equipment-pick:")) {
      const id=current.split(":")[1]; const choice=equipmentChoices(d).find((item)=>item.id===id); if(!choice)return [];
      if(current.startsWith("equipment:")) return choice.options?.map((option)=>option.label)??choice.pickFrom??[];
      const selected=d.startingEquipmentSelections[id]??[]; const option=choice.options?.find((item)=>item.label===selected[0]);
      return option?.pickFrom??choice.pickFrom??[];
    }
    if(current==="spell-count:main") { const p=progressFor(d); const available=spellOptions(d.className,1).length; return Array.from({length:Math.min(20,p.preparedLimit,available)+1},(_,i)=>String(i)); }
    if(current==="spell-count:prepared") { const p=progressFor(d); const available=spellSelection(d).spellIds.length; return Array.from({length:Math.min(20,p.preparedLimit,available)+1},(_,i)=>String(i)); }
    if(current.startsWith("spell:")) {
      const parts=current.split(":"); const kind=parts[1]; const index=Number(parts[2]); const selected=spellSelection(d);
      const chosen=kind==="cantrip"?selected.cantripIds:kind==="prepared"?selected.preparedIds:selected.spellIds;
      const p=progressFor(d); const levels=kind==="cantrip"?[0]:Array.from({length:p.maxSpellLevel},(_,i)=>i+1);
      let candidates=levels.flatMap((level)=>spellOptions(d.className,level));
      if(kind==="prepared" && selected.mode==="spellbook") candidates=candidates.filter((entry)=>selected.spellIds.includes(entry.id));
      return candidates.filter((entry)=>!chosen.includes(entry.id)||chosen[index]===entry.id).map((entry)=>entry.name);
    }
    return [];
  };
  const speak=(message:string)=>{setNotice(message);if(!("speechSynthesis"in window)||typeof SpeechSynthesisUtterance==="undefined")return;window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(message);utterance.lang=language;window.speechSynthesis.speak(utterance);};
  const close=()=>{recognitionRef.current?.abort();window.speechSynthesis?.cancel();setListening(false);onOpenChange(false);};
  const finish=(d:VoiceCreationDraft)=>{const message="Character details are ready. Opening the final review form.";setNotice(message);if("speechSynthesis"in window&&typeof SpeechSynthesisUtterance!=="undefined"){window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(message);utterance.lang=language;utterance.onend=()=>{onComplete(d);close();};window.speechSynthesis.speak(utterance);}else{onComplete(d);close();}};
  const prompt=(current:string,d=draftRef.current)=>{
    stepRef.current=current;setStep(current);setOptionOffset(0);
    if(current==="review"){const scores=abilityKeys.map((key)=>abilityLabel(key)+" "+finalScores(d)[key]).join(", ");const skills=d.classSkills.map((key)=>SKILLS.find((skill)=>skill.key===key)?.label??key).join(", ");const spells=d.spellSelections.flatMap((selection)=>[...selection.spellIds,...selection.cantripIds,...selection.preparedIds]).map((id)=>entries().find((entry)=>entry.id===id)?.name).filter(Boolean).join(", ");speak("Final review. "+d.name+". Level "+d.level+" "+d.className+". "+d.race+" "+d.subrace+". Background "+d.background+". Alignment "+d.alignment+". "+scores+". Hit points "+(d.hitPoints?.total??"not set")+". Class skills "+(skills||"none")+". Starting equipment choices complete. Spells "+(spells||"none")+". Say confirm to create the character, or Go back to change an answer.");return;}
    if(current.startsWith("ability:")){const opts=options(current,d);const extra=d.abilityMethod==="standardArray"?" Available scores: "+opts.join(", "):d.abilityMethod==="pointBuy"?" Choose a score from 8 to 15. You have 27 points total.":d.abilityMethod==="rolling"?" Remaining rolls: "+opts.join(", "):" Say a score from 3 to 20.";speak(labelFor(current)+"?"+extra);return;}
    if(current.startsWith("spell:")){speak(labelFor(current)+" "+(Number(current.split(":")[2])+1)+". Say the spell name. Say Options to hear choices.");return;}
    if(current.startsWith("spell-count:")){speak("How many spells do you want to choose? Maximum "+(options(current,d).length-1)+".");return;}
    if(current.startsWith("equipment")){const id=current.split(":")[1];const choice=equipmentChoices(d).find((item)=>item.id===id);speak(choice?.prompt??"Choose your equipment. Say Options to hear choices.");return;}
    if(current.startsWith("bonus:")){speak("Choose an ability for the racial bonus. Available: "+options(current,d).join(", "));return;}
    if(current.startsWith("skill:")){speak("Choose class skill "+(Number(current.split(":")[1])+1)+". Say Options to hear available skills.");return;}
    if(current==="abilityMethod"){speak("Ability score method? Say Manual assignment, Standard array, Point buy, or Roll 4d6 drop the lowest.");return;}
    if(current==="hpMethod"){speak("Hit point method? Say Use average or Roll hit dice.");return;}
    speak(labelFor(current)+"?");
  };
  const nextStep=(current:string,d:VoiceCreationDraft)=>{const list=stepsFor(d);const next=list[list.indexOf(current)+1];prompt(next??"review",d);};
  const info=(current:string)=>current.startsWith("ability:")?"Assign the base score. Racial bonuses are added separately.":current.startsWith("bonus:")?"Choose one of the abilities allowed by your race to receive its flexible bonus.":current.startsWith("skill:")?"Choose a skill proficiency granted by your class.":current.startsWith("equipment")?"Choose the starting equipment option. Squire will ask for any specific weapon selections afterward.":current.startsWith("spell")?"Choose spells known, prepared, or recorded in your spellbook according to your class.":current==="hpMethod"?"Your first level uses the maximum hit die. Later levels use the average or a roll, plus Constitution.":"This section sets an important part of your character. Say Options to hear the available choices.";
  const handle=(raw:string)=>{
    const text=normalize(raw);const current=stepRef.current;const d=draftRef.current;setHeard(raw);setError("");
    if(/^(cancel|cancel creation|stop|cancelar|cancela)$/.test(text)){speak("Creation cancelled.");close();return;}
    if(/^(repeat|again|repite|repetir)$/.test(text)){prompt(current);return;}
    if(/^(go back|back|previous|atras|regresar|anterior)$/.test(text)){const list=stepsFor(d);const i=list.indexOf(current);prompt(i>0?list[i-1]:"name",d);return;}
    if(/^(information|info|informacion)$/.test(text)){speak(info(current));return;}
    if(/^(options|option|opciones|opcion|more options|mas opciones)$/.test(text)){const list=options(current,d);const page=list.slice(optionOffset,optionOffset+8);setOptionOffset(optionOffset+8>=list.length?0:optionOffset+8);speak(page.length?"Options: "+page.join(", ")+(list.length>optionOffset+8?". Say More options to continue.":"."):"There are no options for this step.");return;}
    if(/^(help|ayuda)$/.test(text)){speak("Say your choice, Information, Options, More options, Repeat, Go back, or Cancel creation.");return;}
    if(current==="review"){if(/^(confirm|yes|create|crear|confirmar|si)$/.test(text)){finish(d);return;}speak("Say confirm or Go back.");return;}
    if(current==="name"){if(!raw.trim()){speak("Name?");return;}const next={...d,name:raw.trim()};update(next);nextStep(current,next);return;}
    if(current==="abilityMethod"){
      const method=METHODS.find((item)=>normalize(item.label)===text||(item.key==="rolling"&&text.includes("roll"))||(item.key==="standardArray"&&text.includes("standard"))||(item.key==="pointBuy"&&text.includes("point"))||(item.key==="manual"&&text.includes("manual")));
      if(!method){speak("Choose Manual assignment, Standard array, Point buy, or Roll 4d6 drop the lowest.");return;}
      const rolls=method.key==="rolling"?rollScores():[];
      const scores=method.key==="standardArray"||method.key==="rolling"?{str:0,dex:0,con:0,int:0,wis:0,cha:0}:method.key==="pointBuy"?{str:8,dex:8,con:8,int:8,wis:8,cha:8}:{str:10,dex:10,con:10,int:10,wis:10,cha:10};
      const next={...d,abilityMethod:method.key,abilityScores:scores,abilityRollTotals:rolls,hitPoints:undefined,spellSelections:[]};update(next);nextStep(current,next);return;
    }
    if(current.startsWith("ability:")){
      const key=current.split(":")[1] as AbilityKey;const score=parseNumber(text);
      if(!Number.isInteger(score)){speak("Say a number for "+abilityLabel(key)+".");return;}
      if(d.abilityMethod==="manual"&&(score<3||score>20)){speak("Manual scores must be between 3 and 20.");return;}
      if(d.abilityMethod==="standardArray"&&(![15,14,13,12,10,8].includes(score)||abilityKeys.some((other)=>other!==key&&d.abilityScores[other]===score))){speak("Use each standard array score once: 15, 14, 13, 12, 10, and 8.");return;}
      if(d.abilityMethod==="pointBuy"){if(score<8||score>15){speak("Point buy scores must be between 8 and 15.");return;}const spent=abilityKeys.reduce((sum,other)=>sum+(costs[other===key?score:d.abilityScores[other]]??99),0);if(spent>27){speak("That exceeds the 27 point budget. Choose a lower score.");return;}}
      if(d.abilityMethod==="rolling"){const remaining=[...d.abilityRollTotals];abilityKeys.forEach((other)=>{if(other!==key&&d.abilityScores[other]>0){const i=remaining.indexOf(d.abilityScores[other]);if(i>=0)remaining.splice(i,1);}});if(!remaining.includes(score)){speak("That is not one of your remaining rolls. Remaining: "+remaining.join(", "));return;}}
      const next={...d,abilityScores:{...d.abilityScores,[key]:score},hitPoints:undefined,spellSelections:[]};update(next);nextStep(current,next);return;
    }
    if(current==="level"){const level=parseNumber(text);if(!Number.isInteger(level)||level<1||level>20){speak("Choose a level from 1 to 20.");return;}const next={...d,level:String(level),subclass:"",hitPoints:undefined,spellSelections:[]};update(next);nextStep(current,next);return;}
    if(current==="hpMethod"){
      const rolling=text.includes("roll")||text.includes("tirar")||text.includes("tirada");const avg=text.includes("average")||text.includes("promedio")||text.includes("media");
      if(!rolling&&!avg){speak("Say Use average or Roll hit dice.");return;}
      const hitDie=getEntry("class",d.className)?.hitDie??"d8";const conBonus=(getEntry("race",d.race)?.abilityBonuses?.con??0)+(getEntry("subrace",d.subrace,d.race)?.abilityBonuses?.con??0)+(d.abilityChoices.includes("con")?(bonusChoices(d)?.amount??0):0);
      const conMod=Math.floor(((d.abilityScores.con??10)+conBonus-10)/2);
      const levels=Array.from({length:Number(d.level)},(_,i)=>{const die=i===0?sides(hitDie):rolling?rollDie(hitDie):average(hitDie);return{className:d.className,level:i+1,hitDie,rolls:[die],hp:Math.max(1,die+conMod)};});
      const hitPoints:HitPointResult={method:rolling?"rolling":"average",constitutionModifier:conMod,levels,total:levels.reduce((sum,item)=>sum+item.hp,0)};
      const next={...d,hitPoints};update(next);nextStep(current,next);return;
    }
    if(current==="class"||current==="race"||current==="subrace"||current==="background"||current==="alignment"||current==="subclass"){
      const list=options(current,d);const selected=list.find((choice)=>normalize(choice)===text)??list.find((choice)=>normalize(choice).includes(text)||text.includes(normalize(choice)));
      if(!selected){speak("I couldn't match that choice. Say Options or try again.");return;}
      const key=current==="class"?"className":current;
      const next={...d,[key]:selected,...(current==="class"?{subclass:"",classSkills:[],startingEquipmentSelections:{},hitPoints:undefined,spellSelections:[]} : current==="race"?{subrace:"",abilityChoices:[],hitPoints:undefined,spellSelections:[]} : current==="subrace"?{abilityChoices:[],hitPoints:undefined,spellSelections:[]} : {})} as VoiceCreationDraft;
      update(next);nextStep(current,next);return;
    }
    if(current.startsWith("bonus:")){
      const selected=options(current,d).find((choice)=>normalize(choice)===text||normalize(choice).includes(text));
      if(!selected){speak("Choose one of the available abilities.");return;}
      const key=ABILITIES.find((ability)=>normalize(ability.label)===normalize(selected))!.key;const next={...d,abilityChoices:[...d.abilityChoices,key],hitPoints:undefined,spellSelections:[]};update(next);nextStep(current,next);return;
    }
    if(current.startsWith("skill:")){
      const selected=options(current,d).find((choice)=>normalize(choice)===text||normalize(choice).includes(text)||text.includes(normalize(choice)));const key=selected?skillKey(normalize(selected)):undefined;
      if(!key){speak("Choose one of the available class skills.");return;}
      const next={...d,classSkills:[...d.classSkills,key]};update(next);nextStep(current,next);return;
    }
    if(current.startsWith("equipment")){
      const id=current.split(":")[1];const choice=equipmentChoices(d).find((item)=>item.id===id);const selected=options(current,d).find((choiceName)=>normalize(choiceName)===text||normalize(choiceName).includes(text)||text.includes(normalize(choiceName)));
      if(!choice||!selected){speak("I couldn't match that equipment choice. Say Options.");return;}
      const selection=[...(d.startingEquipmentSelections[id]??[])];
      if(current.startsWith("equipment:"))selection[0]=selected;else selection[Number(current.split(":")[2])+(choice.options?1:0)]=selected;
      const next={...d,startingEquipmentSelections:{...d.startingEquipmentSelections,[id]:selection}};update(next);nextStep(current,next);return;
    }
    if(current.startsWith("spell-count:")){
      const count=parseNumber(text);const max=options(current,d).length-1;
      if(!Number.isInteger(count)||count<0||count>max){speak("Choose a number from zero to "+max+".");return;}
      const kind=current.split(":")[1];const previous=spellSelection(d);
      const nextSelection={...previous,[kind==="prepared"?"preparedIds":"spellIds"]:Array(count).fill("__pending__")};
      const next={...d,spellSelections:[...d.spellSelections.filter((item)=>item.className!==d.className),nextSelection]};update(next);
      const nextId=count?("spell:"+(kind==="prepared"?"prepared":"main")+":0"):stepsFor(next)[stepsFor(next).indexOf(current)+1];
      prompt(nextId??"review",next);return;
    }
    if(current.startsWith("spell:")){
      const parts=current.split(":");const kind=parts[1];const index=Number(parts[2]);const list=options(current,d);
      const selected=list.find((choice)=>normalize(choice)===text||normalize(choice).includes(text)||text.includes(normalize(choice)));
      const entry=selected?spellOptions(d.className,kind==="cantrip"?0:progressFor(d).maxSpellLevel).find((item)=>item.name===selected)??entries().find((item)=>item.category==="spell"&&item.name===selected):undefined;
      if(!entry){speak("I couldn't match that spell. Say Options or try again.");return;}
      const previous=spellSelection(d);const key=kind==="cantrip"?"cantripIds":kind==="prepared"?"preparedIds":"spellIds";
      const ids=[...previous[key]];
      ids[index]=entry.id;
      const updated={...previous,[key]:ids};const next={...d,spellSelections:[...d.spellSelections.filter((item)=>item.className!==d.className),updated]};update(next);
      const listSteps=stepsFor(next);const nextId=listSteps[listSteps.indexOf(current)+1];prompt(nextId??"review",next);return;
    }
  };
  const startListening=()=>{
    const Constructor=(window as SpeechWindow).SpeechRecognition??(window as SpeechWindow).webkitSpeechRecognition;
    if(!Constructor){setError("Speech recognition is unavailable. Try the latest Chrome on Android.");return;}
    window.speechSynthesis?.cancel();const recognition=new Constructor();recognition.lang=language;recognition.continuous=false;recognition.interimResults=false;
    recognition.onresult=(event)=>handle(event.results[0]?.[0]?.transcript??"");
    recognition.onerror=(event)=>{setListening(false);setError(event.error==="not-allowed"?"Microphone permission was denied.":"I couldn't understand that. Please try again.");};
    recognition.onend=()=>setListening(false);recognitionRef.current=recognition;
    try{setListening(true);recognition.start();}catch{setListening(false);setError("I couldn't start the microphone. Please try again.");}
  };
  const currentLabel=labelFor(step);
  return (
    <Dialog open={open} onOpenChange={(next)=>{if(!next)close();}}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none border-2 border-foreground">
        <DialogHeader><DialogTitle className="font-display text-3xl">Create new character</DialogTitle><DialogDescription>Complete character creation by voice. Say your choice, Information, Options, Repeat, Go back, or Cancel creation.</DialogDescription></DialogHeader>
        <div className="flex flex-col gap-4" aria-live="polite">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Current section</p>
          <p className="font-display text-3xl font-bold">{currentLabel}</p>
          <p className="text-lg">{notice}</p>
          {heard&&<p className="text-sm text-muted-foreground">Heard: “{heard}”</p>}
          {error&&<p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
          <button type="button" onClick={()=>listening?recognitionRef.current?.stop():startListening()} className="squire-btn squire-btn-primary min-h-16 justify-center text-2xl">{listening?<Square aria-hidden className="size-6"/>:<Mic aria-hidden className="size-6"/>}{listening?"Listening":"A la orden"}</button>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="squire-btn" onClick={()=>speak(info(step))}>Information</button>
            <button type="button" className="squire-btn" onClick={()=>{const list=options(step,draft);speak(list.length?"Options: "+list.slice(0,8).join(", "):"Say your choice.");}}>Options</button>
            <button type="button" className="squire-btn" onClick={()=>prompt(step)}>Repeat</button>
          </div>
          <button type="button" className="squire-btn self-start" onClick={close}>Cancel creation</button>
          <button type="button" aria-label="Change voice language" className="squire-btn self-start" onClick={()=>{const next=language==="en-US"?"es-MX":"en-US";setLanguage(next);window.localStorage.setItem("squire.voice-language",next);}}><Languages aria-hidden className="size-4"/>{language==="en-US"?"English":"Español"}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
