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
};

export function localizeVoiceMessage(message: string, language: VoiceLanguage): string {
  if (language !== "es-MX") return message;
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
  ];

  for (const [pattern, replace] of patterns) {
    const match = message.match(pattern);
    if (match) return replace(...match.slice(1));
  }
  return message;
}
