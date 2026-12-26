import { translateAppText } from "./app-language";

type VoiceLanguage = "en-US" | "es-MX";

const exact: Record<string, string> = {
  "I didn't catch that. Please try again.": "No te entendí. Inténtalo de nuevo, por favor.",
  "I couldn't find damage dice for your last action. Nothing was rolled.": "No encontré dados de daño para tu última acción. No se hizo ninguna tirada.",
  "I couldn't roll this damage because its dice or modifiers are invalid. Nothing was changed.": "No pude tirar este daño porque sus dados o modificadores no son válidos. No se cambió nada.",
  "Please say Strength or Dexterity, or say cancel to keep the default.": "Di Fuerza o Destreza, o di cancelar para mantener la opción predeterminada.",
  "I can no longer find that spell in your combat list. Nothing was rolled.": "Ya no encuentro ese conjuro en tu lista de combate. No se hizo ninguna tirada.",
  "I couldn't resolve this spell because its roll settings or modifiers are invalid. No slot was spent.": "No pude resolver este conjuro porque sus ajustes de tirada o modificadores no son válidos. No se gastó ningún espacio.",
  "I can no longer find that attack in your combat list. Nothing was rolled.": "Ya no encuentro ese ataque en tu lista de combate. No se hizo ninguna tirada.",
  "This action does not use an attack roll. Nothing was rolled.": "Esta acción no utiliza una tirada de ataque. No se hizo ninguna tirada.",
  "I couldn't roll this attack because its die or bonus is invalid. Nothing was changed.": "No pude tirar este ataque porque su dado o bonificador no es válido. No se cambió nada.",
  "Your hit point values are incomplete or invalid. Nothing was changed.": "Tus valores de puntos de golpe están incompletos o no son válidos. No se cambió nada.",
  "Cancelled. Your hit points were not changed.": "Cancelado. Tus puntos de golpe no cambiaron.",
  "The current quantity is invalid. Nothing was changed.": "La cantidad actual no es válida. No se cambió nada.",
  "I couldn't find that weapon in your backpack.": "No pude encontrar esa arma en tu mochila.",
  "You don't have that weapon in your backpack.": "No tienes esa arma en tu mochila.",
  "You can ask about your hit points, armor class, level, inventory, or spell slots. You can also say take five damage or heal five hit points. For example: how many arrows do I have?": "Puedes preguntar por tus puntos de golpe, clase de armadura, nivel, inventario o espacios de conjuro. También puedes decir «recibe cinco puntos de daño» o «cura cinco puntos de golpe». Por ejemplo: «¿Cuántas flechas tengo?».",
  "I don't know how to answer that yet. Try asking about hit points, armor class, level, inventory, or spell slots.": "Todavía no sé responder eso. Prueba preguntar por tus puntos de golpe, clase de armadura, nivel, inventario o espacios de conjuro.",
  "You have no attacks recorded in your combat list yet.": "Todavía no tienes ataques registrados en tu lista de combate.",
  "I couldn't identify that item in your backpack. Please say its name.": "No pude identificar ese objeto en tu mochila. Di su nombre, por favor.",
  "I couldn't identify that attack. Please say its name as it appears in your combat list.": "No pude identificar ese ataque. Di su nombre tal como aparece en tu lista de combate.",
  "Cancelled. No attack was rolled.": "Cancelado. No se hizo ninguna tirada de ataque.",
  "Cancelled. The spell was not cast.": "Cancelado. No se lanzó el conjuro.",
  "Cancelled. Your backpack was not changed.": "Cancelado. Tu mochila no cambió.",
  "Please say yes to confirm or no to cancel.": "Di sí para confirmar o no para cancelar.",
  "Please choose weapons, armor, shields, magic items, consumables, other equipment, or everything.": "Elige armas, armaduras, escudos, objetos mágicos, consumibles, otros objetos de equipo o todo.",
  "Please say yes to roll the attack or no to cancel.": "Di sí para tirar el ataque o no para cancelar.",
  "Speech output is not available in this browser.": "Este navegador no permite respuestas habladas.",
  "I didn't hear anything. Please try again.": "No escuché nada. Inténtalo de nuevo, por favor.",
  "I couldn't access a microphone.": "No pude acceder al micrófono.",
  "I couldn't understand that. Please try again.": "No pude entender eso. Inténtalo de nuevo, por favor.",
  "I couldn't start listening. Please try again.": "No pude empezar a escuchar. Inténtalo de nuevo, por favor.",
  "Listening for confirmation. Say yes or no.": "Escuchando la confirmación. Di sí o no.",
  "Listening. Ask about your character, inventory, attacks, or spell slots.": "Te escucho. Pregunta por tu personaje, inventario, ataques o espacios de conjuro.",
  "The browser speech recognition service is unavailable.": "El servicio de reconocimiento de voz del navegador no está disponible.",
  "You don't have enough of that currency. Nothing was changed.": "No tienes suficiente de esa moneda. No se hizo ningún cambio.",
  "There are not enough items in your backpack. Nothing was changed.": "No tienes suficientes objetos en tu mochila. No se hizo ningún cambio.",
  "Squire is set to Spanish. Please give the command in Spanish.": "Squire está configurado en español. Da la instrucción en español, por favor.",
  "Squire is set to English. Please give the command in English.": "Squire está configurado en inglés. Da la instrucción en inglés, por favor.",
  "Name?": "¿Nombre?",
  "Class?": "¿Clase?",
  "Race?": "¿Raza?",
  "Subrace?": "¿Subraza?",
  "Background?": "¿Trasfondo?",
  "Alignment?": "¿Alineamiento?",
  "Class level?": "¿Nivel de clase?",
  "Subclass?": "¿Subclase?",
  "Class skill proficiencies?": "¿Competencias en habilidades de clase?",
  "Starting equipment?": "¿Equipo inicial?",
  "Racial ability bonuses?": "¿Bonificadores raciales a características?",
  "Hit point method?": "¿Método para los puntos de golpe?",
  "Spell selection?": "¿Selección de conjuros?",
  "Ability score method?": "¿Método para generar las puntuaciones?",
  "Strength?": "¿Fuerza?",
  "Dexterity?": "¿Destreza?",
  "Constitution?": "¿Constitución?",
  "Intelligence?": "¿Inteligencia?",
  "Wisdom?": "¿Sabiduría?",
  "Charisma?": "¿Carisma?",
  "Your character's name. Say the name you want to use.": "El nombre de tu personaje. Di el nombre que quieres usar.",
  "Your class defines your character's main abilities, combat role, and special features. The available list contains SRD options. To use another class, say Create custom class.": "Tu clase define las habilidades principales, el papel en combate y los rasgos especiales de tu personaje. La lista contiene opciones del SRD. Para usar otra clase, di «crear clase personalizada».",
  "Your race describes your character's ancestry and grants traits such as movement, senses, and other features. The available list contains SRD options. To use another race, say Create custom race.": "Tu raza describe la ascendencia de tu personaje y concede rasgos como movimiento, sentidos y otras características. La lista contiene opciones del SRD. Para usar otra raza, di «crear raza personalizada».",
  "Your subrace is a more specific lineage within your race and can grant additional traits and ability bonuses. The available list contains SRD options. To use another subrace, say Create custom subrace.": "Tu subraza es una línea de ascendencia más específica dentro de tu raza y puede conceder rasgos y bonificadores adicionales. La lista contiene opciones del SRD. Para usar otra subraza, di «crear subraza personalizada».",
  "Your background describes what your character did before becoming an adventurer. It can grant skills and other proficiencies. The available list contains SRD options. To use another background, say Create custom background.": "Tu trasfondo describe a qué se dedicaba tu personaje antes de convertirse en aventurero. Puede conceder habilidades y otras competencias. La lista contiene opciones del SRD. Para usar otro trasfondo, di «crear trasfondo personalizado».",
  "Alignment describes your character moral outlook and attitude toward order and chaos.": "El alineamiento describe la perspectiva moral de tu personaje y su actitud hacia el orden y el caos.",
  "Your class level determines which features and spells your character has. The total character level cannot exceed 20.": "El nivel de clase determina qué rasgos y conjuros tiene tu personaje. El nivel total del personaje no puede superar 20.",
  "Your subclass specializes your class and grants additional features. The available list contains SRD options. To use another subclass, say Create custom subclass.": "Tu subclase especializa tu clase y concede rasgos adicionales. La lista contiene opciones del SRD. Para usar otra subclase, di «crear subclase personalizada».",
  "Your class grants proficiency in a number of skills. Choose each one from the available list. These proficiencies improve your skill checks.": "Tu clase concede competencia en varias habilidades. Elige cada una de la lista disponible. Estas competencias mejoran tus pruebas de habilidad.",
  "Choose the equipment your class provides. Fixed equipment is added automatically; you only need to make the listed choices.": "Elige el equipo que proporciona tu clase. El equipo fijo se añade automáticamente; solo debes elegir entre las opciones indicadas.",
  "Your ancestry grants additional bonuses to selected ability scores. Choose the required number of different abilities.": "Tu ascendencia concede bonificadores adicionales a ciertas características. Elige la cantidad requerida de características distintas.",
  "Your first character level receives the maximum value of its hit die. Later levels use either the average or a roll, plus your Constitution modifier.": "En el primer nivel de personaje recibes el valor máximo del dado de golpe. En los niveles posteriores puedes usar el promedio o tirar el dado, y sumar tu modificador de Constitución.",
  "Choose the spells your character knows, prepares, or records in a spellbook. Squire will enforce the number of choices allowed by your class and level.": "Elige los conjuros que tu personaje conoce, prepara o registra en su libro de conjuros. Squire respetará la cantidad de elecciones permitida por tu clase y nivel.",
  "Choose how to generate your six ability scores. Manual lets you say each score. Standard array assigns 15, 14, 13, 12, 10 and 8 once each. Point buy uses 27 points. Rolling generates six rolls using four six-sided dice and discards the lowest die.": "Elige cómo generar tus seis puntuaciones de característica. La asignación manual permite decir cada puntuación. El arreglo estándar asigna una vez cada valor: 15, 14, 13, 12, 10 y 8. La compra de puntos utiliza 27 puntos. Tirar genera seis resultados con cuatro dados de seis caras y descarta el más bajo.",
  "Strength measures physical power. Say a score between 3 and 20, or one of the available values for your chosen method.": "La Fuerza mide el poder físico. Di una puntuación entre 3 y 20, o uno de los valores disponibles para el método elegido.",
  "Dexterity measures agility, reflexes and balance. Say a score between 3 and 20, or one of the available values for your chosen method.": "La Destreza mide la agilidad, los reflejos y el equilibrio. Di una puntuación entre 3 y 20, o uno de los valores disponibles para el método elegido.",
  "Constitution measures endurance and resilience. Say a score between 3 and 20, or one of the available values for your chosen method.": "La Constitución mide la resistencia y la fortaleza. Di una puntuación entre 3 y 20, o uno de los valores disponibles para el método elegido.",
  "Intelligence measures reasoning, memory and knowledge. Say a score between 3 and 20, or one of the available values for your chosen method.": "La Inteligencia mide el razonamiento, la memoria y el conocimiento. Di una puntuación entre 3 y 20, o uno de los valores disponibles para el método elegido.",
  "Wisdom measures awareness, intuition and insight. Say a score between 3 and 20, or one of the available values for your chosen method.": "La Sabiduría mide la percepción, la intuición y el discernimiento. Di una puntuación entre 3 y 20, o uno de los valores disponibles para el método elegido.",
  "Charisma measures confidence, presence and force of personality. Say a score between 3 and 20, or one of the available values for your chosen method.": "El Carisma mide la confianza, la presencia y la fuerza de personalidad. Di una puntuación entre 3 y 20, o uno de los valores disponibles para el método elegido.",
  "Say the name you want for your character.": "Di el nombre que quieres para tu personaje.",
  "Choose a class level from 1 to 20.": "Elige un nivel de clase del 1 al 20.",
  "Choose Average or Roll hit dice.": "Elige Promedio o Tirar dados de golpe.",
  "Say the option number or its name.": "Di el número de la opción o su nombre.",
  "Available options are: ": "Las opciones disponibles son: ",
  "Creation cancelled.": "Creación cancelada.",
  "This is the first step. Name?": "Este es el primer paso. ¿Nombre?",
  "Available skills: ": "Habilidades disponibles: ",
  "Already selected: ": "Ya elegidas: ",
  "Choose ": "Elige ",
  " more.": " más.",
  "Available spells: ": "Conjuros disponibles: ",
  "Starting equipment complete.": "Equipo inicial completado.",
  "Available choices are: ": "Las opciones disponibles son: ",
  "Available abilities are: ": "Las características disponibles son: ",
  "You can say your choice, Information, Options, Repeat, Go back, or Cancel creation.": "Puedes decir tu elección, Información, Opciones, Repetir, Volver atrás o Cancelar creación.",
  "I didn't hear a name. Name?": "No escuché ningún nombre. ¿Nombre?",
  "Please choose Manual assignment, Standard array, Point buy, or Roll 4d6 drop the lowest.": "Elige Asignación manual, Arreglo estándar, Compra de puntos o Tirar 4d6 y descartar el más bajo.",
  "Please choose Average or Roll hit dice.": "Elige Promedio o Tirar dados de golpe.",
  "Ability scores saved.": "Puntuaciones de característica guardadas.",
  "Choose a different ability from the available options.": "Elige otra característica de las opciones disponibles.",
  "That ability is already selected.": "Esa característica ya está seleccionada.",
  "Racial bonuses selected.": "Bonificadores raciales seleccionados.",
  "Selected. Choose ": "Seleccionado. Elige ",
  "That score is already assigned or unavailable. Remaining scores are: ": "Esa puntuación ya está asignada o no está disponible. Las puntuaciones restantes son: ",
  "Point buy scores must be between 8 and 15.": "Las puntuaciones de compra de puntos deben estar entre 8 y 15.",
  "Manual scores must be between 3 and 20. Try again.": "Las puntuaciones manuales deben estar entre 3 y 20. Inténtalo de nuevo.",
  "That would exceed the 27 point budget. Choose a lower score.": "Eso superaría el presupuesto de 27 puntos. Elige una puntuación menor.",
  "Opening the custom ": "Abriendo el editor personalizado de ",
  " editor.": " .",
  "Say Options to hear the numbered choices.": "Di Opciones para escuchar las elecciones numeradas.",
  "Say Options to hear the available spells. Say Done when finished if the choice is optional.": "Di Opciones para escuchar los conjuros disponibles. Di Listo al terminar si la elección es opcional.",
};

export function localizeVoiceMessage(message: string, language: VoiceLanguage): string {
  if (language !== "es-MX") return message;
  if (message.includes("Your choices are ready.")) {
    return message
      .replace(/\. Level /, ". Nivel ")
      .replace("Hit points:", "Puntos de golpe:")
      .replace("not set", "sin configurar")
      .replace(/spell choices entered\./, "elecciones de conjuro registradas.")
      .replace("Your choices are ready. Review the remaining details, then create your character.", "Tus elecciones están listas. Revisa los detalles restantes y crea tu personaje.");
  }
  const backpackMatch = message.match(/^You have the following items in your backpack: (.+)\.$/);
  if (backpackMatch) return "Llevas en la mochila: " + backpackMatch[1]
    .replace(/copper pieces/g, "monedas de cobre")
    .replace(/silver pieces/g, "monedas de plata")
    .replace(/electrum pieces/g, "monedas de electro")
    .replace(/gold pieces/g, "monedas de oro")
    .replace(/platinum pieces/g, "monedas de platino") + ".";
  if (message === "Your backpack is empty.") return "Tu mochila está vacía.";
  const categoryMatch = message.match(/^Your (weapons|armor|shields|magic items|consumables|other equipment) in your backpack: (.+)\.$/);
  if (categoryMatch) {
    const labels: Record<string, string> = { weapons: "armas", armor: "armaduras", shields: "escudos", "magic items": "objetos mágicos", consumables: "consumibles", "other equipment": "otros objetos de equipo" };
    return "En tu mochila, " + labels[categoryMatch[1]] + ": " + categoryMatch[2] + ".";
  }
  const emptyCategoryMatch = message.match(/^You have no (weapons|armor|shields|magic items|consumables|other equipment) in your backpack\.$/);
  if (emptyCategoryMatch) {
    const labels: Record<string, string> = { weapons: "armas", armor: "armaduras", shields: "escudos", "magic items": "objetos mágicos", consumables: "consumibles", "other equipment": "otros objetos de equipo" };
    return "No llevas " + labels[emptyCategoryMatch[1]] + " en tu mochila.";
  }
  if (message === "Which category? Weapons, armor, shields, magic items, consumables, other equipment, or everything?") return "¿Qué categoría? Armas, armaduras, escudos, objetos mágicos, consumibles, otros objetos de equipo o todo.";
  const equippedMatch = message.match(/^You have the following items equipped: (.+)\.$/);
  if (equippedMatch) return "Llevas equipado: " + equippedMatch[1] + ".";
  if (message === "You have no items equipped.") return "No llevas ningún objeto equipado.";


  if (exact[message]) return exact[message];

  const equipmentPatterns: Array<[RegExp, (...groups: string[]) => string]> = [
    [/^Your equipped armor is: (.+)\.$/, (items) => "Llevas equipada esta armadura: " + items + "."],
    [/^You have no armor equipped\.$/, () => "No llevas ninguna armadura equipada."],
    [/^Your equipped shield is: (.+)\.$/, (items) => "Llevas equipado este escudo: " + items + "."],
    [/^You have no shield equipped\.$/, () => "No llevas ningún escudo equipado."],
    [/^Your magic items are: (.+)\.$/, (items) => "Tus objetos mágicos son: " + items + "."],
    [/^You have no magic items in your backpack\.$/, () => "No llevas objetos mágicos en tu mochila."],
    [/^You have (.+) in your backpack\.$/, (items) => "Llevas en tu mochila: " + items + "."],
    [/^You have no potions in your backpack\.$/, () => "No llevas pociones en tu mochila."],
  ];
  for (const [pattern, replace] of equipmentPatterns) {
    const match = message.match(pattern);
    if (match) return replace(...match.slice(1));
  }

  const patterns: Array<[RegExp, (...groups: string[]) => string]> = [
    [/^Available options are: (.+?)\. Say the option number or its name\.$/, (options) => "Las opciones disponibles son: " + options + ". Di el número de la opción o su nombre."],
    [/^Available skills: (.+?)\. Already selected: (.+?)\. Choose (\d+) more\.$/, (available, selected, count) => "Habilidades disponibles: " + available + ". Ya elegidas: " + selected + ". Elige " + count + " más."],
    [/^Choose (\d+) class skills\. Already selected: (.+?)\. You need (\d+) more\. Say Options to hear the numbered list\.$/, (count, selected, remaining) => "Elige " + count + " habilidades de clase. Ya elegidas: " + selected + ". Te faltan " + remaining + ". Di Opciones para escuchar la lista numerada."],
    [/^Available choices are: (.+?)\.$/, (choices) => "Las opciones disponibles son: " + choices + "."],
    [/^Available abilities are: (.+?)\.$/, (abilities) => "Las características disponibles son: " + abilities + "."],
    [/^Choose (\d+) (cantrips|spells)\. Say Options to hear the available spells\. Say Done when finished if the choice is optional\.$/, (count, type) => "Elige " + count + (type === "cantrips" ? " trucos." : " conjuros.") + " Di Opciones para escuchar los conjuros disponibles. Di Listo al terminar si la elección es opcional."],
    [/^Choose a class level from 1 to 20\.$/, () => "Elige un nivel de clase del 1 al 20."],
    [/^Hit point method\? Say Average or Roll hit dice\.$/, () => "¿Método para los puntos de golpe? Di Promedio o Tirar dados de golpe."],
    [/^Ability score method\? Say Manual assignment, Standard array, Point buy, or Roll 4d6 drop the lowest\.$/, () => "¿Método para generar las puntuaciones? Di Asignación manual, Arreglo estándar, Compra de puntos o Tirar 4d6 y descartar el más bajo."],
    [/^You can say your choice, Information, Options, Repeat, Go back, or Cancel creation\.$/, () => "Puedes decir tu elección, Información, Opciones, Repetir, Volver atrás o Cancelar creación."],
    [/^I couldn't match that to an available (.+?)\. Say Options to hear the list, or try again\.$/, (label) => "No pude encontrar una opción de " + label + " que coincida. Di Opciones para escuchar la lista o inténtalo de nuevo."],
    [/^Please say a number for (.+?)\.$/, (label) => "Di un número para " + label + ", por favor."],
    [/^You can choose only (\d+) skills\.$/, (count) => "Solo puedes elegir " + count + " habilidades."],
    [/^(.+?) selected\. Already selected: (.+?)\. Choose (\d+) more\.$/, (choice, selected, count) => choice + " seleccionado. Ya elegidas: " + selected + ". Elige " + count + " más."],
    [/^You have (\d+) (.+?) Hit Dice available\. How many do you want to roll(?: for healing)?\?$/, (count, cls) => `Tienes ${count} Dados de Golpe de ${cls} disponibles. ¿Cuántos quieres tirar para curarte?`],
    [/^Please confirm: roll (\d+) (.+?) Hit Dice for healing\? Say yes to confirm or no to cancel\.$/, (count, cls) => `Confirma: ¿tiro ${count} Dados de Golpe de ${cls} para curarte? Di sí para confirmar o no para cancelar.`],
    [/^Short rest complete\. You recovered (\d+) hit points\. You have (\d+) (.+?) Hit Dice remaining\. Warlock Pact Magic slots have been restored when applicable\.$/, (healing, remaining, cls) => `Descanso corto completado. Recuperaste ${healing} puntos de golpe. Te quedan ${remaining} Dados de Golpe de ${cls}. Los espacios de magia de pacto del Brujo se recuperaron si correspondía.`],
    [/^Long rest complete\. Your hit points, spell slots, and Pact Magic slots are restored\. You also recovered the Hit Dice allowed by the rules\.$/, () => "Descanso largo completado. Recuperaste todos tus puntos de golpe y todos tus espacios de conjuro. También recuperaste los Dados de Golpe que permiten las reglas."],
    [/^Which class Hit Die do you want to use\? (.+)\.$/, (classes) => "¿Qué Dado de Golpe de clase quieres usar? " + classes + "."],
    [/^Please confirm: take a long rest\? This restores hit points, spell slots, Pact Magic slots, and some spent Hit Dice\. Say yes to confirm or no to cancel\.$/, () => "Confirma: ¿tomamos un descanso largo? Recuperarás puntos de golpe, espacios de conjuro, espacios de magia de pacto y algunos Dados de Golpe gastados. Di sí para confirmar o no para cancelar."],
    [/^You have no Hit Dice available to spend\. Short-rest class resources have been restored when applicable\.$/, () => "No tienes Dados de Golpe disponibles. Se recuperaron los recursos de clase que correspondan a un descanso corto."],

    [/^Please confirm: roll an attack with (.+)\? Say yes to roll or no to cancel\.$/, (name) => "Confirma: ¿hacemos una tirada de ataque con " + name + "? Di sí para tirar o no para cancelar."],
    [/^Please confirm: cast (.+?)\?(.*) Say yes to cast or no to cancel\.$/, (name, detail) => "Confirma: ¿lanzamos " + name + "?" + detail + " Di sí para lanzarlo o no para cancelar."],
    [/^Please confirm: apply (\d+) damage to your character\? Say yes to confirm or no to cancel\.$/, (amount) => "Confirma: ¿aplico " + amount + " puntos de daño a tu personaje? Di sí para confirmar o no para cancelar."],
    [/^Please confirm: restore (\d+) hit points\? Say yes to confirm or no to cancel\.$/, (amount) => "Confirma: ¿recuperas " + amount + " puntos de golpe? Di sí para confirmar o no para cancelar."],
    [/^Please confirm: (add|remove) (\d+) (.+?) (to|from) your backpack\. Say yes to confirm or no to cancel\.$/, (op, amount, item) => "Confirma: ¿" + (op === "add" ? "añado " : "quito ") + amount + " " + item + (op === "add" ? " a" : " de") + " tu mochila? Di sí para confirmar o no para cancelar."],
    [/^You have (.+?) of (.+?) level (\d+) spell slots remaining\.$/, (current, max, level) => "Te quedan " + current + " de " + max + " espacios de conjuro de nivel " + level + "."],
    [/^Your spell slots are: (.+)\.$/, (slots) => "Tus espacios de conjuro son: " + slots.replace(/level /g, "nivel ").replace(/ of /g, " de ") + "."],
    [/^You have no spell slots recorded\.$/, () => "No tienes espacios de conjuro registrados."],
    [/^You have (.+?) (.+?) in your backpack\.$/, (quantity, item) => "Tienes " + quantity + " " + item + " en tu mochila."],
    [/^(.+?) has (.+?) hit points out of (.+?)(, plus (.+?) temporary hit points)?\.$/, (name, current, maximum, _extra, temporary) => name + " tiene " + current + " puntos de golpe de un máximo de " + maximum + (temporary ? ", además de " + temporary + " puntos de golpe temporales" : "") + "."],
    [/^(.+?)'s armor class is (.+?)\.$/, (name, ac) => "La clase de armadura de " + name + " es " + ac + "."],
    [/^(.+?) is level (.+?) overall(?:, (.+))?\.$/, (name, level, classes) => name + " tiene nivel total " + level + (classes ? ", " + classes : "") + "."],
    [/^(.+?)'s proficiency bonus is (.+?)\.$/, (name, bonus) => "El bonificador de competencia de " + name + " es " + bonus + "."],
    [/^(.+?)'s passive perception is (.+?)\.$/, (name, value) => "La Percepción pasiva de " + name + " es " + value + "."],
    [/^(.+?) check: (.+?)\.$/, (skill, total) => "Prueba de " + skill + ": " + total + "."],
    [/^Damage roll with (.+?): (.+?)\.$/, (action, total) => "Tirada de daño de " + action + ": " + total + "."],
    [/^Attack roll with (.+?): (.+?)\.(.*)$/, (action, total, extra) => "Tirada de ataque con " + action + ": " + total + "." + extra.replace(" If you hit, say Roll for damage.", " Si impactas, di «tirar daño».")],
    [/^Added (\d+) (.+?)\. Your new quantity is (.+?)\.$/, (amount, item, quantity) => "Añadí " + amount + " " + item + ". Ahora tienes " + quantity + "."],
    [/^Removed (\d+) (.+?)\. Your new quantity is (.+?)\.$/, (amount, item, quantity) => "Quité " + amount + " " + item + ". Ahora tienes " + quantity + "."],
    [/^Applied (\d+) damage\. You now have (\d+) hit points and (\d+) temporary hit points\.$/, (damage, hp, temp) => "Apliqué " + damage + " puntos de daño. Ahora tienes " + hp + " puntos de golpe y " + temp + " puntos temporales."],
    [/^Restored (\d+) hit points\. You now have (\d+) of (\d+) hit points\.$/, (healed, hp, max) => "Recuperaste " + healed + " puntos de golpe. Ahora tienes " + hp + " de " + max + "."],
    [/^You have no attacks recorded in your combat list yet\.$/, () => "Todavía no tienes ataques registrados en tu lista de combate."],
    [/^Your recorded attacks are: (.+)\.$/, (attacks) => "Tus ataques registrados son: " + attacks.replace(/bonus /g, "bonificador ").replace(/damage /g, "daño ") + "."],
    [/^Opening all sections\.$/, () => "Abriendo todas las secciones."],
    [/^Closing all sections\.$/, () => "Cerrando todas las secciones."],
    [/^Opening (.+?)\.$/, (section) => "Abriendo " + section + "."],
    [/^Closing (.+?)\.$/, (section) => "Cerrando " + section + "."],
    [/^(.+?) equipped\. It is now available in combat\.$/, (item) => item + " equipado. Ya está disponible en combate."],
    [/^(.+?) equipped\.$/, (item) => item + " equipado."],
    [/^(.+?) unequipped\. It remains in your backpack\.$/, (item) => item + " desequipado. Sigue en tu mochila."],
    [/^Spell attack with (.+?): (.+?)\.(.*)$/, (spell, total, rest) => "Ataque de conjuro con " + spell + ": " + total + "." + rest.replace(" If you hit, say Roll for damage.", " Si impactas, di «tirar daño».")],
    [/^Casting (.+?)\.(.*)$/, (spell, rest) => "Lanzando " + spell + "." + rest.replace(" If you want to roll its damage, say Roll for damage.", " Si quieres tirar su daño, di «tirar daño».")],
    [/^You have (\d+) (.+?) available\.$/, (count, resource) => `Tienes ${count} ${resource} disponibles.`],
    [/^(.+?) uses? (.+?)\.$/, (name, resource) => `${name} usa ${resource}.`],
    [/^(.+?) gains? (.+?)\.$/, (name, effect) => `${name} obtiene ${effect}.`],
    [/^(.+?) loses? (.+?)\.$/, (name, effect) => `${name} pierde ${effect}.`],
    [/^You can use (.+?) (\d+) times? per (short|long) rest\.$/, (resource, count, rest) => `Puedes usar ${resource} ${count} veces por descanso ${rest === "short" ? "corto" : "largo"}.`],
    [/^(.+?) restored\.$/, (resource) => `${resource} recuperado.`],
    [/^(.+?) is not available yet\.$/, (option) => `${option} todavía no está disponible.`],
    [/^Requires (.+?) level (\d+)\.$/, (cls, level) => `Requiere nivel ${level} de ${cls}.`],
    [/^You have already recorded (.+?)\.$/, (choice) => `Ya registraste ${choice}.`],
    [/^Choose (\d+): (.+?)\.$/, (count, options) => `Elige ${count}: ${options}.`],
  ];

  const newPatterns: Array<[RegExp, (...groups: string[]) => string]> = [
    [/^Initiative roll: (\d+) plus (.+?) = (\d+)\.$/, (natural, modifier, total) => "Tirada de iniciativa: " + natural + " más " + modifier + " = " + total + "."],
    [/^Death saving throw (successes|failures): (\d+) of 3\.$/, (kind, count) => "Salvaciones contra muerte: " + count + " de 3 " + (kind === "successes" ? "éxitos" : "fallos") + "."],
    [/^Death saving throw counters reset\.$/, () => "Se reiniciaron los contadores de salvaciones contra muerte."],
    [/^You have Inspiration available\.$/, () => "Tienes Inspiración disponible."],
    [/^You do not have Inspiration available\.$/, () => "No tienes Inspiración disponible."],
    [/^You do not have Inspiration to spend\.$/, () => "No tienes Inspiración para gastar."],
    [/^Inspiration (restored|spent)\.$/, (action) => action === "restored" ? "Inspiración recuperada." : "Inspiración gastada."],
    [/^Temporary hit points set to (\d+)\. Temporary hit points do not stack; the higher value is kept\.$/, (amount) => "Tus puntos de golpe temporales ahora son " + amount + ". No se acumulan; se conserva el valor más alto."],
    [/^Please confirm: set temporary hit points to at least (\d+)\? Say yes to confirm or no to cancel\.$/, (amount) => "Confirma: ¿establezco tus puntos de golpe temporales en al menos " + amount + "? Di sí para confirmar o no para cancelar."],
    [/^Short rest complete\. You recovered (\d+) hit points\. You have (\d+) (.+?) Hit Dice remaining\. Short-rest class resources and Warlock Pact Magic slots have been restored when applicable\.$/, (healing, remaining, cls) => "Descanso corto completado. Recuperaste " + healing + " puntos de golpe. Te quedan " + remaining + " Dados de Golpe de " + cls + ". Se recuperaron los recursos de clase y espacios de magia de pacto que correspondan."],
    [/^Long rest complete\. Your hit points, spell slots, Pact Magic slots, all Hit Dice, and long-rest class resources have been restored\.$/, () => "Descanso largo completado. Recuperaste tus puntos de golpe, espacios de conjuro, espacios de magia de pacto, todos tus Dados de Golpe y los recursos de clase de descanso largo."],
    [/^Death saving throws can only be rolled while you have 0 hit points\.$/, () => "Solo puedes tirar salvaciones contra muerte cuando tienes 0 puntos de golpe."],
    [/^You already have three death-save successes and are stable\.$/, () => "Ya tienes tres éxitos en salvaciones contra muerte y estás estable."],
    [/^You already have three death-save failures\. Your character has died under the standard 5e rules\.$/, () => "Ya tienes tres fallos en salvaciones contra muerte. Tu personaje ha muerto según las reglas estándar de 5e."],
    [/^Natural 20 on a death save\. You regain 1 hit point and are conscious\.$/, () => "Sacaste 20 natural en la salvación contra muerte. Recuperas 1 punto de golpe y vuelves a estar consciente."],
    [/^I couldn't roll your death saving throw\. Nothing was changed\.$/, () => "No pude tirar tu salvación contra muerte. No se cambió nada."],
    [/^Death saving throw: (\d+)\.(.*) Current total: (\d+) successes and (\d+) failures\.$/, (roll, outcome, successes, failures) => "Salvación contra muerte: " + roll + "." + (outcome.includes("stable") ? " Ya estás estable." : outcome.includes("three failures") ? " Acumulaste tres fallos; tu personaje muere según las reglas estándar de 5e." : outcome.includes("Two failures") ? " Se registraron dos fallos." : outcome.includes("One failure") ? " Se registró un fallo." : " Se registró un éxito.") + " Total actual: " + successes + " éxitos y " + failures + " fallos."],
  ];
  for (const [pattern, replace] of newPatterns) {
    const match = message.match(pattern);
    if (match) return replace(...match.slice(1));
  }

  for (const [pattern, replace] of patterns) {
    const match = message.match(pattern);
    if (match) return replace(...match.slice(1));
  }
  return translateAppText(message, language);
}
