import { SKILLS, type Character, type Item } from "./character";
import { SRD } from "./srd";
import { homebrewStore } from "./catalog";


export type SectionNavigationCommand =
  | { action: "open" | "close"; section: string }
  | { action: "openAll" | "closeAll" };

const sectionAliases: Record<string, string> = {
  character: "Character", "character details": "Character", "informacion del personaje": "Character", personaje: "Character",
  status: "Status", estado: "Status",
  attributes: "Attributes", abilities: "Attributes", "ability scores": "Attributes", caracteristicas: "Attributes", atributos: "Attributes",
  "saving throws": "Saving Throws", saves: "Saving Throws", "tiradas de salvacion": "Saving Throws", salvaciones: "Saving Throws",
  skills: "Skills", habilidades: "Skills", destrezas: "Skills",
  combat: "Combat", combate: "Combat",
  equipped: "Equipped", equipment: "Equipped", "equipped items": "Equipped", equipo: "Equipped", equipados: "Equipped",
  backpack: "Backpack", inventory: "Backpack", bag: "Backpack", mochila: "Backpack", inventario: "Backpack",
  "languages proficiencies": "Languages & Proficiencies", languages: "Languages & Proficiencies", proficiencies: "Languages & Proficiencies", idiomas: "Languages & Proficiencies", competencias: "Languages & Proficiencies",
  "traits abilities": "Traits & Abilities", traits: "Traits & Abilities", features: "Traits & Abilities", rasgos: "Traits & Abilities", "habilidades especiales": "Traits & Abilities",
  magic: "Magic", spells: "Magic", spellbook: "Magic", "spell list": "Magic", conjuros: "Magic", hechizos: "Magic", magia: "Magic",
  "spellcasting classes": "Spellcasting classes", "clases lanzadoras de conjuros": "Spellcasting classes",
  "prepare wizard spells": "Prepare wizard spells", "preparar conjuros de mago": "Prepare wizard spells",
  "class spell list": "Class spell list", "lista de conjuros de clase": "Class spell list",
  "catalog homebrew": "Catalog & Homebrew", catalog: "Catalog & Homebrew", homebrew: "Catalog & Homebrew", catalogo: "Catalog & Homebrew",
  extras: "Extras", "additional details": "Extras",
};

export function parseSectionNavigationCommand(transcript: string): SectionNavigationCommand | null {
  const query = normalize(transcript)
    .replace(/^(please|can you|could you|por favor)\s+/, "")
    .replace(/^(show|open|close|hide|display|expand|collapse)\s+me\s+/, "$1 ")
    .replace(/^(open)\s+up\s+/, "open ")
    .replace(/^(close)\s+up\s+/, "close ");

  if (/^(open|show|display|expand|unfold|abre|abrir|muestra|mostrar|despliega|desplegar)\s+(all the|all|every|todas las|todos los|todas|todos)\s+(sections|section|panels|secciones|apartados)$/.test(query)
    || /^(open|show|display|expand|abre|abrir|muestra|mostrar|despliega|desplegar)\s+everything$/.test(query)) return { action: "openAll" };
  if (/^(close|hide|collapse|fold|cierra|cerrar|oculta|ocultar|pliega|plegar)\s+(all the|all|every|todas las|todos los|todas|todos)\s+(sections|section|panels|secciones|apartados)$/.test(query)
    || /^(close|hide|collapse|cierra|cerrar|oculta|ocultar|pliega|plegar)\s+everything$/.test(query)) return { action: "closeAll" };

  const openMatch = query.match(/^(?:open|show|display|expand|unfold|abre|abrir|muestra|mostrar|despliega|desplegar|go to)\s+(?:the\s+|my\s+|la\s+|el\s+)?(.+?)$/);
  const closeMatch = query.match(/^(?:close|hide|collapse|fold|cierra|cerrar|oculta|ocultar|pliega|plegar)\s+(?:the\s+|my\s+|la\s+|el\s+)?(.+?)$/);
  const match = openMatch ?? closeMatch;
  if (!match) return null;
  const requested = match[1].replace(/\s+(?:section|panel|apartado|seccion)$/, "").trim();
  const section = sectionAliases[requested];
  if (!section) return null;
  return { action: openMatch ? "open" : "close", section };
}

export type ClassFeatureVoiceCommand =
  | { kind: "list" }
  | { kind: "use" | "restore"; name: string }
  | { kind: "choices" };

export function parseClassFeatureVoiceCommand(transcript: string): ClassFeatureVoiceCommand | null {
  const q = normalize(transcript);
  if (/^(list|show|what are|tell me) (my )?(class features|features|feats|rasgos de clase|rasgos|dotes)$/.test(q)
    || /^(que rasgos tengo|que caracteristicas tengo|lista mis rasgos|que dotes tengo|que feats tengo|muestrame mis dotes|lista mis dotes|dime mis dotes|que habilidades especiales tengo)$/.test(q)) return { kind: "list" };
  if (/^(what|which) (class )?(choices|options) (have i|do i have)$/.test(q)
    || /^(show|list) my (class )?(choices|options)$/.test(q)
    || /^(que opciones de clase tengo|muestra mis elecciones de clase)$/.test(q)) return { kind: "choices" };
  const use = q.match(/^(use|activate|spend|utiliza|utilizar|usa|usar|activa|activar|gasta|gastar|consume|consumir|ejecuta|ejecutar|invoca|invocar|desata|desatar) (?:my |the |mi |la |el )?(.+?)$/);
  if (use?.[2]) return { kind: "use", name: use[2] };
  const restore = q.match(/^(restore|recover|regain|recarga|recargar|restablece|restablecer|recupera|recuperar|restaura|restaurar) (?:one use of |a use of |un uso de |un uso )?(.+?)$/);
  if (restore?.[2]) return { kind: "restore", name: restore[2] };
  return null;
}

export type VoiceAnswer = { text: string } | { error: string };
export type InventoryCommand = { operation: "add" | "remove"; quantity: number; itemName: string; itemId?: string; weaponEntryId?: string; currencyDenomination?: "cp" | "sp" | "ep" | "gp" | "pp" };
export type EquipmentCommand = { operation: "equip" | "unequip"; itemName: string; itemId: string };
export type HitPointCommand = { operation: "damage" | "heal" | "temporary"; amount: number };

export type CharacterStatusVoiceCommand =
  | { kind: "conditions" }
  | { kind: "condition"; operation: "add" | "remove"; name: string }
  | { kind: "exhaustion" }
  | { kind: "setExhaustion"; level: number }
  | { kind: "concentration" }
  | { kind: "endConcentration" }
  | { kind: "setConcentration"; spell: string };

const voiceConditionAliases: Record<string, string> = {
  blinded: "Blinded", ciego: "Blinded", cegado: "Blinded",
  charmed: "Charmed", hechizado: "Charmed", encantado: "Charmed",
  deafened: "Deafened", ensordecido: "Deafened", sordo: "Deafened",
  frightened: "Frightened", asustado: "Frightened", aterrado: "Frightened",
  grappled: "Grappled", agarrado: "Grappled",
  incapacitated: "Incapacitated", incapacitado: "Incapacitated",
  invisible: "Invisible",
  paralyzed: "Paralyzed", paralizado: "Paralyzed",
  petrified: "Petrified", petrificado: "Petrified",
  poisoned: "Poisoned", envenenado: "Poisoned", intoxicado: "Poisoned",
  prone: "Prone", derribado: "Prone", tumbado: "Prone", caido: "Prone",
  restrained: "Restrained", apresado: "Restrained", restringido: "Restrained", inmovilizado: "Restrained",
  stunned: "Stunned", aturdido: "Stunned",
  unconscious: "Unconscious", inconsciente: "Unconscious",
  blessed: "Blessed", bendecido: "Blessed", bendecida: "Blessed",
  hasted: "Hasted", acelerado: "Hasted", acelerada: "Hasted",
  shielded: "Shielded", protegido: "Shielded", protegida: "Shielded",
  inspired: "Inspired", inspirado: "Inspired", inspirada: "Inspired",
};

export function parseCharacterStatusVoiceCommand(transcript: string): CharacterStatusVoiceCommand | null {
  const q = normalize(transcript).replace(/^(please|can you|could you|por favor)\s+/, "");
  if (/^(what are|show|list|tell me|cuales son|muestra|dime)\s+(my |the )?(active )?(conditions|condition|estados|condiciones)$/.test(q)
    || /^(what conditions am i under|what is my condition|que condiciones tengo|cuales son mis condiciones)$/.test(q)) return { kind: "conditions" };
  const conditionMatch = q.match(/^(?:add|apply|gain|activate|turn on|remove|clear|end|deactivate|turn off|quita|quitar|agrega|agregar|anade|anadir|elimina|eliminar|aplica|aplicar|activa|activar|desactiva|desactivar)\s+(?:(?:the|my|condition|la|mi|condicion)\s+)?(.+?)$/);
  if (conditionMatch) {
    const requested = conditionMatch[1].replace(/^(?:(?:the|my|la|mi)\s+)?(?:condition|condicion(?: de)?|estado de)\s+/, "").trim();
    const name = voiceConditionAliases[requested];
    if (name) return { kind: "condition", operation: /^(remove|clear|end|deactivate|turn|quita|quitar|elimina|eliminar|desactiva|desactivar)$/.test(q.split(" ")[0]) ? "remove" : "add", name };
  }
  if (/^(what is my exhaustion|what is my exhaustion level|exhaustion level|cuanta exhaustion tengo|que nivel de agotamiento tengo|cual es mi agotamiento)$/.test(q)) return { kind: "exhaustion" };
  const exhaustionMatch = q.match(/^(?:set|change|make|pon|establece|cambia)\s+(?:my )?(?:exhaustion|agotamiento)(?: level| nivel)?\s+(?:to |at |a |en )?(zero|one|two|three|four|five|six|cero|uno|una|dos|tres|cuatro|cinco|seis|[0-6])$/);
  if (exhaustionMatch) {
    const levels: Record<string, number> = { zero:0, one:1, two:2, three:3, four:4, five:5, six:6, cero:0, uno:1, una:1, dos:2, tres:3, cuatro:4, cinco:5, seis:6 };
    const level = /^\d$/.test(exhaustionMatch[1]) ? Number(exhaustionMatch[1]) : levels[exhaustionMatch[1]];
    return { kind: "setExhaustion", level };
  }
  if (/^(what am i concentrating on|what spell am i concentrating on|am i concentrating|que conjuro tengo activo|en que estoy concentrado|tengo concentracion)$/.test(q)) return { kind: "concentration" };
  if (/^(end|stop|clear|terminate|termina|terminar|finaliza|acaba)\s+(my )?(concentration|concentracion)$/.test(q)) return { kind: "endConcentration" };
  const concentrationMatch = q.match(/^(?:concentrate on|set concentration to|start concentrating on|concentrarme en|concentracion en|concentracion con)\s+(.+?)$/);
  if (concentrationMatch?.[1]) return { kind: "setConcentration", spell: concentrationMatch[1].trim() };
  return null;
}


const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

const spokenNumbers: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  tree: 3, thre: 3, "threet": 3,
  uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20,
};

export type CharacterTrackingVoiceCommand =
  | { kind: "deathSave"; result: "success" | "failure"; operation: "add" | "remove" | "reset" }
  | { kind: "inspiration"; operation: "query" | "use" | "restore" };

export function parseCharacterTrackingVoiceCommand(transcript: string): CharacterTrackingVoiceCommand | null {
  const q = normalize(transcript).replace(/^(please|por favor)\s+/, "");
  if (/^(?:reset|clear|reinicia|reiniciar|restablece|restablecer) (?:my )?(?:death saves?|death saving throws?|salvaciones? de muerte|tiradas? de muerte)$/.test(q)) {
    return { kind: "deathSave", result: "success", operation: "reset" };
  }
  const death = q.match(/^(add|mark|record|remove|clear|quita|quitar|agrega|agregar|anade|anadir|marca|marcar|anota|anotar|elimina|eliminar) (?:a |one |un |una )?(success|failure|successes|failures|exito|exitos|fallo|fallos|fallas|falla) (?:death save|death saving throw|de muerte|de salvacion de muerte|de tirada de muerte)s?$/);
  const englishDeath = q.match(/^(add|mark|record|remove|clear) (?:a |one )?(?:death save|death saving throw) (success|failure)$/);
  if (englishDeath) return {
    kind: "deathSave",
    result: englishDeath[2] === "failure" ? "failure" : "success",
    operation: /^(remove|clear)$/.test(englishDeath[1]) ? "remove" : "add",
  };
  if (death) {
    const operation = /^(remove|clear|quita|quitar|elimina|eliminar)$/.test(death[1]) ? "remove" : "add";
    const result = /^(failure|failures|fallo|fallos|falla|fallas)$/.test(death[2]) ? "failure" : "success";
    return { kind: "deathSave", result, operation };
  }
  if (/^(?:do i have|have i got|am i inspired|tengo|cuento con|hay) (?:bardic )?(?:inspiration|inspiracion)$/.test(q)
    || /^(?:inspiration|inspiracion)(?: status| estado)?$/.test(q)) return { kind: "inspiration", operation: "query" };
  if (/^(?:use|spend|consume|usa|usar|gasta|gastar|consume|consumir) (?:my |mi )?(?:bardic )?(?:inspiration|inspiracion)$/.test(q)) return { kind: "inspiration", operation: "use" };
  if (/^(?:restore|regain|recover|recupera|recuperar|restaura|restaurar|devuelve|devolver) (?:my |mi )?(?:bardic )?(?:inspiration|inspiracion)$/.test(q)) return { kind: "inspiration", operation: "restore" };
  return null;
}

export function isDeathSaveRollCommand(transcript: string): boolean {
  const q = normalize(transcript);
  return /^(?:please )?(?:roll|make|do|tira|tirar|lanza|lanzar|haz|hazme|realiza|realizar) (?:a |an |una |la )?(?:death saving throw|death save|salvacion contra muerte|salvacion de muerte|tirada de salvacion contra muerte|tirada de muerte)$/.test(q);
}

export function isInitiativeRollCommand(transcript: string): boolean {
  const q = normalize(transcript);
  return /^(?:please )?(?:roll|make|do|tira|tirar|lanza|lanzar|haz|hazme|realiza|realizar) (?:a |an |una |la )?(?:(?:initiative|iniciativa)(?: check| roll| throw| tirada)?|(?:tirada|prueba) de iniciativa)$/.test(q)
    || /^(?:initiative|iniciativa) roll$/.test(q);
}

export type SimpleDiceCommand = { formula: string; count: number; sides: number };

export function parseSimpleDiceCommand(transcript: string): SimpleDiceCommand | null {
  let query = transcript.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9+\s]/g, " ").replace(/\s+/g, " ").trim()
    .replace(/^(?:por favor|puedes|podrias|quiero|squire)\s+/, "")
    .replace(/^(?:tira|tirame|tirar|lanza|lanzame|lanzar|rueda|rodar|haz|hazme|realiza|dame|roll|rolls|throw)\s+/, "")
    .replace(/^(?:(?:un|una|uno|el|la|los|las|the|a|an)\s+)?/, "");
  let match = query.match(/^(\d*)d(\d+)([+-]\d+)?(?:\s+(?:dados?|dice))?$/);
  if (!match) match = query.match(/^(?:(\d+|[a-z]+)\s+)?(?:dados?|dice|die)\s+(?:de\s+)?(\d+|[a-z]+)(?:\s+(?:caras?|sides?))?([+-]\d+)?$/);
  if (!match) match = query.match(/^(?:(\d+|[a-z]+)\s+)?d\s*(\d+|[a-z]+)([+-]\d+)?$/);
  if (!match) return null;
  const parseNumber = (value: string | undefined, fallback: number) => {
    if (!value) return fallback;
    if (/^\d+$/.test(value)) return Number(value);
    return spokenNumbers[value] ?? null;
  };
  const count = parseNumber(match[1], 1);
  const sides = parseNumber(match[2], 0);
  if (!Number.isInteger(count) || count! < 1 || count! > 100 || !Number.isInteger(sides) || sides! < 2 || sides! > 1000) return null;
  return { formula: String(count) + "d" + String(sides) + (match[3] ?? ""), count: count!, sides: sides! };
}


// Common speech-recognition substitutions for D&D inventory vocabulary.
// Aliases only resolve to items that already exist in the backpack.
const itemSpeechAliases: Record<string, string> = {
  ocean: "potion",
  oceans: "potions",
  otion: "potion",
  otions: "potions",
};

function normalizeItemName(value: string) {
  return normalize(value.replace(/\s*\([^)]*\)/g, "")).replace(/s$/, "");
}

function normalizeItemQuery(value: string) {
  return normalize(value).split(" ").map((word) => itemSpeechAliases[word] ?? word).join(" ");
}

function findItem(items: Item[], query: string): Item | undefined {
  const normalized = normalizeItemQuery(query);
  const queryWords = new Set(normalized.split(" ").filter((word) => word.length > 1));
  return items.find((item) => {
    const name = normalizeItemName(item.name);
    if (!name) return false;
    if (normalized.includes(name) || name.includes(normalized)) return true;
    const nameWords = name.split(" ").filter((word) => word.length > 1);
    return nameWords.length > 0 && nameWords.every((word) => queryWords.has(word));
  });
}

export function parseInventoryCommand(character: Character, transcript: string): InventoryCommand | null {
  // Damage/healing phrases must never be interpreted as item changes.
  if (parseHitPointCommand(transcript)) return null;
  let query = normalize(transcript).replace(/^(please|can you|could you)\s+/, "");

  // Natural ways of describing inventory changes. "I got" adds; "I used" removes.
  query = query.replace(/^(astrid|ast rid|addstrid)\s+/, "add three ");
  query = query.replace(/^(ad|at|addd)\s+/, "add ");

  const match = query.match(/^(?:(?:i\s+|he\s+)?(?:add|got|get|receive|received|found|picked up|gain|gained|agrega|agregar|anade|anadir|obtuve|obtener|consegui|conseguir|recibi|recibir|me dieron|me regalaron|me encontre|anadi|mete|meter|pon|poner)\s+(?:me\s+)?|(?:i\s+|me\s+)?(?:remove|subtract|take away|used|use|spent|consume|consumed|quita|quitar|elimina|eliminar|gaste|gastar|use|usar|me tome|me comi|me bebi|tome|tomar|consumi|consumir|pierdo|perdi)\s+)(\d+|[a-z]+)\s+(.+?)\s*$/);
  if (!match) return null;
  const isRemoval = /^(?:i\s+|me\s+)?(?:remove|subtract|take away|used|use|spent|consume|consumed|quita|quitar|elimina|eliminar|gaste|gastar|use|usar|me tome|me comi|me bebi|tome|tomar|consumi|consumir|pierdo|perdi)\s+/.test(query);
  const operation = isRemoval ? "remove" : "add";
  const quantity = /^(?:a|an)$/.test(match[1]) ? 1 : /^\d+$/.test(match[1]) ? Number(match[1]) : spokenNumbers[match[1]];
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 9999) return null;
  const itemQuery = match[2]
    .replace(/\b(?:to my inventory|to inventory|in my backpack|from my backpack|from inventory|a mi inventario|a la mochila|de mi mochila|del inventario|please)\b/g, "")
    .trim();
  if (!itemQuery) return null;
  const coinName = normalize(itemQuery).replace(/\s+(?:pieces?|coins?)$/, "").trim();
  const currencyAliases: Record<string, "cp" | "sp" | "ep" | "gp" | "pp"> = {
    cp: "cp", copper: "cp", "copper piece": "cp", "copper pieces": "cp",
    sp: "sp", silver: "sp", "silver piece": "sp", "silver pieces": "sp",
    ep: "ep", electrum: "ep", "electrum piece": "ep", "electrum pieces": "ep",
    gp: "gp", gold: "gp", "gold piece": "gp", "gold pieces": "gp",
    pp: "pp", platinum: "pp", "platinum piece": "pp", "platinum pieces": "pp",
  };
  const currencyDenomination = currencyAliases[coinName] ?? currencyAliases[normalize(itemQuery)];
  if (currencyDenomination) {
    const denominationName = { cp: "copper pieces", sp: "silver pieces", ep: "electrum pieces", gp: "gold pieces", pp: "platinum pieces" }[currencyDenomination];
    return { operation, quantity, itemName: denominationName, currencyDenomination };
  }
  const existing = findItem(character.sheet.items, itemQuery);
  const compactName = normalize(itemQuery).replace(/\s+/g, "");
  const weapon = operation === "add" ? SRD.find(entry => ["weapon", "armor", "shield"].includes(entry.category) && normalize(entry.name).replace(/\s+/g, "") === compactName) : undefined;
  if (operation === "remove" && !existing) return null;
  return { operation, quantity, itemName: existing?.name ?? weapon?.name ?? itemQuery, ...(existing ? { itemId: existing.id } : {}), ...(weapon ? { weaponEntryId: weapon.id } : {}) };
}

export function parseEquipmentCommand(character: Character, transcript: string): EquipmentCommand | null {
  const query = normalize(transcript);
  const match = query.match(/^(?:please\s+)?(equip|unequip|wield|draw|stow|store|sheathe|equipa|equipar|ponte|ponme|pon|coloca|colocar|viste|vestir|desequipa|desequipar|desenfunda|guarda|guardar|quita|quitar|retira|retirar)\s+(?:the\s+|my\s+|a\s+|an\s+|la\s+|el\s+|mi\s+)?(.+?)$/);
  if (!match) return null;
  const operation = /^(unequip|stow|store|sheathe|desequipa|desequipar|put away|take off|remove from hand|guarda|guardar|quita|quitar)$/.test(match[1]) ? "unequip" : "equip";
  const requested = match[2]
    .replace(/\s+(?:weapon|in my hand|from my hand|from hand|from combat|from attacks|de mi mano|de combate)$/, "")
    .trim();
  if (!requested) return null;
  const compact = (value: string) => normalize(value).replace(/\s+/g, "");
  const requestedCompact = compact(requested);
  if (["arrow", "arrows", "ammunition", "ammo", "municion", "municiones", "flecha", "flechas"].includes(requestedCompact)) {
    const ammo = character.sheet.items.filter(item => /^arrows?(?:\s*\(\d+\))?$|^flechas?$/.test(compact(item.name)));
    if (ammo.length !== 1) return null;
    return { operation, itemName: ammo[0].name, itemId: ammo[0].id };
  }
  const catalog = [...SRD, ...homebrewStore.list()];
  const candidates = character.sheet.items.flatMap(item => {
    const entry = catalog.find(candidate =>
      (item.origin?.entryId === candidate.id || compact(candidate.name).replace(/\d+$/, "") === compact(item.name).replace(/\d+$/, "")) &&
      (["weapon", "armor", "shield"].includes(candidate.category) || (candidate.category === "gear" && (candidate.details?.some(([label, value]) => label.toLowerCase() === "item type" && value.toLowerCase() === "ammo") || /arrow|crossbow bolt|blowgun needle|sling bullet/i.test(candidate.name)))),
    );
    return entry ? [{ item, entry, names: [item.name, entry.name].map(name => compact(name).replace(/\d+$/, "")) }] : [];
  });
  const exact = candidates.filter(candidate => candidate.names.includes(requestedCompact));
  const matches = exact.length
    ? exact
    : candidates.filter(candidate => candidate.names.some(name => name.startsWith(requestedCompact) || requestedCompact.startsWith(name)));
  // Avoid changing the wrong item when a shortened name matches more than one weapon.
  if (matches.length !== 1) return null;
  const item = matches[0].item;
  return { operation, itemName: item.name, itemId: item.id };
}



export function findUnequippedWeaponForAttack(character: Character, transcript: string): string | null {
  const query = normalize(transcript);
  const match = query.match(/^(?:please\s+)?(?:attack with|make an attack with|make an attack|roll an attack with|roll to attack with|attack|use|tira con|tira ataque con|tira un ataque con|lanza con|lanza ataque con|lanza un ataque con|ataco con|atacar con|ataca con|golpea con|haz un ataque con|haz ataque con|haz una tirada de ataque con|haz tirada de ataque con|usa|utiliza)\s+(.+?)\s*$/);
  if (!match) return null;
  const requested = match[1].replace(/^(?:my|the|a|an|mi|la|el)\s+/, "").trim();
  const compact = (value: string) => normalize(value).replace(/\s+/g, "");
  const requestedName = compact(requested);
  const entries = [...SRD, ...homebrewStore.list()].filter(entry => entry.category === "weapon" &&
    (compact(entry.name) === requestedName || compact(entry.name).startsWith(requestedName) || requestedName.startsWith(compact(entry.name))));
  if (entries.length !== 1) return null;
  const entry = entries[0];
  const items = character.sheet.items.filter(item => {
    const linked = item.origin?.entryId === entry.id;
    const named = compact(item.name) === compact(entry.name);
    return linked || named;
  });
  if (items.length > 1) return null;
  const item = items[0];
  if (item?.equipped === true && character.sheet.attacks.some(attack => attack.sourceItemId === item.id)) return null;
  return item?.name || entry.name;
}

export type SkillCommand = { skillKey: string; skillName: string; bonus: string };

const skillAliases: Record<string, string[]> = {
  acrobatics: ["acrobatics", "acrobacias", "acrobacia"],
  animal: ["animal handling", "manejo de animales", "trato con animales", "trato animal", "manejo animal"],
  arcana: ["arcana", "arcanos", "arcano"],
  athletics: ["athletics", "atletismo", "atleticos", "atletico", "atletica", "atleticas"],
  deception: ["deception", "engano"],
  history: ["history", "historia"],
  insight: ["insight", "perspicacia"],
  intimidation: ["intimidation", "intimidacion"],
  investigation: ["investigation", "investigacion"],
  medicine: ["medicine", "medicina"],
  nature: ["nature", "naturaleza"],
  perception: ["perception", "percepcion"],
  performance: ["performance", "interpretacion"],
  persuasion: ["persuasion", "persuasion"],
  religion: ["religion"],
  sleight: ["sleight of hand", "juego de manos", "prestidigitacion", "juego manos"],
  stealth: ["stealth", "sigilo"],
  survival: ["survival", "supervivencia"],
};

function stripRollIntent(value: string): string {
  return value
    .replace(/^(?:please|can you|could you|would you|por favor|puedes|podrias|quiero|me gustaria|oye squire|squire)\s+/, "")
    .replace(/^(?:hazme|haz|realiza|realizame|tira|tirame|tirar|lanza|lanzame|lanzar|usa|utiliza|hacer|hace|dame|comprueba|checa|revisa|roll|make|do|perform|check|test|use)\s+(?:(?:una?|the|my|mi|la|el)\s+)?(?:(?:tirada|prueba|test|check|roll)(?:\s+(?:de|por|for|of))?\s+)?/, "")
    .replace(/^(?:a|an|the|my|mi|la|el)\s+/, "")
    .replace(/^(?:por|de|for|of)\s+/, "")
    .replace(/^(?:tirada|prueba|test|check|roll)\s+(?:de|por|for|of)\s+/, "")
    .replace(/\s+(?:check|check roll|skill check|ability check|saving throw|save|roll|tirada|prueba)$/, "")
    .trim();
}

export function parseSkillCommand(character: Character, transcript: string): SkillCommand | null {
  const query = stripRollIntent(normalize(transcript));
  if (!query) return null;
  const match = SKILLS.map(skill => ({
    skill,
    aliases: skillAliases[skill.key] ?? [normalize(skill.label)],
  })).sort((a, b) => Math.max(...b.aliases.map(x => x.length)) - Math.max(...a.aliases.map(x => x.length)))
    .find(({ aliases }) => aliases.some(alias => query === normalize(alias)));
  if (!match) return null;
  const saved = character.sheet.skills[match.skill.key];
  if (!saved) return null;
  return { skillKey: match.skill.key, skillName: match.skill.label, bonus: saved.value };
}

export type AbilityRollCommand = { kind: "ability" | "save"; abilityKey: "str" | "dex" | "con" | "int" | "wis" | "cha"; abilityName: string; bonus: string };

const abilityAliases: Record<AbilityRollCommand["abilityKey"], string[]> = {
  str: ["strength", "str", "fuerza", "fortaleza"],
  dex: ["dexterity", "dex", "destreza"],
  con: ["constitution", "con", "constitucion"],
  int: ["intelligence", "int", "inteligencia"],
  wis: ["wisdom", "wis", "sabiduria"],
  cha: ["charisma", "cha", "carisma"],
};

export function parseAbilityRollCommand(character: Character, transcript: string): AbilityRollCommand | null {
  const normalized = normalize(transcript);
  const isSave = /\b(?:saving throw|saving throws|save|salvacion|salvaciones)\b/.test(normalized);
  const withoutSavePrefix = normalized
    .replace(/^(?:haz|tira|lanza|realiza|usa|utiliza)\s+(?:una?\s+)?(?:tirada\s+de\s+)?(?:salvacion\s+de\s+|salvacion\s+|saving\s+throw\s+|save\s+)?/, "");
  const query = stripRollIntent(withoutSavePrefix).replace(/^(?:saving throws?|saves?|salvacion(?:es)?)\s+(?:de|of)?\s*/, "").trim();
  if (!query) return null;
  const abilityKey = (Object.keys(abilityAliases) as AbilityRollCommand["abilityKey"][])
    .find(key => abilityAliases[key].some(alias => query === normalize(alias)));
  if (!abilityKey) return null;
  const abilityName = ({ str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" } as const)[abilityKey];
  const bonus = isSave ? character.sheet.saves[abilityKey]?.value : character.sheet.abilities[abilityKey]?.mod;
  return bonus === undefined ? null : { kind: isSave ? "save" : "ability", abilityKey, abilityName, bonus };
}

export type AttackCommand = { attackId: string; attackName: string };
export type SpellCommand = {
  spellId: string;
  spellName: string;
  spellLevel: number;
  requestedSlotLevel: number | null;
  requestedPactSlot: boolean;
  metamagicName?: string;
};

const spokenLevel = (value: string): number | null => {
  const token = normalize(value);
  if (/^\d+$/.test(token)) return Number(token);
  return spokenNumbers[token] ?? null;
};

const spellVoiceAliases: Record<string, string[]> = {
  "acid arrow": ["flecha acida"],
  "acid splash": ["salpicadura acida"],
  aid: ["auxilio", "ayuda"],
  "animal friendship": ["amistad animal"],
  bane: ["perdicion"],
  bless: ["bendicion"],
  "burning hands": ["manos ardientes"],
  "charm person": ["hechizar persona", "hechizar humanoide"],
  "chromatic orb": ["orbe cromatico"],
  "color spray": ["rociada de color"],
  command: ["orden imperiosa", "orden"],
  "comprehend languages": ["comprender idiomas"],
  "cure wounds": ["curar heridas"],
  "detect magic": ["detectar magia"],
  "disguise self": ["disfrazarse"],
  "dissonant whispers": ["susurros discordantes"],
  "faerie fire": ["fuego feerico"],
  "feather fall": ["caida de pluma"],
  "healing word": ["palabra de curacion", "palabra sanadora"],
  heroism: ["heroismo"],
  "hideous laughter": ["risa horrible"],
  "hunter's mark": ["marca del cazador"],
  identify: ["identificar"],
  "inflict wounds": ["infligir heridas"],
  longstrider: ["zancada prodigiosa"],
  "mage armor": ["armadura de mago"],
  "magic missile": ["proyectil magico"],
  shield: ["escudo"],
  sleep: ["dormir", "sueño"],
  thunderwave: ["ola atronadora", "onda atronadora"],
  "vicious mockery": ["burla dañina", "burla hiriente"],
  shatter: ["fragmentar"],
  invisibility: ["invisibilidad"],
  suggestion: ["sugestion"],
  "hold person": ["inmovilizar persona"],
  "misty step": ["paso brumoso"],
  "mirror image": ["imagen multiple"],
  "scorching ray": ["rayo abrasador"],
  "spiritual weapon": ["arma espiritual"],
  web: ["telaraña"],
  fireball: ["bola de fuego"],
  "lightning bolt": ["relampago", "rayo"],
  counterspell: ["contrahechizo"],
  "dispel magic": ["disipar magia"],
  fly: ["volar"],
  "hypnotic pattern": ["patron hipnotico"],
  "major image": ["imagen mayor"],
  revivify: ["reanimar", "revivificar"],
  haste: ["acelerar"],
  slow: ["lentitud"],
  polymorph: ["polimorfar"],
  "dimension door": ["puerta dimensional"],
  "greater invisibility": ["invisibilidad mayor"],
  "cone of cold": ["cono de frio"],
  "wall of fire": ["muro de fuego"],
  "animate objects": ["animar objetos"],
  "raise dead": ["alzar a los muertos", "resucitar"],
  heal: ["curar"],
  "mass cure wounds": ["curar heridas en masa"],
  teleport: ["teletransporte"],
  wish: ["deseo"],
};

export function voiceSpellNameMatches(spellName: string, requestedName: string): boolean {
  const left = normalize(spellName);
  const right = normalize(requestedName);
  const canonical = (value: string) => Object.entries(spellVoiceAliases).find(([name, aliases]) =>
    normalize(name) === value || aliases.some((alias) => normalize(alias) === value),
  )?.[0] ?? value;
  const a = canonical(left);
  const b = canonical(right);
  return a === b || a.includes(b) || b.includes(a);
}

export function parseSpellCommand(character: Character, transcript: string): SpellCommand | null {
  const query = normalize(transcript);
  const castMatch = query.match(/^(?:please\s+)?(?:cast|use|quiero lanzar|quiero conjurar|usa el hechizo|usa el conjuro|usa hechizo|usa conjuro|utiliza el hechizo|utiliza el conjuro|lanza el hechizo|lanza el conjuro|lanza hechizo|lanza conjuro|lanza|conjura|conjurar|hechiza)\s+(.+?)\s*$/);
  if (!castMatch) return null;

  let requested = castMatch[1];
  let requestedSlotLevel: number | null = null;
  let requestedPactSlot = false;
  let metamagicName: string | undefined;
  const metamagicMatch = requested.match(/\b(?:with|using|con)\s+(careful|distant|empowered|extended|heightened|quickened|subtle|twinned)\s+spell\b/);
  if (metamagicMatch) {
    metamagicName = metamagicMatch[1]!.replace(/^./, (letter) => letter.toUpperCase()) + " Spell";
    requested = requested.replace(metamagicMatch[0], " ").replace(/\s+/g, " ").trim();
  }
  const slotMatch = requested.match(/\s+(?:using|with|at|usando|con|utilizando)\s+(?:a\s+)?(?:level\s+)?([a-z0-9]+)\s+(?:level\s+)?(?:spell\s+)?(pact(?:\s+magic)?\s+)?slot(?:s)?$/);
  if (slotMatch) {
    requestedSlotLevel = spokenLevel(slotMatch[1]);
    requestedPactSlot = Boolean(slotMatch[2]);
    if (requestedSlotLevel === null || requestedSlotLevel < 1 || requestedSlotLevel > 9) return null;
    requested = requested.slice(0, slotMatch.index).trim();
  }
  requested = requested.replace(/^(?:my|the|a|an|mi|el|la)\s+/, "").trim();
  if (!requested) return null;

  const available = character.sheet.spellLevels.flatMap((level, index) =>
    level.spells
      .filter((spell) => spell.spellKind !== "prepared" && spell.spellKind !== "spellbook" || spell.prepared)
      .map((spell) => ({ spell, level: index })),
  );
  const found = [...available].sort((a, b) => normalize(b.spell.name).length - normalize(a.spell.name).length)
    .find(({ spell }) => {
      const name = normalize(spell.name);
      const aliases = spellVoiceAliases[name] ?? [];
      return name === requested || requested.includes(name)
        || aliases.some((alias) => requested === normalize(alias) || requested.includes(normalize(alias)));
    });
  return found ? {
    spellId: found.spell.id,
    spellName: found.spell.name,
    spellLevel: found.level,
    requestedSlotLevel,
    requestedPactSlot,
    ...(metamagicName ? { metamagicName } : {}),
  } : null;
}


export type SpellManagementVoiceCommand = { action: "add" | "prepare" | "unprepare" | "remove"; name: string; className?: string };
export function parseSpellManagementVoiceCommand(transcript: string): SpellManagementVoiceCommand | null {
  const q = normalize(transcript).replace(/^(?:please|por favor)\s+/, "");
  const patterns: [SpellManagementVoiceCommand["action"], RegExp][] = [
    ["unprepare", /^(?:unprepare|stop preparing|remove from prepared|deja de preparar|no prepares|desprepara|quita de preparados)\s+(.+?)$/],
    ["prepare", /^(?:prepare|prepara|preparar)\s+(.+?)$/],
    ["add", /^(?:add (?:the )?spell|learn|record|aprende|registra|agrega (?:el )?(?:hechizo|conjuro)|anade (?:el )?(?:hechizo|conjuro))\s+(.+?)$/],
    ["remove", /^(?:remove (?:the )?spell|delete (?:the )?spell|forget|olvida|retira (?:el )?(?:hechizo|conjuro)|quita (?:el )?(?:hechizo|conjuro)|elimina (?:el )?(?:hechizo|conjuro))\s+(.+?)$/],
  ];
  for (const [action, pattern] of patterns) {
    const match = q.match(pattern);
    if (match?.[1]) {
      let name = match[1].replace(/^(?:the|my|a|an|el|la|mi)\s+/, "").trim();
      const classMatch = name.match(/\s+(?:for my|for the|for|to|para mi|para)\s+(.+?)$/);
      const className = classMatch?.[1]?.trim();
      if (classMatch) name = name.slice(0, classMatch.index).trim();
      const conditionName = name.replace(/^(?:(?:the|la|my|mi)\s+)?(?:condition|condicion(?: de)?|estado de)\s+/, "");
      if ((action === "add" || action === "remove") && voiceConditionAliases[conditionName]) return null;
      if ((action === "add" || action === "remove") && voiceClassChoices[name]) return null;
      if (action === "prepare" && /^(?:wizard spells|conjuros de mago|hechizos de mago)$/.test(name)) return null;
      return { action, name, ...(className ? { className } : {}) };
    }
  }
  return null;
}
export type ClassChoiceVoiceCommand =
  | { action: "add" | "remove" | "activate" | "deactivate"; category: "fighting-style" | "metamagic" | "pact-boon" | "invocation"; name: string }
  | { action: "list" };
const voiceClassChoices: Record<string, ClassChoiceVoiceCommand["category"]> = {
  archery: "fighting-style", defense: "fighting-style", dueling: "fighting-style",
  "great weapon fighting": "fighting-style", protection: "fighting-style", "two weapon fighting": "fighting-style",
  "careful spell": "metamagic", "distant spell": "metamagic", "empowered spell": "metamagic",
  "extended spell": "metamagic", "heightened spell": "metamagic", "quickened spell": "metamagic",
  "subtle spell": "metamagic", "twinned spell": "metamagic",
  "pact of the chain": "pact-boon", "pact of the blade": "pact-boon", "pact of the tome": "pact-boon",
  "agonizing blast": "invocation", "armor of shadows": "invocation", "beast speech": "invocation",
  "beguiling influence": "invocation", "book of ancient secrets": "invocation", "devil's sight": "invocation",
  "eldritch sight": "invocation", "eldritch spear": "invocation", "eyes of the rune keeper": "invocation",
  "fiendish vigor": "invocation", "mask of many faces": "invocation", "misty visions": "invocation",
  "repelling blast": "invocation", "thirsting blade": "invocation", "voice of the chain master": "invocation",
  "whispers of the grave": "invocation",
  arqueria: "fighting-style", defensa: "fighting-style", duelo: "fighting-style",
  "combate con armas grandes": "fighting-style", proteccion: "fighting-style", "lucha con dos armas": "fighting-style",
  "hechizo cuidadoso": "metamagic", "hechizo distante": "metamagic", "hechizo potenciado": "metamagic",
  "hechizo extendido": "metamagic", "hechizo intensificado": "metamagic", "hechizo acelerado": "metamagic",
  "hechizo sutil": "metamagic", "hechizo gemelo": "metamagic",
  "pacto de la cadena": "pact-boon", "pacto de la hoja": "pact-boon", "pacto del tomo": "pact-boon",
  "explosion agonizante": "invocation", "armadura de sombras": "invocation", "habla bestial": "invocation",
  "influencia seductora": "invocation", "libro de secretos antiguos": "invocation", "vista del diablo": "invocation",
  "vista mistica": "invocation", "lanza sobrenatural": "invocation", "ojos del guardian de runas": "invocation",
  "vigor infernal": "invocation", "mascara de muchos rostros": "invocation", "visiones brumosas": "invocation",
  "estallido repelente": "invocation", "hoja sedienta": "invocation", "voz del amo de la cadena": "invocation",
  "susurros de la tumba": "invocation",
};
const voiceClassChoiceCanonical: Record<string, string> = {
  "two weapon fighting": "two-weapon fighting",
  arqueria: "archery", defensa: "defense", duelo: "dueling",
  "combate con armas grandes": "great weapon fighting", proteccion: "protection", "lucha con dos armas": "two weapon fighting",
  "hechizo cuidadoso": "careful spell", "hechizo distante": "distant spell", "hechizo potenciado": "empowered spell",
  "hechizo extendido": "extended spell", "hechizo intensificado": "heightened spell", "hechizo acelerado": "quickened spell",
  "hechizo sutil": "subtle spell", "hechizo gemelo": "twinned spell",
  "pacto de la cadena": "pact of the chain", "pacto de la hoja": "pact of the blade", "pacto del tomo": "pact of the tome",
  "explosion agonizante": "agonizing blast", "armadura de sombras": "armor of shadows", "habla bestial": "beast speech",
  "influencia seductora": "beguiling influence", "libro de secretos antiguos": "book of ancient secrets", "vista del diablo": "devil's sight",
  "vista mistica": "eldritch sight", "lanza sobrenatural": "eldritch spear", "ojos del guardian de runas": "eyes of the rune keeper",
  "vigor infernal": "fiendish vigor", "mascara de muchos rostros": "mask of many faces", "visiones brumosas": "misty visions",
  "estallido repelente": "repelling blast", "hoja sedienta": "thirsting blade", "voz del amo de la cadena": "voice of the chain master",
  "susurros de la tumba": "whispers of the grave",
};
export function parseClassChoiceVoiceCommand(transcript: string): ClassChoiceVoiceCommand | null {
  const q = normalize(transcript);
  if (/^(?:what|which|show|list|que|cuales|muestra|lista)\s+(?:are |my |mis |tengo )?(?:class choices|class options|choices|options|opciones de clase|elecciones de clase)$/.test(q)
    || /^(?:que opciones de clase tengo|muestra mis elecciones de clase)$/.test(q)) return { action: "list" };
  const match = q.match(/^(add|choose|select|remove|delete|activate|turn on|deactivate|turn off|agrega|anade|elige|selecciona|quita|elimina|activa|activar|desactiva|desactivar)\s+(?:(?:fighting style|metamagic|pact boon|invocation|estilo de combate|metamagia|don|invocacion)\s+)?(.+?)$/);
  if (!match?.[2]) return null;
  const requested = match[2].trim();
  const name = Object.keys(voiceClassChoices).find((candidate) => candidate === requested || candidate.replace(/'/g, "") === requested);
  if (!name) return null;
  const canonicalName = voiceClassChoiceCanonical[name] ?? name;
  const action = /^(remove|delete|quita|elimina)$/.test(match[1]) ? "remove"
    : /^(activate|turn on|activa|activar)$/.test(match[1]) ? "activate"
    : /^(deactivate|turn off|desactiva|desactivar)$/.test(match[1]) ? "deactivate" : "add";
  const displayName = canonicalName.split(" ").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
  return { action, category: voiceClassChoices[name], name: displayName };
}

export function isDamageRollCommand(transcript: string): boolean {
  const query = normalize(transcript);
  return /^(?:please )?(?:roll for damage|roll damage|roll the damage|damage roll|tira (?:el )?dano|tirar (?:el )?dano|lanza (?:el )?dano)$/.test(query);
}

function compactVoiceName(value: string) {
  return normalize(value).replace(/\s+/g, "");
}

function editDistance(left: string, right: string): number {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i++) {
    let diagonal = previous[0];
    previous[0] = i;
    for (let j = 1; j <= right.length; j++) {
      const above = previous[j];
      previous[j] = Math.min(previous[j] + 1, previous[j - 1] + 1, diagonal + (left[i - 1] === right[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return previous[right.length];
}

export function parseAttackCommand(character: Character, transcript: string): AttackCommand | null {
  const query = normalize(transcript);
  const attacks = character.sheet.attacks.filter((attack) => attack.name.trim());
  if (!attacks.length) return null;

  // Numbered attacks provide an alternative for players who cannot easily pronounce weapon names.
  const numberedMatch = query.match(/^(?:please\s+)?(?:attack with|make an attack with|attack|use|ataco con|atacar con|ataca con|golpea con|haz un ataque con)\s+(?:number|numero|no)\s+([a-z0-9]+)$/)
    ?? query.match(/^(?:please\s+)?(?:attack with|make an attack with|attack|use|ataco con|atacar con|ataca con|golpea con|haz un ataque con)\s+([0-9]+)$/);
  if (numberedMatch) {
    const spokenIndex = spokenLevel(numberedMatch[1]);
    if (spokenIndex === null || spokenIndex < 1 || spokenIndex > attacks.length) return null;
    const found = attacks[spokenIndex - 1];
    return found ? { attackId: found.id, attackName: found.name } : null;
  }

  const match = query.match(/^(?:please\s+)?(?:attack with|make an attack with|make an attack|roll an attack with|roll to attack with|attack|use|tira con|tira ataque con|tira un ataque con|lanza con|lanza ataque con|lanza un ataque con|ataco con|atacar con|ataca con|golpea con|haz un ataque con|haz ataque con|haz una tirada de ataque con|haz tirada de ataque con|usa|utiliza)\s+(.+?)\s*$/);
  if (!match) return null;
  const requested = match[1].replace(/^(?:my|the|a|an|mi|la|el)\s+/, "").trim();
  if (!requested) return null;

  const requestedName = compactVoiceName(requested);
  const ranked = attacks.map((attack) => {
    const name = compactVoiceName(attack.name);
    return { attack, name, distance: editDistance(requestedName, name) };
  }).sort((a, b) => a.distance - b.distance);
  const best = ranked[0];
  const second = ranked[1];
  if (!best) return null;
  if (best.distance === 0 || requestedName.includes(best.name) || best.name.includes(requestedName)) {
    return { attackId: best.attack.id, attackName: best.attack.name };
  }

  // Allow small speech-recognition substitutions, but only when one attack is clearly the closest.
  const tolerance = requestedName.length >= 8 ? 2 : 1;
  if (best.distance <= tolerance && (!second || second.distance > best.distance)) {
    return { attackId: best.attack.id, attackName: best.attack.name };
  }
  return null;
}
export function parseHitPointCommand(transcript: string): HitPointCommand | null {
  const query = normalize(transcript);
  const temporaryMatch = query.match(/^(?:gain|receive|set|add|gana|ganar|obtiene|obtener|obten|recibe|recibir|agrega|agregar|pon|poner)\s+(\d+|[a-z]+)\s+(?:(?:temporary|temp)\s+(?:hit|health)\s+points?|(?:puntos?\s+de\s+golpe\s+)?temporales?|puntos?\s+temporales?|temp hp)$/);
  const damageMatch = query.match(/^(?:i\s+)?(?:take|receive|suffer|recibo|recibir|recibi|sufro|sufrir|me hicieron|me pegaron|me golpearon|me atacaron)\s+(\d+|[a-z]+)\s+(?:(?:hit|health)\s+points?\s+of\s+|(?:puntos?\s+de\s+|de\s+)?)?(?:damage|dano)$/);
  const healMatch = query.match(/^(?:i\s+)?(?:heal|restore|recover|curame|cura|curar|sana|sanar|recupera|recuperar|devuelveme|restaura)\s+(\d+|[a-z]+)\s+(?:hit points?|hp|health|puntos? de golpe|puntos? de vida|vida|salud)$/);
  const match = temporaryMatch ?? damageMatch ?? healMatch;
  if (!match) return null;
  const amount = /^\d+$/.test(match[1]) ? Number(match[1]) : spokenNumbers[match[1]];
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 9999) return null;
  return { operation: temporaryMatch ? "temporary" : damageMatch ? "damage" : "heal", amount };
}


export type BackpackCategory = "weapon" | "armor" | "shield" | "magic" | "consumable" | "other" | "everything";

export function isBackpackSummaryQuestion(transcript: string): boolean {
  const query = normalize(transcript);
  return /\b(what do i have|what have i got|whats in|what is in|show me|list|describe|que llevo|que tengo|que hay|muestrame|ensename|lista)\b/.test(query)
    && /\b(backpack|bag|inventory|mochila|inventario)\b/.test(query);
}

export function parseBackpackCategory(transcript: string): BackpackCategory | null {
  const query = normalize(transcript);
  if (/\b(everything|all|all items|entire backpack|todo|toda la mochila|todo el inventario)\b/.test(query)) return "everything";
  if (/\b(weapons?|armas?)\b/.test(query)) return "weapon";
  if (/\b(armou?r|armou?rs|armaduras?)\b/.test(query)) return "armor";
  if (/\b(shields?|escudos?)\b/.test(query)) return "shield";
  if (/\b(magic items?|magical items?|objetos? magicos?)\b/.test(query)) return "magic";
  if (/\b(consumables?|consumibles?|potions?|pociones?)\b/.test(query)) return "consumable";
  if (/\b(other|equipment|gear|tools?|packs?|otros?|equipo|herramientas?)\b/.test(query)) return "other";
  return null;
}

function backpackItemCategory(item: Item): Exclude<BackpackCategory, "everything"> {
  const catalog = [...SRD, ...homebrewStore.list()];
  const entry = catalog.find(candidate => candidate.id === item.origin?.entryId)
    ?? catalog.find(candidate => normalize(candidate.name) === normalize(item.name)
      && ["weapon", "armor", "shield", "gear", "tool", "pack", "otherEquipment"].includes(candidate.category));
  if (entry?.category === "weapon" || entry?.category === "armor" || entry?.category === "shield") return entry.category;
  const details = [entry?.description, entry?.effects, item.notes].filter(Boolean).join(" ");
  if (/magic item\./i.test(details)) return "magic";
  if (/consumable item\./i.test(details)) return "consumable";
  if (entry?.category === "gear" && /potion|rations?|oil \(flask\)|torch|ammunition|arrows? \(|crossbow bolts|caltrops|ball bearings|acid \(vial\)|alchemist.?s? fire|holy water|poison|antitoxin/i.test(item.name)) return "consumable";
  return "other";
}

export function answerBackpackCategory(character: Character, category: BackpackCategory): VoiceAnswer {
  const items = character.sheet.items.filter(item => item.name.trim() && Number(item.quantity) > 0);
  const currencyNames: Record<keyof typeof character.sheet.currency, string> = {
    cp: "copper pieces", sp: "silver pieces", ep: "electrum pieces", gp: "gold pieces", pp: "platinum pieces",
  };
  if (category === "everything") {
    const entries = items.map(item => `${item.quantity} ${item.name}`);
    for (const denomination of Object.keys(currencyNames) as (keyof typeof character.sheet.currency)[]) {
      const amount = Number(character.sheet.currency[denomination]);
      if (Number.isFinite(amount) && amount > 0) entries.push(`${amount} ${currencyNames[denomination]}`);
    }
    return { text: entries.length ? `You have the following items in your backpack: ${entries.join(", ")}.` : "Your backpack is empty." };
  }
  const filtered = items.filter(item => backpackItemCategory(item) === category);
  const labels: Record<Exclude<BackpackCategory, "everything">, string> = {
    weapon: "weapons", armor: "armor", shield: "shields", magic: "magic items", consumable: "consumables", other: "other equipment",
  };
  return { text: filtered.length
    ? `Your ${labels[category]} in your backpack: ${filtered.map(item => `${item.quantity} ${item.name}`).join(", ")}.`
    : `You have no ${labels[category]} in your backpack.` };
}

export function answerCharacterQuestion(character: Character, transcript: string): VoiceAnswer {
  const query = normalize(transcript);
  const sheet = character.sheet;

  if (!query) return { error: "I didn't catch that. Please try again." };

  if (isBackpackSummaryQuestion(transcript)) return { text: "Which category? Weapons, armor, shields, magic items, consumables, other equipment, or everything?" };

  const asksForDetail = /\b(what|which|how much|how many|what is|show|tell me|bonus|modifier|proficiency|cuanto|cuantos|cuantas|cual|cuales|muestra|dime|bonificador|modificador|competencia|valor|puntuacion|tengo)\b/.test(query);
  const containsPhrase = (phrase: string) => (" " + query + " ").includes(" " + normalize(phrase) + " ");
  if (asksForDetail) {
    const requestedSkill = SKILLS.map(skill => ({
      skill,
      aliases: skillAliases[skill.key] ?? [normalize(skill.label)],
    })).sort((a, b) => Math.max(...b.aliases.map(alias => alias.length)) - Math.max(...a.aliases.map(alias => alias.length)))
      .find(({ aliases }) => aliases.some(containsPhrase));
    if (requestedSkill) {
      const saved = sheet.skills[requestedSkill.skill.key];
      if (saved) return { text: requestedSkill.skill.label + ": " + (saved.value || "no bonus recorded") + (saved.proficient ? ", proficient." : ", not proficient.") };
    }

    const requestedAbility = (Object.keys(abilityAliases) as AbilityRollCommand["abilityKey"][])
      .find(key => abilityAliases[key].some(containsPhrase));
    if (requestedAbility) {
      const name = ({ str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" } as const)[requestedAbility];
      if (/\b(saving throw|saving throws|save|salvacion|salvaciones)\b/.test(query)) {
        const saved = sheet.saves[requestedAbility];
        return { text: name + " saving throw: " + (saved?.value || "no bonus recorded") + (saved?.proficient ? ", proficient." : ", not proficient.") };
      }
      const ability = sheet.abilities[requestedAbility];
      return { text: name + ": score " + (ability?.score || "not set") + ", modifier " + (ability?.mod || "not set") + "." };
    }
  }


  const asksEquippedArmor = /\b(armor|armour|armadura)\b/.test(query) && /\b(wearing|equipped|wear|llevo|llevas|puesto|puesta|equipada|equipado|uso|usando)\b/.test(query);
  const asksEquippedShield = /\b(shield|escudo)\b/.test(query) && /\b(wearing|equipped|wear|llevo|llevas|puesto|puesta|equipada|equipado|uso|usando)\b/.test(query);
  if (asksEquippedArmor || asksEquippedShield) {
    const wanted = asksEquippedShield ? "shield" : "armor";
    const equipped = sheet.items.filter(item => item.name.trim() && item.equipped === true && backpackItemCategory(item) === wanted);
    const label = wanted === "shield" ? "shield" : "armor";
    return { text: equipped.length
      ? `Your equipped ${label} is: ${equipped.map(item => item.name).join(", ")}.`
      : `You have no ${label} equipped.` };
  }

  const asksLanguages = /\b(languages?|idiomas?)\b/.test(query)
    && /\b(what|which|list|show|know|speak|que|cuales|lista|muestra|hablo|hablas|conozco|tengo)\b/.test(query);
  if (asksLanguages) return { text: sheet.languages ? "Recorded languages: " + sheet.languages + "." : "No languages are recorded on your character sheet." };

  const asksProficiencies = /\b(proficiencies|competencias|proficient|competente)\b/.test(query)
    && /\b(what|which|list|show|que|cuales|lista|muestra|tengo)\b/.test(query);
  if (asksProficiencies) {
    const values = [sheet.tools, sheet.kits, sheet.otherProficiencies].filter(Boolean);
    const proficientSkills = SKILLS.filter(skill => sheet.skills[skill.key]?.proficient).map(skill => skill.label);
    const proficientSaves = Object.entries(sheet.saves).filter(([, save]) => save.proficient).map(([key]) => key.toUpperCase());
    return { text: [...values, proficientSkills.length ? "Skills: " + proficientSkills.join(", ") : "", proficientSaves.length ? "Saving throws: " + proficientSaves.join(", ") : ""].filter(Boolean).join(". ") || "No additional proficiencies are recorded." };
  }

  const asksTraitList = /\b(what|which|list|show|que|cuales|lista|muestra|dime)\b/.test(query)
    && /\b(traits?|rasgos|caracteristicas raciales|rasgos raciales)\b/.test(query);
  if (asksTraitList) {
    const traits = sheet.traits ?? [];
    return { text: traits.length ? "Recorded traits: " + traits.map(entry => entry.name).join(", ") + "." : "No additional traits are recorded." };
  }

  const asksItemDetail = /\b(what does|what is|describe|explain|que hace|que es|explica|describe|para que sirve|cuantas cargas|cuantos usos|charges|cargas)\b/.test(query);
  if (asksItemDetail) {
    const items = sheet.items.filter(item => item.name.trim());
    const item = [...items].sort((a, b) => normalize(b.name).length - normalize(a.name).length)
      .find(entry => query.includes(normalize(entry.name)));
    if (item) {
      const details = [item.notes, item.charges !== undefined ? "Charges: " + item.charges + (item.maxCharges !== undefined ? " of " + item.maxCharges : "") + "." : "", item.attuned ? "Attuned." : ""].filter(Boolean);
      return { text: item.name + ": " + (details.join(" ") || "No description or item properties are recorded in the backpack.") };
    }
  }

  const asksMagicItems = /\b(magic items?|objetos magicos?|items? magicos?)\b/.test(query)
    && /\b(what|which|show|list|have|got|tengo|llevo|que|cuales|muestrame|lista)\b/.test(query);
  if (asksMagicItems) {
    const magic = sheet.items.filter(item => item.name.trim() && Number(item.quantity) > 0 && backpackItemCategory(item) === "magic");
    return { text: magic.length
      ? `Your magic items are: ${magic.map(item => `${item.quantity} ${item.name}`).join(", ")}.`
      : "You have no magic items in your backpack." };
  }

  const asksPotion = /\b(potion|potions|pocion|pociones)\b/.test(query);
  if (asksPotion && /\b(do i have|have i got|how many|any|tengo|hay|me queda|me quedan|cuantas|cuantos)\b/.test(query)) {
    const potions = sheet.items.filter(item => item.name.trim() && Number(item.quantity) > 0
      && /potion|pocion/i.test(item.name));
    return { text: potions.length
      ? `You have ${potions.map(item => `${item.quantity} ${item.name}`).join(", ")} in your backpack.`
      : "You have no potions in your backpack." };
  }

  const equippedSummaryQuestion = /\b(what do i have|what have i got|what am i wearing|what am i equipped with|whats|what is|show me|list|describe|que llevo|que tengo|que hay|muestrame|ensename|lista)\b/.test(query)
    && /\b(equipped|worn|wearing|equipped items|gear|equipado|equipada|equipados|equipadas|puesto|puesta|puestos|puestas)\b/.test(query);
  if (equippedSummaryQuestion) {
    const equipped = sheet.items.filter((item) => item.name.trim() && item.equipped === true);
    return { text: equipped.length
      ? `You have the following items equipped: ${equipped.map((item) => item.name).join(", ")}.`
      : "You have no items equipped." };
  }

  if (/\b(help|what can you do|commands|ayuda|que puedes hacer)\b/.test(query)) {
    return { text: "You can ask about your hit points, armor class, level, inventory, or spell slots. You can also say take five damage or heal five hit points. For example: how many arrows do I have?" };
  }
  const asksFeatureList = /\b(what|which|show|list|tell me|que|cuales|muestra|dime|lista)\b/.test(query)
    && /\b(feats?|dotes?|class features?|rasgos de clase|rasgos|habilidades especiales)\b/.test(query);
  if (asksFeatureList) {
    const features = sheet.classFeatures ?? [];
    return { text: features.length
      ? "Your recorded features and feats are: " + features.map((feature) => feature.name + (feature.usesMax > 0 ? ", " + feature.usesCurrent + " of " + feature.usesMax + " uses available" : "")).join("; ") + "."
      : "You have no class features or feats recorded yet." };
  }
  const asksFeatureDescription = /\b(what does|what is|describe|explain|que hace|que es|explica|para que sirve)\b/.test(query);
  if (asksFeatureDescription) {
    const features = sheet.classFeatures ?? [];
    const requestedFeature = [...features].sort((a, b) => normalize(b.name).length - normalize(a.name).length)
      .find((feature) => query.includes(normalize(feature.name)));
    if (requestedFeature) {
      const uses = requestedFeature.usesMax > 0 ? " Uses remaining: " + requestedFeature.usesCurrent + " of " + requestedFeature.usesMax + "." : "";
      return { text: requestedFeature.name + ": " + (requestedFeature.description || "No description has been recorded for this feature.") + uses };
    }
  }

  if (/\b(resources?|class features?|ki|wild shape|channel divinity|bardic inspiration|second wind|action surge|indomitable|arcane recovery|recursos?|rasgos de clase|forma salvaje|inspiracion(?:es)? bardica(?:s)?|canalizar divinidad)\b/.test(query)) {
    const resources = sheet.classResources ?? [];
    const details = resources.map((resource) => `${resource.name}: ${resource.current} of ${resource.max} available`).join("; ");
    const pact = sheet.pactSlots ? `Pact Magic slots: ${sheet.pactSlots.current} of ${sheet.pactSlots.max} available` : "";
    return { text: details || pact ? [details, pact].filter(Boolean).join(". ") + "." : "No class resources are currently recorded for this character." };
  }
  // Core movement, initiative, senses, defenses and death-save information.
  const asksInitiative = /\b(initiative|iniciativa)\b/.test(query);
  if (asksInitiative) return { text: `Your initiative modifier is ${sheet.initiative || "not set"}.` };

  if (/\b(speed|movement speed|velocidad|movimiento)\b/.test(query)) {
    return { text: `Your movement speed is ${sheet.speed || "not set"}.` };
  }

  if (/\b(death saves?|death saving throws?|tiradas? de muerte|salvaciones? contra muerte|exitos? de muerte|fallos? de muerte)\b/.test(query)) {
    const successes = sheet.deathSuccesses ?? 0;
    const failures = sheet.deathFailures ?? 0;
    return { text: `Death saves: ${successes} ${successes === 1 ? "success" : "successes"} and ${failures} ${failures === 1 ? "failure" : "failures"}.` };
  }

  if (/\b(hit dice?|dados? de golpe)\b/.test(query)) {
    const remaining = sheet.hitDiceRemaining ?? {};
    const pools = Object.entries(remaining).filter(([, count]) => Number(count) > 0)
      .map(([die, count]) => `${count} ${die}`);
    const total = sheet.hitDice || "not recorded";
    return { text: `Hit dice remaining: ${pools.length ? pools.join(", ") : "no per-die remaining count recorded"}. Hit dice notation: ${total}.` };
  }

  if (/\b(senses|vision|darkvision|blindsight|tremorsense|truesight|sentidos|vision en la oscuridad|vision nocturna)\b/.test(query)) {
    const entries = (sheet.traits ?? []).filter((entry) => /sense|vision|sentido|vision/i.test(entry.kind + " " + entry.name + " " + entry.description));
    return { text: entries.length
      ? "Recorded senses: " + entries.map((entry) => entry.name + (entry.description ? ": " + entry.description : "")).join("; ") + "."
      : "No special senses are recorded in your character traits." };
  }

  if (/\b(resistances?|immunities|vulnerabilities|resistencias?|inmunidades|vulnerabilidades)\b/.test(query)) {
    const wanted = /\b(immunit|inmunidad|inmunidades)\w*\b/.test(query) ? /immunit|inmunidad/i
      : /\b(vulnerabilit|vulnerabilidad|vulnerabilidades)\w*\b/.test(query) ? /vulnerabilit|vulnerabilidad/i
      : /resistan|resistenc/i;
    const entries = (sheet.traits ?? []).filter((entry) => wanted.test(entry.kind + " " + entry.name + " " + entry.description));
    return { text: entries.length
      ? "Recorded defenses: " + entries.map((entry) => entry.name + (entry.description ? ": " + entry.description : "")).join("; ") + "."
      : "No matching resistances, immunities or vulnerabilities are recorded in your character traits." };
  }

  // Spellbook lookup only reports spells actually recorded on this character.
  const asksSpellList = /\b(list|show|which spells|muestra|lista|dime|ensename|que conjuros tengo|cuales son mis conjuros|que hechizos conozco|cuales son mis hechizos)\b/.test(query)
    && /\b(spells?|spellbook|conjuros?|hechizos?)\b/.test(query);
  if (asksSpellList) {
    const spells = sheet.spellLevels.flatMap((level, index) => level.spells
      .filter((spell) => spell.spellKind !== "prepared" && spell.spellKind !== "spellbook" || spell.prepared)
      .map((spell) => ({ ...spell, spellLevel: index })));
    return { text: spells.length
      ? "Your recorded spells are: " + spells.map((spell) => spell.name + (spell.spellLevel === 0 ? ", cantrip" : ", level " + spell.spellLevel)).join("; ") + "."
      : "You have no spells recorded in your spell list." };
  }

  const spellQuestion = /\b(what does|what is|describe|explain|que hace|que es|explica|describe|para que sirve|cuanto dano|cuanto alcance|que alcance|que nivel)\b/.test(query)
    && /\b(spell|conjuro|hechizo|cantrip|truco)\b/.test(query);
  if (spellQuestion) {
    const knownSpells = sheet.spellLevels.flatMap((level, index) => level.spells
      .filter((spell) => spell.spellKind !== "prepared" && spell.spellKind !== "spellbook" || spell.prepared)
      .map((spell) => ({ spell, level: index })));
    const requested = [...knownSpells].sort((a, b) => normalize(b.spell.name).length - normalize(a.spell.name).length)
      .find(({ spell }) => query.includes(normalize(spell.name)) || (spellVoiceAliases[normalize(spell.name)] ?? []).some(alias => query.includes(normalize(alias))));
    if (requested) {
      const spell = requested.spell;
      const details = [
        spell.description,
        requested.level === 0 ? "Cantrip." : "Spell level " + requested.level + ".",
        spell.damage ? "Recorded damage or healing: " + spell.damage + (spell.damageType ? " " + spell.damageType : "") + "." : "",
        spell.saveAbility ? "Saving throw: " + spell.saveAbility + (spell.saveDC ? ", DC " + spell.saveDC : "") + "." : "",
      ].filter(Boolean);
      return { text: spell.name + ": " + (details.join(" ") || "No description or mechanical details are recorded for this spell.") };
    }
  }

  const asksDeathState = /\b(am i dying|am i stable|estoy muriendo|estoy estable|estado de muerte)\b/.test(query);
  if (asksDeathState) {
    const successes = sheet.deathSuccesses ?? 0;
    const failures = sheet.deathFailures ?? 0;
    return { text: `Death saving throws: ${successes} ${successes === 1 ? "success" : "successes"} and ${failures} ${failures === 1 ? "failure" : "failures"}.` };
  }

  if (/\b(hit points|health|hp|puntos de golpe|vida|salud)\b/.test(query)) {
    return { text: `${character.name} has ${sheet.hpCurrent || "no current hit points recorded"} hit points out of ${sheet.hpMax || "an unset maximum"}${Number(sheet.hpTemp) > 0 ? `, plus ${sheet.hpTemp} temporary hit points` : ""}.` };
  }
  if (/\b(armor|armour|armadura|defense|defence|ca)\b/.test(query) || /\b(armor class|armour class|ac|clase de armadura)\b/.test(query)) {
    return { text: `${character.name}'s armor class is ${sheet.ac || "not set"}.` };
  }
  if (/\b(level|nivel)\b/.test(query) && !/\b(spell|conjuro|hechizo)\b/.test(query)) {
    const classes = character.classes.map((entry) => `${entry.name} level ${entry.level}`).join(", ");
    return { text: `${character.name} is level ${character.level || "not set"} overall${classes ? `, ${classes}` : ""}.` };
  }
  if (/\b(proficiency bonus|bonificador de competencia)\b/.test(query)) {
    return { text: `${character.name}'s proficiency bonus is ${sheet.proficiency || "not set"}.` };
  }
  if (/\b(passive perception|percepcion pasiva)\b/.test(query)) {
    return { text: `${character.name}'s passive perception is ${sheet.passivePerception || "not set"}.` };
  }

  const attackQuestion = /\b(attack|weapon|weapons|damage|bonus|to hit|arma|armas|ataque|dan[oó]|golpe)\b/.test(query);
  if (attackQuestion) {
    const attacks = sheet.attacks.filter((attack) => attack.name.trim());
    const requestedAttack = [...attacks].sort((a, b) => normalize(b.name).length - normalize(a.name).length)
      .find((attack) => query.includes(normalize(attack.name)) || normalizeCompact(query).includes(normalizeCompact(attack.name)));
    if (requestedAttack) {
      const asksBonus = /\b(bonus|to hit|attack roll|bonificador|impactar|ataque)\b/.test(query);
      const asksDamage = /\b(damage|damage die|dano|daño|golpe)\b/.test(query);
      if (asksBonus && !asksDamage) {
        return { text: `${requestedAttack.name} has an attack bonus of ${requestedAttack.bonus || "not set"}.` };
      }
      if (asksDamage && !asksBonus) {
        return { text: `${requestedAttack.name} deals ${requestedAttack.damage || "no damage recorded"} ${requestedAttack.damageType || ""} damage.`.replace(/\s+damage$/, " damage") };
      }
      return { text: `${requestedAttack.name}: attack bonus ${requestedAttack.bonus || "not set"}, damage ${requestedAttack.damage || "not set"} ${requestedAttack.damageType || ""}.` };
    }
    if (/\b(what|which|list|show|have|my|weapons|attacks|armas)\b/.test(query) && attacks.length) {
      return { text: `Your recorded attacks are: ${attacks.map((attack) => `${attack.name}, bonus ${attack.bonus || "not set"}, damage ${attack.damage || "not set"} ${attack.damageType || ""}`).join("; ")}.` };
    }
    if (!attacks.length) return { text: "You have no attacks recorded in your combat list yet." };
    return { error: "I couldn't identify that attack. Please say its name as it appears in your combat list." };
  }

  const inventoryQuestion = /\b(how many|how much|do i have|quantity|cuantos|cuantas|tengo|queda|quedan)\b/.test(query);
  if (inventoryQuestion) {
    const candidates = sheet.items.filter((item) => item.name.trim()).sort((a, b) => normalize(b.name).length - normalize(a.name).length);
    const match = candidates.find((item) => query.includes(normalizeItemName(item.name))) ?? findItem(candidates, query);
    if (match) return { text: `You have ${match.quantity || "an unspecified quantity"} ${match.name} in your backpack.` };
    const generic = query.replace(/\b(how many|how much|do i have|quantity|of|left|remaining|cuantos|cuantas|tengo|me quedan|queda|quedan|hay|en mi mochila)\b/g, "").trim();
    const item = findItem(sheet.items, generic);
    if (item) return { text: `You have ${item.quantity || "an unspecified quantity"} ${item.name} in your backpack.` };
    return { error: "I couldn't identify that item in your backpack. Please say its name." };
  }

  const slotMatch = query.match(/(?:level|nivel)\s*(\d+)/);
  if (/\b(spell slots|slots|spell slot|espacios de conjuro|espacios de hechizo)\b/.test(query)) {
    const requestedLevel = slotMatch ? Number(slotMatch[1]) : 0;
    const slot = requestedLevel > 0 ? sheet.spellLevels[requestedLevel] : undefined;
    if (slot) return { text: `You have ${slot.current} of ${slot.max} level ${requestedLevel} spell slots remaining.` };
    const available = sheet.spellLevels.slice(1).map((entry, index) => entry.max !== "0" ? `level ${index + 1}: ${entry.current} of ${entry.max}` : "").filter(Boolean);
    return { text: available.length ? `Your spell slots are: ${available.join("; ")}.` : "You have no spell slots recorded." };
  }
  return { error: "I don't know how to answer that yet. Try asking about hit points, armor class, level, inventory, or spell slots." };
}
