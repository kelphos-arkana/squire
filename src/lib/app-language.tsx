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
  "Barbarian": "Bárbaro",
  "Bard": "Bardo",
  "Cleric": "Clérigo",
  "Druid": "Druida",
  "Fighter": "Guerrero",
  "Monk": "Monje",
  "Paladin": "Paladín",
  "Ranger": "Explorador",
  "Rogue": "Pícaro",
  "Sorcerer": "Hechicero",
  "Warlock": "Brujo",
  "Wizard": "Mago",
  "Dwarf": "Enano",
  "Elf": "Elfo",
  "Halfling": "Mediano",
  "Human": "Humano",
  "Dragonborn": "Dracónido",
  "Gnome": "Gnomo",
  "Half-Elf": "Semielfo",
  "Half-Orc": "Semiorco",
  "Tiefling": "Tiefling",
  "Acrobatics": "Acrobacias",
  "Animal Handling": "Trato con animales",
  "Arcana": "Arcanos",
  "Athletics": "Atletismo",
  "Deception": "Engaño",
  "History": "Historia",
  "Insight": "Perspicacia",
  "Intimidation": "Intimidación",
  "Investigation": "Investigación",
  "Medicine": "Medicina",
  "Nature": "Naturaleza",
  "Perception": "Percepción",
  "Performance": "Interpretación",
  "Persuasion": "Persuasión",
  "Religion": "Religión",
  "Sleight of Hand": "Juego de manos",
  "Stealth": "Sigilo",
  "Survival": "Supervivencia",
  "Blinded": "Cegado",
  "Charmed": "Hechizado",
  "Deafened": "Ensordecido",
  "Frightened": "Asustado",
  "Grappled": "Agarrado",
  "Incapacitated": "Incapacitado",
  "Invisible": "Invisible",
  "Paralyzed": "Paralizado",
  "Petrified": "Petrificado",
  "Poisoned": "Envenenado",
  "Prone": "Derribado",
  "Restrained": "Restringido",
  "Stunned": "Aturdido",
  "Unconscious": "Inconsciente",
  "Acid": "Ácido",
  "Bludgeoning": "Contundente",
  "Cold": "Frío",
  "Fire": "Fuego",
  "Force": "Fuerza",
  "Lightning": "Relámpago",
  "Necrotic": "Necrótico",
  "Piercing": "Perforante",
  "Poison": "Veneno",
  "Psychic": "Psíquico",
  "Radiant": "Radiante",
  "Slashing": "Cortante",
  "Thunder": "Trueno",
  "Light armor": "Armadura ligera",
  "Medium armor": "Armadura intermedia",
  "Heavy armor": "Armadura pesada",
  "Simple weapons": "Armas sencillas",
  "Martial weapons": "Armas marciales",
  "Saving throw proficiency": "Competencia en tiradas de salvación",
  "Character — Squire": "Personaje — Squire",
  "Choose or create your tabletop RPG character.": "Elige o crea tu personaje de rol de mesa.",
  "Squire — an accessible digital character sheet for tabletop RPGs.": "Squire — una hoja de personaje digital accesible para juegos de rol de mesa.",
  "Before creating your character": "Antes de crear tu personaje",
  "I understand": "Lo entiendo",
  "Add feat": "Agregar dote",
  "Total level": "Nivel total",
  "Classes": "Clases",
  "No classes added.": "No se han añadido clases.",
  "Level Up": "Subir de nivel",
  "Hit Dice": "Dados de golpe",
  "Class Resources": "Recursos de clase",
  "Recover spell slots": "Recuperar espacios de conjuro",
  "Apply spell slot recovery": "Aplicar recuperación de espacios de conjuro",
  "Complete Short Rest": "Completar descanso corto",
  "Roll and Apply Short Rest": "Tirar y aplicar descanso corto",
  "Confirm Long Rest": "Confirmar descanso largo",
  "Death saving throws": "Tiradas de salvación contra muerte",
  "Recent Rolls": "Tiradas recientes",
  "No equipment currently equipped.": "No hay equipo equipado actualmente.",
  "New Item": "Objeto nuevo",
  "Carrying capacity": "Capacidad de carga",
  "Add a weight to each item to calculate your total.": "Añade el peso de cada objeto para calcular el total.",
  "You are carrying more than your standard capacity.": "Llevas más peso que tu capacidad estándar.",
  "Currency": "Moneda",
  "Equip": "Equipar",
  "Use": "Usar",
  "Class Features & Feats": "Rasgos de clase y dotes",
  "Preparation limit reached. Unprepare a spell before preparing another.": "Has alcanzado el límite de preparación. Quita un conjuro preparado antes de preparar otro.",
  "Add a spellcasting class to see its available SRD spells here.": "Añade una clase lanzadora de conjuros para ver aquí sus conjuros disponibles del SRD.",
  "Define custom race": "Definir raza personalizada",
  "Define custom subrace": "Definir subraza personalizada",
  "Define custom class": "Definir clase personalizada",
  "Define custom subclass": "Definir subclase personalizada",
  "Define custom background": "Definir trasfondo personalizado",
  "All fields are optional except the name.": "Todos los campos son opcionales excepto el nombre.",
  "Set up your character's identity. You can change everything later on the character sheet.": "Configura la identidad de tu personaje. Después podrás cambiarlo todo en la hoja de personaje.",
  "Edit a saved custom class": "Editar una clase personalizada guardada",
  "Choose a custom class…": "Elige una clase personalizada…",
  "Edit selected class": "Editar la clase seleccionada",
  "Class level": "Nivel de clase",
  "Multiclass": "Multiclase",
  "Add another class and choose how many levels it contributes. Total character level cannot exceed 20.": "Añade otra clase y elige cuántos niveles aporta. El nivel total del personaje no puede superar 20.",
  "Remove class": "Quitar clase",
  "Add another class": "Añadir otra clase",
  "Starting equipment": "Equipo inicial",
  "Always included": "Siempre incluido",
  "Class skill proficiencies": "Competencias en habilidades de clase",
  "Character photograph (optional)": "Fotografía del personaje (opcional)",
  "Remove photograph": "Quitar fotografía",
  "Advance one class level at a time. XP never restricts this process.": "Avanza un nivel de clase a la vez. Los PX nunca restringen este proceso.",
  "Add a new class (multiclass)": "Añadir una clase nueva (multiclase)",
  "Choose a class…": "Elige una clase…",
  "A character cannot exceed level 20.": "Un personaje no puede superar el nivel 20.",
  "First character level": "Primer nivel de personaje",
  "D&D 5e grants the maximum hit die at character level 1.": "D&D 5e otorga el dado de golpe máximo en el nivel 1 del personaje.",
  "Roll hit die": "Tirar dado de golpe",
  "Not rolled yet": "Aún no se ha tirado",
  "Roll the die before continuing.": "Tira el dado antes de continuar.",
  "Choose a subclass…": "Elige una subclase…",
  "Ability scores": "Puntuaciones de característica",
  "Feat": "Dote",
  "Choose a feat…": "Elige una dote…",
  "Feat name": "Nombre de la dote",
  "No catalog feats are available; you can enter a custom feat name.": "No hay dotes disponibles en el catálogo; puedes escribir el nombre de una dote personalizada.",
  "Class features": "Rasgos de clase",
  "Magic and spell slots": "Magia y espacios de conjuro",
  "Search spells…": "Buscar conjuros…",
  "Cantrip": "Truco",
  "Keep all current spells": "Conservar todos los conjuros actuales",
  "Level-up summary": "Resumen de subida de nivel",
  "XP is unchanged. No XP threshold is required.": "Los PX no cambian. No se requiere alcanzar un umbral de PX.",
  "Next": "Siguiente",
  "Confirm Level Up": "Confirmar subida de nivel",
  "Show roll breakdown": "Mostrar desglose de la tirada",
  "Discarded d20": "d20 descartado",
  "Modifiers": "Modificadores",
  "Class Choices": "Elecciones de clase",
  "Choice type": "Tipo de elección",
  "Choice": "Elección",
  "Add choice": "Añadir elección",
  "Mage Armor cannot be active while wearing armor.": "Armadura de mago no puede estar activa mientras llevas armadura.",
  "Armor Class uses 13 + Dexterity modifier while unarmored.": "La clase de armadura usa 13 + el modificador de Destreza mientras no llevas armadura.",
  "No class choices recorded yet.": "Aún no hay elecciones de clase registradas.",
  "No class features or feats added yet.": "Aún no se han añadido rasgos de clase ni dotes.",
  "Restore 1": "Recuperar 1",
  "Add class feature": "Añadir rasgo de clase",
  "Save custom content": "Guardar contenido personalizado",
  "Race name (required)": "Nombre de raza (obligatorio)",
  "Physical characteristics": "Características físicas",
  "Base walking speed": "Velocidad base al caminar",
  "Other movement types": "Otros tipos de movimiento",
  "Ability scores, languages and proficiencies": "Puntuaciones, idiomas y competencias",
  "Weapon proficiencies": "Competencias con armas",
  "Armor proficiencies": "Competencias con armaduras",
  "Tool proficiencies": "Competencias con herramientas",
  "Special characteristics": "Características especiales",
  "Special senses": "Sentidos especiales",
  "Damage resistances": "Resistencias al daño",
  "Condition immunities": "Inmunidades a estados",
  "Racial spells": "Conjuros raciales",
  "Subrace name (required)": "Nombre de subraza (obligatorio)",
  "No parent race": "Sin raza principal",
  "Custom parent race…": "Raza principal personalizada…",
  "Parent race name": "Nombre de la raza principal",
  "Additional benefits": "Beneficios adicionales",
  "Class name (required)": "Nombre de clase (obligatorio)",
  "General and initial proficiencies": "Competencias generales e iniciales",
  "Number of skill choices allowed": "Número de habilidades que se pueden elegir",
  "Starting currency": "Moneda inicial",
  "Class progression (levels 1–20)": "Progresión de clase (niveles 1–20)",
  "Add features at any level. You don't need to fill every level.": "Añade rasgos en cualquier nivel. No necesitas completar todos los niveles.",
  "Spellcasting (optional)": "Lanzamiento de conjuros (opcional)",
  "This class has spellcasting": "Esta clase puede lanzar conjuros",
  "Spellcasting details (type, cantrips, slots, ritual casting…)": "Detalles de lanzamiento (tipo, trucos, espacios, rituales…)",
  "Multiclassing (optional)": "Multiclase (opcional)",
  "Multiclass prerequisites": "Requisitos para multiclase",
  "Subclass name (required)": "Nombre de subclase (obligatorio)",
  "No parent class": "Sin clase principal",
  "Custom parent class…": "Clase principal personalizada…",
  "Parent class name": "Nombre de la clase principal",
  "Subclass progression (levels 1–20)": "Progresión de subclase (niveles 1–20)",
  "Resource pools": "Reservas de recursos",
  "Roleplaying suggestions (optional)": "Sugerencias de interpretación (opcional)",
  "These are suggestions only, not mechanical benefits.": "Son solo sugerencias, no beneficios mecánicos.",
  "Visual presentation": "Presentación visual",
  "Interaction": "Interacción",
  "Comfort": "Comodidad",
  "Reduced mobility": "Movilidad reducida",
  "Larger touch targets, more space and protection for destructive actions.": "Áreas táctiles más grandes, más espacio y protección para acciones destructivas.",
  "Simplified interface": "Interfaz simplificada",
  "Reduces decorative styling while keeping all character information and features available.": "Reduce los elementos decorativos sin ocultar información ni funciones del personaje.",
  "Charcoal backgrounds with warm gold text and details. Saved on this device.": "Fondos color carbón con texto y detalles dorados. Se guarda en este dispositivo.",
  "Readable sans-serif font": "Fuente sans serif legible",
  "Use a simpler letter shape for functional text while keeping decorative headings.": "Usa letras más sencillas en el texto funcional y conserva los encabezados decorativos.",
  "Keep confirmation steps for deleting or removing information.": "Mantiene los pasos de confirmación al borrar o quitar información.",
  "Character deletion mode": "Modo de eliminación de personajes",
  "Enable permanent character deletion": "Activar eliminación permanente de personajes",
  "Keep this off during normal use to prevent accidental deletion.": "Mantén esta opción desactivada durante el uso normal para evitar eliminaciones accidentales.",
  "Limit animations and transitions throughout the app.": "Limita las animaciones y transiciones en toda la aplicación.",
  "Reset settings": "Restablecer ajustes",
  "Saved automatically on this device.": "Se guarda automáticamente en este dispositivo.",
  "Current uses": "Usos actuales",
  "Recovery": "Recuperación",
  "No spellcasting list is associated with this class.": "Esta clase no tiene una lista de conjuros asociada.",
  "Spell choices for this class are handled in the next step when its rules grant them.": "Las elecciones de conjuros de esta clase se gestionan en el siguiente paso cuando sus reglas las conceden.",
  "Squire — Who are you today?": "Squire — ¿Quién eres hoy?",
  "Antes de crear tu personaje": "Before creating your character",
  "Lo entiendo": "I understand",
  "Agregar feat": "Add feat",
  "Todas las opciones incluidas son las del D&D 5e SRD.": "All included options are from the D&D 5e SRD.",
  "¿No encuentras una raza, clase u otra opción? Puedes crearla como": "Can’t find a race, class, or another option? You can create it as",
};


const catalogTranslations: Record<string, string> = {

  "Hill Dwarf": "Enano de las colinas", "High Elf": "Alto elfo", "Lightfoot Halfling": "Mediano piesligeros", "Rock Gnome": "Gnomo de las rocas",
  "Life Domain": "Dominio de la vida", "College of Lore": "Colegio del saber", "Path of the Berserker": "Camino del berserker", "Circle of the Land": "Círculo de la tierra", "Champion": "Campeón", "Way of the Open Hand": "Camino de la mano abierta", "Oath of Devotion": "Juramento de devoción", "Hunter": "Cazador", "Thief": "Ladrón", "Draconic Bloodline": "Linaje dracónico", "The Fiend": "El infernal", "School of Evocation": "Escuela de evocación",
  "Burglar's pack": "Equipo de ladrón", "Diplomat's pack": "Equipo de diplomático", "Dungeoneer's pack": "Equipo de explorador de mazmorras", "Entertainer's pack": "Equipo de artista", "Explorer's pack": "Equipo de explorador", "Priest's pack": "Equipo de sacerdote", "Scholar's pack": "Equipo de erudito",
  "Padded armor": "Armadura acolchada", "Leather armor": "Armadura de cuero", "Studded leather armor": "Armadura de cuero tachonado", "Hide armor": "Armadura de pieles", "Chain shirt": "Camisa de malla", "Scale mail": "Cota de escamas", "Breastplate": "Coraza", "Half plate": "Semiplacas", "Ring mail": "Armadura de anillas", "Chain mail": "Cota de malla", "Splint armor": "Armadura de bandas", "Plate armor": "Armadura completa",
  "Club": "Garrote", "Dagger": "Daga", "Greatclub": "Gran garrote", "Handaxe": "Hacha de mano", "Javelin": "Jabalina", "Light hammer": "Martillo ligero", "Mace": "Maza", "Quarterstaff": "Bastón", "Sickle": "Hoz", "Spear": "Lanza", "Crossbow, light": "Ballesta ligera", "Dart": "Dardo", "Shortbow": "Arco corto", "Sling": "Honda", "Battleaxe": "Hacha de batalla", "Flail": "Mayal", "Glaive": "Guja", "Greataxe": "Hacha grande", "Greatsword": "Espadón", "Halberd": "Alabarda", "Lance": "Lanza de caballería", "Longsword": "Espada larga", "Maul": "Maza a dos manos", "Morningstar": "Lucero del alba", "Pike": "Pica", "Rapier": "Estoque", "Scimitar": "Cimitarra", "Shortsword": "Espada corta", "Trident": "Tridente", "War pick": "Pico de guerra", "Warhammer": "Martillo de guerra", "Whip": "Látigo", "Blowgun": "Cerbatana", "Hand crossbow": "Ballesta de mano", "Heavy crossbow": "Ballesta pesada", "Longbow": "Arco largo",
  "Backpack": "Mochila", "Bedroll": "Saco de dormir", "Rope, hempen (50 feet)": "Cuerda de cáñamo (15 m)", "Torch": "Antorcha", "Rations (1 day)": "Raciones (1 día)", "Waterskin": "Odre", "Tinderbox": "Yesquero", "Crowbar": "Palanca", "Grappling hook": "Gancho de escalada", "Healer's kit": "Kit de sanador", "Potion of healing": "Poción de curación", "Lantern, hooded": "Farol con capucha", "Oil (flask)": "Aceite (frasco)", "Holy symbol (amulet)": "Símbolo sagrado (amuleto)", "Component pouch": "Bolsa de componentes", "Arcane focus (crystal)": "Foco arcano (cristal)", "Spellbook": "Libro de conjuros", "Quiver": "Carcaj", "Arrows (20)": "Flechas (20)", "Crossbow bolts (20)": "Virotes (20)", "Mess kit": "Utensilios de cocina", "Clothes, common": "Ropa común", "Pouch": "Bolsa", "Caltrops (bag of 20)": "Abrojos (bolsa de 20)", "Ball bearings (bag of 1,000)": "Esferas metálicas (bolsa de 1.000)",
  "Riding horse": "Caballo de monta", "Mule": "Mula", "Rowboat": "Bote de remos", "Grappler": "Agarrador",
  "Darkvision": "Visión en la oscuridad", "Dwarven Resilience": "Resistencia enana", "Stonecunning": "Conocimiento de la piedra", "Keen Senses": "Sentidos agudos", "Fey Ancestry": "Ascendencia feérica", "Trance": "Trance", "Lucky": "Afortunado", "Brave": "Valiente", "Halfling Nimbleness": "Agilidad de mediano", "Draconic Ancestry": "Ascendencia dracónica", "Breath Weapon": "Arma de aliento", "Damage Resistance": "Resistencia al daño", "Gnome Cunning": "Astucia gnómica", "Ability Score Increase (choice)": "Aumento de característica (a elección)", "Skill Versatility": "Versatilidad en habilidades", "Menacing": "Amenazador", "Relentless Endurance": "Resistencia incansable", "Savage Attacks": "Ataques salvajes", "Hellish Resistance": "Resistencia infernal", "Infernal Legacy": "Legado infernal", "Dwarven Toughness": "Resistencia enana", "Naturally Stealthy": "Sigilo natural", "Artificer's Lore": "Conocimiento de artificiero", "Tinker": "Artífice",
  "Rage": "Furia", "Unarmored Defense": "Defensa sin armadura", "Spellcasting": "Lanzamiento de conjuros", "Bardic Inspiration": "Inspiración bárdica", "Divine Domain": "Dominio divino", "Druidic": "Druídico", "Fighting Style": "Estilo de combate", "Second Wind": "Segundo aliento", "Martial Arts": "Artes marciales", "Divine Sense": "Sentido divino", "Lay on Hands": "Imposición de manos", "Favored Enemy": "Enemigo predilecto", "Natural Explorer": "Explorador natural", "Expertise": "Pericia", "Sneak Attack": "Ataque furtivo", "Thieves' Cant": "Jerga de ladrones", "Sorcerous Origin": "Origen hechicero", "Otherworldly Patron": " patrón de otro mundo", "Pact Magic": "Magia del pacto", "Arcane Recovery": "Recuperación arcana",
  "Reckless Attack": "Ataque temerario", "Danger Sense": "Sentido del peligro", "Extra Attack": "Ataque adicional", "Fast Movement": "Movimiento rápido", "Feral Instinct": "Instinto salvaje", "Brutal Critical": "Crítico brutal", "Relentless Rage": "Furia implacable", "Persistent Rage": "Furia persistente", "Indomitable Might": "Fuerza indomable", "Primal Champion": "Campeón primigenio", "Jack of All Trades": "Maestro de todo", "Song of Rest": "Canción de descanso", "Font of Inspiration": "Fuente de inspiración", "Countercharm": "Contracanto", "Magical Secrets": "Secretos mágicos", "Channel Divinity": "Canalizar divinidad", "Turn Undead": "Expulsar muertos vivientes", "Destroy Undead": "Destruir muertos vivientes", "Divine Intervention": "Intervención divina", "Wild Shape": "Forma salvaje", "Timeless Body": "Cuerpo eterno", "Beast Spells": "Conjuros bestiales", "Archdruid": "Archidruida", "Action Surge": "Acción súbita", "Martial Archetype": "Arquetipo marcial", "Indomitable": "Indomable", "Ki": "Ki", "Unarmored Movement": "Movimiento sin armadura",
  "Mage Armor": "Armadura de mago", "Cure Wounds": "Curar heridas", "Healing Word": "Palabra de curación", "Mass Cure Wounds": "Curar heridas en masa", "Fireball": "Bola de fuego", "Magic Missile": "Proyectil mágico", "Shield": "Escudo", "Guidance": "Guía", "Light": "Luz", "Sacred Flame": "Llama sagrada", "Eldritch Blast": "Descarga sobrenatural", "Prestidigitation": "Prestidigitación", "Minor Illusion": "Ilusión menor", "Mage Hand": "Mano de mago", "Message": "Mensaje", "Mending": "Reparar", "Ray of Frost": "Rayo de escarcha", "Shocking Grasp": "Toque electrizante", "Vicious Mockery": "Burla dañina", "Thunderwave": "Onda atronadora", "Sleep": "Dormir", "Detect Magic": "Detectar magia", "Identify": "Identificar", "Invisibility": "Invisibilidad", "Misty Step": "Paso brumoso", "Counterspell": "Contrahechizo", "Dispel Magic": "Disipar magia", "Fly": "Volar", "Haste": " acelerar", "Lightning Bolt": "Relámpago", "Revivify": "Revivir", "Spirit Guardians": "Guardianes espirituales", "Spiritual Weapon": "Arma espiritual", "Hold Person": "Inmovilizar persona", "Bless": "Bendecir", "Bane": "Perdición", "Command": "Orden imperiosa", "Shield of Faith": "Escudo de fe", "Guiding Bolt": "Descarga guiada", "Pass without Trace": "Pasar sin dejar rastro", "Hunter's Mark": "Marca del cazador", "Goodberry": "Bayas buenas", "Entangle": "Enmarañar", "Faerie Fire": "Fuego feérico", "Polymorph": "Polimorfar", "Banishment": "Destierro", "Dimension Door": "Puerta dimensional", "Greater Invisibility": "Invisibilidad mayor", "Wall of Fire": "Muro de fuego", "Cone of Cold": "Cono de frío", "Raise Dead": "Levantar a los muertos", "Teleport": "Teletransporte", "Wish": "Deseo", "Zone of Truth": "Zona de verdad", "Word of Recall": "Palabra de regreso",
  "Level": "Nivel", "School": "Escuela", "Casting time": "Tiempo de lanzamiento", "Range": "Alcance", "Components": "Componentes", "Duration": "Duración", "Concentration": "Concentración", "Ritual": "Ritual", "Area": "Área", "Material": "Material", "At Higher Levels": "A niveles superiores", "Category": "Categoría", "Cost": "Coste", "Weight": "Peso", "Properties": "Propiedades", "Armor class": "Clase de armadura", "Strength": "Fuerza", "Stealth": "Sigilo",

};

const sourceNodes = new WeakMap<Text, { source: string; translated: string }>();
  "Hill Dwarf": "Enano de las colinas", "High Elf": "Alto elfo", "Lightfoot Halfling": "Mediano piesligeros", "Rock Gnome": "Gnomo de las rocas",
  "Life Domain": "Dominio de la vida", "College of Lore": "Colegio del saber", "Path of the Berserker": "Camino del berserker", "Circle of the Land": "Círculo de la tierra", "Champion": "Campeón", "Way of the Open Hand": "Camino de la mano abierta", "Oath of Devotion": "Juramento de devoción", "Hunter": "Cazador", "Thief": "Ladrón", "Draconic Bloodline": "Linaje dracónico", "The Fiend": "El infernal", "School of Evocation": "Escuela de evocación",
  "Burglar's pack": "Equipo de ladrón", "Diplomat's pack": "Equipo de diplomático", "Dungeoneer's pack": "Equipo de explorador de mazmorras", "Entertainer's pack": "Equipo de artista", "Explorer's pack": "Equipo de explorador", "Priest's pack": "Equipo de sacerdote", "Scholar's pack": "Equipo de erudito",
  "Padded armor": "Armadura acolchada", "Leather armor": "Armadura de cuero", "Studded leather armor": "Armadura de cuero tachonado", "Hide armor": "Armadura de pieles", "Chain shirt": "Camisa de malla", "Scale mail": "Cota de escamas", "Breastplate": "Coraza", "Half plate": "Semiplacas", "Ring mail": "Armadura de anillas", "Chain mail": "Cota de malla", "Splint armor": "Armadura de bandas", "Plate armor": "Armadura completa",
  "Club": "Garrote", "Dagger": "Daga", "Greatclub": "Gran garrote", "Handaxe": "Hacha de mano", "Javelin": "Jabalina", "Light hammer": "Martillo ligero", "Mace": "Maza", "Quarterstaff": "Bastón", "Sickle": "Hoz", "Spear": "Lanza", "Crossbow, light": "Ballesta ligera", "Dart": "Dardo", "Shortbow": "Arco corto", "Sling": "Honda", "Battleaxe": "Hacha de batalla", "Flail": "Mayal", "Glaive": "Guja", "Greataxe": "Hacha grande", "Greatsword": "Espadón", "Halberd": "Alabarda", "Lance": "Lanza de caballería", "Longsword": "Espada larga", "Maul": "Maza a dos manos", "Morningstar": "Lucero del alba", "Pike": "Pica", "Rapier": "Estoque", "Scimitar": "Cimitarra", "Shortsword": "Espada corta", "Trident": "Tridente", "War pick": "Pico de guerra", "Warhammer": "Martillo de guerra", "Whip": "Látigo", "Blowgun": "Cerbatana", "Hand crossbow": "Ballesta de mano", "Heavy crossbow": "Ballesta pesada", "Longbow": "Arco largo",
  "Backpack": "Mochila", "Bedroll": "Saco de dormir", "Rope, hempen (50 feet)": "Cuerda de cáñamo (15 m)", "Torch": "Antorcha", "Rations (1 day)": "Raciones (1 día)", "Waterskin": "Odre", "Tinderbox": "Yesquero", "Crowbar": "Palanca", "Grappling hook": "Gancho de escalada", "Healer's kit": "Kit de sanador", "Potion of healing": "Poción de curación", "Lantern, hooded": "Farol con capucha", "Oil (flask)": "Aceite (frasco)", "Holy symbol (amulet)": "Símbolo sagrado (amuleto)", "Component pouch": "Bolsa de componentes", "Arcane focus (crystal)": "Foco arcano (cristal)", "Spellbook": "Libro de conjuros", "Quiver": "Carcaj", "Arrows (20)": "Flechas (20)", "Crossbow bolts (20)": "Virotes (20)", "Mess kit": "Utensilios de cocina", "Clothes, common": "Ropa común", "Pouch": "Bolsa", "Caltrops (bag of 20)": "Abrojos (bolsa de 20)", "Ball bearings (bag of 1,000)": "Esferas metálicas (bolsa de 1.000)",
  "Riding horse": "Caballo de monta", "Mule": "Mula", "Rowboat": "Bote de remos", "Grappler": "Agarrador",
  "Darkvision": "Visión en la oscuridad", "Dwarven Resilience": "Resistencia enana", "Stonecunning": "Conocimiento de la piedra", "Keen Senses": "Sentidos agudos", "Fey Ancestry": "Ascendencia feérica", "Trance": "Trance", "Lucky": "Afortunado", "Brave": "Valiente", "Halfling Nimbleness": "Agilidad de mediano", "Draconic Ancestry": "Ascendencia dracónica", "Breath Weapon": "Arma de aliento", "Damage Resistance": "Resistencia al daño", "Gnome Cunning": "Astucia gnómica", "Ability Score Increase (choice)": "Aumento de característica (a elección)", "Skill Versatility": "Versatilidad en habilidades", "Menacing": "Amenazador", "Relentless Endurance": "Resistencia incansable", "Savage Attacks": "Ataques salvajes", "Hellish Resistance": "Resistencia infernal", "Infernal Legacy": "Legado infernal", "Dwarven Toughness": "Resistencia enana", "Naturally Stealthy": "Sigilo natural", "Artificer's Lore": "Conocimiento de artificiero", "Tinker": "Artífice",
  "Rage": "Furia", "Unarmored Defense": "Defensa sin armadura", "Spellcasting": "Lanzamiento de conjuros", "Bardic Inspiration": "Inspiración bárdica", "Divine Domain": "Dominio divino", "Druidic": "Druídico", "Fighting Style": "Estilo de combate", "Second Wind": "Segundo aliento", "Martial Arts": "Artes marciales", "Divine Sense": "Sentido divino", "Lay on Hands": "Imposición de manos", "Favored Enemy": "Enemigo predilecto", "Natural Explorer": "Explorador natural", "Expertise": "Pericia", "Sneak Attack": "Ataque furtivo", "Thieves' Cant": "Jerga de ladrones", "Sorcerous Origin": "Origen hechicero", "Otherworldly Patron": " patrón de otro mundo", "Pact Magic": "Magia del pacto", "Arcane Recovery": "Recuperación arcana",
  "Reckless Attack": "Ataque temerario", "Danger Sense": "Sentido del peligro", "Extra Attack": "Ataque adicional", "Fast Movement": "Movimiento rápido", "Feral Instinct": "Instinto salvaje", "Brutal Critical": "Crítico brutal", "Relentless Rage": "Furia implacable", "Persistent Rage": "Furia persistente", "Indomitable Might": "Fuerza indomable", "Primal Champion": "Campeón primigenio", "Jack of All Trades": "Maestro de todo", "Song of Rest": "Canción de descanso", "Font of Inspiration": "Fuente de inspiración", "Countercharm": "Contracanto", "Magical Secrets": "Secretos mágicos", "Channel Divinity": "Canalizar divinidad", "Turn Undead": "Expulsar muertos vivientes", "Destroy Undead": "Destruir muertos vivientes", "Divine Intervention": "Intervención divina", "Wild Shape": "Forma salvaje", "Timeless Body": "Cuerpo eterno", "Beast Spells": "Conjuros bestiales", "Archdruid": "Archidruida", "Action Surge": "Acción súbita", "Martial Archetype": "Arquetipo marcial", "Indomitable": "Indomable", "Ki": "Ki", "Unarmored Movement": "Movimiento sin armadura",
  "Mage Armor": "Armadura de mago", "Cure Wounds": "Curar heridas", "Healing Word": "Palabra de curación", "Mass Cure Wounds": "Curar heridas en masa", "Fireball": "Bola de fuego", "Magic Missile": "Proyectil mágico", "Shield": "Escudo", "Guidance": "Guía", "Light": "Luz", "Sacred Flame": "Llama sagrada", "Eldritch Blast": "Descarga sobrenatural", "Prestidigitation": "Prestidigitación", "Minor Illusion": "Ilusión menor", "Mage Hand": "Mano de mago", "Message": "Mensaje", "Mending": "Reparar", "Ray of Frost": "Rayo de escarcha", "Shocking Grasp": "Toque electrizante", "Vicious Mockery": "Burla dañina", "Thunderwave": "Onda atronadora", "Sleep": "Dormir", "Detect Magic": "Detectar magia", "Identify": "Identificar", "Invisibility": "Invisibilidad", "Misty Step": "Paso brumoso", "Counterspell": "Contrahechizo", "Dispel Magic": "Disipar magia", "Fly": "Volar", "Haste": " acelerar", "Lightning Bolt": "Relámpago", "Revivify": "Revivir", "Spirit Guardians": "Guardianes espirituales", "Spiritual Weapon": "Arma espiritual", "Hold Person": "Inmovilizar persona", "Bless": "Bendecir", "Bane": "Perdición", "Command": "Orden imperiosa", "Shield of Faith": "Escudo de fe", "Guiding Bolt": "Descarga guiada", "Pass without Trace": "Pasar sin dejar rastro", "Hunter's Mark": "Marca del cazador", "Goodberry": "Bayas buenas", "Entangle": "Enmarañar", "Faerie Fire": "Fuego feérico", "Polymorph": "Polimorfar", "Banishment": "Destierro", "Dimension Door": "Puerta dimensional", "Greater Invisibility": "Invisibilidad mayor", "Wall of Fire": "Muro de fuego", "Cone of Cold": "Cono de frío", "Raise Dead": "Levantar a los muertos", "Teleport": "Teletransporte", "Wish": "Deseo", "Zone of Truth": "Zona de verdad", "Word of Recall": "Palabra de regreso",
  "Level": "Nivel", "School": "Escuela", "Casting time": "Tiempo de lanzamiento", "Range": "Alcance", "Components": "Componentes", "Duration": "Duración", "Concentration": "Concentración", "Ritual": "Ritual", "Area": "Área", "Material": "Material", "At Higher Levels": "A niveles superiores", "Category": "Categoría", "Cost": "Coste", "Weight": "Peso", "Properties": "Propiedades", "Armor class": "Clase de armadura", "Strength": "Fuerza", "Stealth": "Sigilo",

const sourceNodes = new WeakMap<Text, { source: string; translated: string }>();
const sourceAttributes = new WeakMap<Element, Map<string, { source: string; translated: string }>>();

const allTranslations = { ...translations, ...catalogTranslations };
const reverseTranslations = Object.fromEntries(Object.entries(allTranslations).map(([english, spanish]) => [spanish, english])) as Record<string, string>;

function translated(value: string, language: AppLanguage): string {
  const trimmed = value.trim();
  const result = language === "es-MX" ? allTranslations[trimmed] : reverseTranslations[trimmed];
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
  const attrs = ["placeholder", "title", "aria-label", "alt", "content"];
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
    document.title = translated(document.title, language);
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
      window.localStorage.setItem("squire.voice-language", language);
    } catch { /* Language remains active for this session. */ }
    translateTree(document.head, language);
    translateTree(document.body, language);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "characterData" && record.target.nodeType === Node.TEXT_NODE) translateNode(record.target as Text, language);
        record.addedNodes.forEach((node) => translateTree(node, language));
        if (record.type === "attributes" && record.target instanceof Element) translateElement(record.target, language);
      }
    });
    const options = { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label", "alt", "content"] };
    observer.observe(document.head, options);
    observer.observe(document.body, options);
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
