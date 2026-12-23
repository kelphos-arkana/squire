import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type AppLanguage = "en-US" | "es-MX";
type LanguageContextValue = { language: AppLanguage; setLanguage: (language: AppLanguage) => void; toggleLanguage: () => void };
const LanguageContext = createContext<LanguageContextValue | null>(null);
const STORAGE_KEY = "squire.language";

const translations: Record<string, string> = {
  "Who are you today?": "¿Quién eres hoy?",
  "You don't have any characters yet.": "Todavía no tienes personajes.",
  "Create new character with voice": "Crear personaje nuevo con voz",
  "Create character manually": "Crear personaje manualmente",
  "New character": "Personaje nuevo",
  "Create with voice": "Crear con voz",
  "Create manually": "Crear manualmente",
  "Character graveyard": "Cementerio de personajes",
  "Edit": "Editar",
  "Mark dead": "Marcar como fallecido",
  "Delete": "Eliminar",
  "Level": "Nivel",
  "Continue": "Continuar",
  "Cancel": "Cancelar",
  "Back": "Atrás",
  "Save": "Guardar",
  "Close": "Cerrar",
  "Done": "Listo",
  "Confirm": "Confirmar",
  "Yes": "Sí",
  "No": "No",
  "Name": "Nombre",
  "Character name": "Nombre del personaje",
  "Continue with typed name": "Continuar con el nombre escrito",
  "Information": "Información",
  "Options": "Opciones",
  "Repeat": "Repetir",
  "Manage saved custom content": "Administrar contenido personalizado guardado",
  "Cancel creation": "Cancelar creación",
  "Page not found": "Página no encontrada",
  "The page you're looking for doesn't exist or has been moved.": "La página que buscas no existe o fue movida.",
  "Go home": "Ir al inicio",
  "This page didn't load": "Esta página no se pudo cargar",
  "Something went wrong on our end. You can try refreshing or head back home.": "Algo salió mal. Puedes actualizar la página o volver al inicio.",
  "Try again": "Intentar de nuevo",
  "Accessibility": "Accesibilidad",
  "Accessibility settings": "Ajustes de accesibilidad",
  "Open accessibility settings": "Abrir ajustes de accesibilidad",
  "Combine profiles and adjust each setting. Your choices are saved on this device and do not change character data.": "Combina perfiles y ajusta cada opción. Tus preferencias se guardan en este dispositivo y no modifican los datos del personaje.",
  "Profiles": "Perfiles",
  "Profiles apply a useful starting configuration. You can customize every setting below.": "Los perfiles aplican una configuración inicial útil. Puedes personalizar cada ajuste a continuación.",
  "Low vision": "Visión reducida",
  "Larger text, stronger contrast, larger controls and more spacing.": "Texto más grande, mayor contraste, controles grandes y más espacio.",
  "Reduced mobility": "Movilidad reducida",
  "Simplified interface": "Interfaz simplificada",
  "Dark mode": "Modo oscuro",
  "High contrast": "Alto contraste",
  "Maximum contrast": "Contraste máximo",
  "Standard": "Estándar",
  "Large": "Grande",
  "Extra large": "Muy grande",
  "Text size": "Tamaño del texto",
  "Readable font": "Fuente legible",
  "Control size": "Tamaño de controles",
  "Spacing": "Espaciado",
  "Reduce decoration": "Reducir decoración",
  "Confirm destructive actions": "Confirmar acciones destructivas",
  "Reduce motion": "Reducir movimiento",
  "Reset": "Restablecer",
  "Character": "Personaje",
  "Status": "Estado",
  "Attributes": "Atributos",
  "Saving Throws": "Tiradas de salvación",
  "Skills": "Habilidades",
  "Combat": "Combate",
  "Equipped": "Equipado",
  "Backpack": "Mochila",
  "Languages & Proficiencies": "Idiomas y competencias",
  "Traits & Abilities": "Rasgos y habilidades",
  "Magic": "Magia",
  "Spellcasting classes": "Clases lanzadoras de conjuros",
  "Prepare wizard spells": "Preparar conjuros de mago",
  "Class spell list": "Lista de conjuros de clase",
  "Catalog & Homebrew": "Catálogo y contenido propio",
  "Extras": "Extras",
  "Hit Points": "Puntos de golpe",
  "Armor Class": "Clase de armadura",
  "Initiative": "Iniciativa",
  "Speed": "Velocidad",
  "Proficiency Bonus": "Bonificador por competencia",
  "Experience Points": "Puntos de experiencia",
  "Race": "Raza",
  "Subrace": "Subraza",
  "Class": "Clase",
  "Subclass": "Subclase",
  "Background": "Trasfondo",
  "Alignment": "Alineamiento",
  "Ability Scores": "Puntuaciones de característica",
  "Strength": "Fuerza",
  "Dexterity": "Destreza",
  "Constitution": "Constitución",
  "Intelligence": "Inteligencia",
  "Wisdom": "Sabiduría",
  "Charisma": "Carisma",
  "Proficiencies": "Competencias",
  "Equipment": "Equipo",
  "Inventory": "Inventario",
  "Weapons": "Armas",
  "Armor": "Armadura",
  "Shields": "Escudos",
  "Attacks": "Ataques",
  "Damage": "Daño",
  "Healing": "Curación",
  "Spell Slots": "Espacios de conjuro",
  "Spells": "Conjuros",
  "Cantrips": "Trucos",
  "Short Rest": "Descanso corto",
  "Long Rest": "Descanso largo",
  "Take a short rest": "Tomar un descanso corto",
  "Take a long rest": "Tomar un descanso largo",
  "Add": "Añadir",
  "Remove": "Quitar",
  "Update": "Actualizar",
  "Search": "Buscar",
  "Filter": "Filtrar",
  "Choose": "Elegir",
  "Select": "Seleccionar",
  "Required": "Obligatorio",
  "Optional": "Opcional",
  "None": "Ninguno",
  "Other": "Otro",
  "Description": "Descripción",
  "Notes": "Notas",
  "Quantity": "Cantidad",
  "Weight": "Peso",
  "Value": "Valor",
  "Type": "Tipo",
  "Source": "Origen",
  "Features": "Rasgos",
  "Class Features": "Rasgos de clase",
  "Fighting Style": "Estilo de combate",
  "Metamagic": "Metamagia",
  "Invocations": "Invocaciones",
  "Pact Boon": "Don del pacto",
  "Feats": "Dotes",
  "Choose an option": "Elige una opción",
  "Choose your character": "Elige tu personaje",
  "Create Character": "Crear personaje",
  "Character Details": "Detalles del personaje",
  "Manual": "Manual",
  "Voice": "Voz",
  "English": "English",
  "Español": "Español",
  "A la orden": "A la orden",
  "Listening": "Escuchando",
  "Processing": "Procesando",
  "Responding": "Respondiendo",
  "Tap the button and ask about your character.": "Toca el botón y pregunta sobre tu personaje.",
  "Heard:": "Escuché:",
  "You said:": "Dijiste:",
  "Stop listening": "Dejar de escuchar",
  "Stop speaking": "Dejar de hablar",
  "Open all sections": "Abrir todas las secciones",
  "Close all sections": "Cerrar todas las secciones",
  "Current": "Actual",
  "Calculated": "Calculado",
  "Empty": "Vacío",
  "Keep my current values": "Conservar mis valores actuales",
  "Update to calculated values": "Actualizar a los valores calculados",
  "Keep your manual values?": "¿Conservar tus valores manuales?",
  "Tap to roll": "Toca para tirar",
  "Roll": "Tirar",
  "Roll again": "Volver a tirar",
  "Success": "Éxito",
  "Failure": "Fallo",
  "Loading": "Cargando",
  "Loading character…": "Cargando personaje…",
  "No results found.": "No se encontraron resultados.",
  "Are you sure?": "¿Estás seguro?",
  "This action cannot be undone.": "Esta acción no se puede deshacer.",
  "Delete character": "Eliminar personaje",
  "Dead characters": "Personajes fallecidos",
  "Alive": "Con vida",
  "Deceased": "Fallecido",
};

const sourceNodes = new WeakMap<Text, { source: string; translated: string }>();
const sourceAttributes = new WeakMap<Element, Map<string, { source: string; translated: string }>>();

function translated(value: string, language: AppLanguage): string {
  if (language === "en-US") return value;
  const trimmed = value.trim();
  const result = translations[trimmed];
  if (!result) return value;
  return value.replace(trimmed, result);
}

function translateNode(node: Text, language: AppLanguage) {
  const current = node.nodeValue ?? "";
  const previous = sourceNodes.get(node);
  const source = previous && current === previous.translated ? previous.source : current;
  const next = translated(source, language);
  sourceNodes.set(node, { source, translated: next });
  if (current !== next) node.nodeValue = next;
}

function translateElement(element: Element, language: AppLanguage) {
  const attrs = ["placeholder", "title", "aria-label", "alt"];
  let saved = sourceAttributes.get(element);
  if (!saved) { saved = new Map(); sourceAttributes.set(element, saved); }
  for (const attr of attrs) {
    const current = element.getAttribute(attr);
    if (current === null) continue;
    const previous = saved.get(attr);
    const source = previous && current === previous.translated ? previous.source : current;
    const next = translated(source, language);
    saved.set(attr, { source, translated: next });
    if (current !== next) element.setAttribute(attr, next);
  }
}

function translateTree(root: Node, language: AppLanguage) {
  if (root.nodeType === Node.TEXT_NODE) translateNode(root as Text, language);
  if (root.nodeType === Node.ELEMENT_NODE) {
    const element = root as Element;
    translateElement(element, language);
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) translateNode(node as Text, language);
    element.querySelectorAll("*").forEach((child) => translateElement(child, language));
  }
}

export function AppLanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    if (typeof window === "undefined") return "en-US";
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem("squire.voice-language");
      return stored === "es-MX" ? "es-MX" : "en-US";
    } catch { return "en-US"; }
  });
  const setLanguage = (next: AppLanguage) => setLanguageState(next);
  const toggleLanguage = () => setLanguageState((current) => current === "en-US" ? "es-MX" : "en-US");
  const value = useMemo(() => ({ language, setLanguage, toggleLanguage }), [language]);

  useEffect(() => {
    document.documentElement.lang = language === "es-MX" ? "es-MX" : "en";
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
      window.localStorage.setItem("squire.voice-language", language);
    } catch { /* Language remains active for this session. */ }
    translateTree(document.body, language);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "characterData" && record.target.nodeType === Node.TEXT_NODE) translateNode(record.target as Text, language);
        record.addedNodes.forEach((node) => translateTree(node, language));
        if (record.type === "attributes" && record.target instanceof Element) translateElement(record.target, language);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label", "alt"] });
    return () => observer.disconnect();
  }, [language]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
      <div className="fixed left-3 top-3 z-[60]">
        <button
          type="button"
          onClick={toggleLanguage}
          className="inline-flex min-h-12 items-center gap-2 border-2 border-foreground bg-card px-3 font-semibold shadow-md hover:bg-accent"
          aria-label={language === "es-MX" ? "Cambiar idioma a inglés" : "Change language to Spanish"}
          title={language === "es-MX" ? "Cambiar idioma" : "Change language"}
        >
          <span aria-hidden="true">文A</span>
          <span>{language === "es-MX" ? "Español" : "English"}</span>
        </button>
      </div>
    </LanguageContext.Provider>
  );
}

export function useAppLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useAppLanguage must be used inside AppLanguageProvider");
  return value;
}
