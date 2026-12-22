// Official content from the D&D System Reference Document 5.1 (SRD 5.1), © Wizards of the Coast LLC,
// licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Summaries are condensed.
import { ABILITIES, SKILLS, type AbilityKey } from "./character";
import type { CatalogEntry, CategoryId } from "./catalog";
import { SPELLS as SRD_SPELLS } from "./srd-spells";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const e = (category: CategoryId, name: string, rest: Partial<CatalogEntry> = {}): CatalogEntry => ({ id: `srd:${category}:${slug(name)}`, source: "official", category, name, ...rest });
const t = (name: string, description: string, level?: number) => ({ name, description, ...(level ? { level: String(level) } : {}) });
const sk = (...labels: string[]) => labels.map((l) => SKILLS.find((s) => s.label === l)!.key);

const RACES: CatalogEntry[] = [
  e("race", "Dwarf", { size: "Medium", speed: "25 ft.", languages: "Common, Dwarvish", abilityBonuses: { con: 2 }, tools: "Choose one: smith's tools, brewer's supplies or mason's tools", armorWeapons: "Battleaxe, handaxe, light hammer, warhammer",
    traits: [t("Darkvision", "See in dim light within 60 feet as if bright light, and in darkness as dim light."), t("Dwarven Resilience", "Advantage on saving throws against poison and resistance to poison damage."), t("Stonecunning", "Double proficiency bonus on History checks about the origin of stonework.")] }),
  e("race", "Elf", { size: "Medium", speed: "30 ft.", languages: "Common, Elvish", abilityBonuses: { dex: 2 }, skills: sk("Perception"),
    traits: [t("Darkvision", "See in dim light within 60 feet as if bright light, and in darkness as dim light."), t("Keen Senses", "Proficiency in the Perception skill."), t("Fey Ancestry", "Advantage on saves against being charmed; magic can't put you to sleep."), t("Trance", "Meditate deeply for 4 hours instead of sleeping 8.")] }),
  e("race", "Halfling", { size: "Small", speed: "25 ft.", languages: "Common, Halfling", abilityBonuses: { dex: 2 },
    traits: [t("Lucky", "When you roll a 1 on an attack roll, ability check or saving throw, you can reroll and must use the new roll."), t("Brave", "Advantage on saving throws against being frightened."), t("Halfling Nimbleness", "Move through the space of any creature larger than you.")] }),
  e("race", "Human", { size: "Medium", speed: "30 ft.", languages: "Common and one extra language of your choice", abilityBonuses: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 } }),
  e("race", "Dragonborn", { size: "Medium", speed: "30 ft.", languages: "Common, Draconic", abilityBonuses: { str: 2, cha: 1 },
    traits: [t("Draconic Ancestry", "Choose a dragon type; it sets your breath weapon and damage resistance."), t("Breath Weapon", "Exhale destructive energy (2d6 damage, scaling with level). DC = 8 + Con modifier + proficiency bonus. Once per short or long rest."), t("Damage Resistance", "Resistance to the damage type of your draconic ancestry.")] }),
  e("race", "Gnome", { size: "Small", speed: "25 ft.", languages: "Common, Gnomish", abilityBonuses: { int: 2 },
    traits: [t("Darkvision", "See in dim light within 60 feet as if bright light, and in darkness as dim light."), t("Gnome Cunning", "Advantage on Intelligence, Wisdom and Charisma saving throws against magic.")] }),
  e("race", "Half-Elf", { size: "Medium", speed: "30 ft.", languages: "Common, Elvish and one extra language", abilityBonuses: { cha: 2 }, abilityBonusChoices: { count: 2, amount: 1, exclude: ["cha"] },
    traits: [t("Ability Score Increase (choice)", "Two other ability scores of your choice increase by 1."), t("Darkvision", "See in dim light within 60 feet as if bright light, and in darkness as dim light."), t("Fey Ancestry", "Advantage on saves against being charmed; magic can't put you to sleep."), t("Skill Versatility", "Proficiency in two skills of your choice.")] }),
  e("race", "Half-Orc", { size: "Medium", speed: "30 ft.", languages: "Common, Orc", abilityBonuses: { str: 2, con: 1 }, skills: sk("Intimidation"),
    traits: [t("Darkvision", "See in dim light within 60 feet as if bright light, and in darkness as dim light."), t("Menacing", "Proficiency in the Intimidation skill."), t("Relentless Endurance", "When reduced to 0 hit points but not killed, drop to 1 instead. Once per long rest."), t("Savage Attacks", "On a melee weapon critical hit, roll one weapon damage die one extra time.")] }),
  e("race", "Tiefling", { size: "Medium", speed: "30 ft.", languages: "Common, Infernal", abilityBonuses: { int: 1, cha: 2 },
    traits: [t("Darkvision", "See in dim light within 60 feet as if bright light, and in darkness as dim light."), t("Hellish Resistance", "Resistance to fire damage."), t("Infernal Legacy", "You know thaumaturgy; later you can cast hellish rebuke and darkness once per long rest (Charisma).")] }),
];
const SUBRACES: CatalogEntry[] = [
  e("subrace", "Hill Dwarf", { parent: "Dwarf", abilityBonuses: { wis: 1 }, traits: [t("Dwarven Toughness", "Hit point maximum increases by 1, and by 1 every time you gain a level.")] }),
  e("subrace", "High Elf", { parent: "Elf", abilityBonuses: { int: 1 }, armorWeapons: "Longsword, shortsword, shortbow, longbow", languages: "One extra language of your choice", traits: [t("Cantrip", "You know one wizard cantrip of your choice (Intelligence).")] }),
  e("subrace", "Lightfoot Halfling", { parent: "Halfling", abilityBonuses: { cha: 1 }, traits: [t("Naturally Stealthy", "You can try to hide when obscured only by a creature at least one size larger than you.")] }),
  e("subrace", "Rock Gnome", { parent: "Gnome", abilityBonuses: { con: 1 }, tools: "Tinker's tools", traits: [t("Artificer's Lore", "Double proficiency bonus on History checks about magic items, alchemical objects or technology."), t("Tinker", "Build tiny clockwork devices with tinker's tools.")] }),
];

type C = [string, string, AbilityKey[], string, string, string, string, [string, string][], AbilityKey | "", number, string, [string, string]];
const CLASS_DATA: C[] = [
  ["Barbarian", "d12", ["str", "con"], "Light armor, medium armor, shields; simple and martial weapons", "", "Choose 2: Animal Handling, Athletics, Intimidation, Nature, Perception, Survival", "Greataxe or martial melee weapon; two handaxes or simple weapon; explorer's pack and four javelins", [["Rage", "Bonus action: advantage on Strength checks and saves, bonus melee damage, resistance to bludgeoning, piercing and slashing damage."], ["Unarmored Defense", "Without armor, AC = 10 + Dex modifier + Con modifier."]], "", 3, "Path of the Berserker", ["Frenzy", "While raging, you can make one melee weapon attack as a bonus action each turn; exhaustion afterward."]],
  ["Bard", "d8", ["dex", "cha"], "Light armor; simple weapons, hand crossbows, longswords, rapiers, shortswords", "Three musical instruments of your choice", "Choose any 3 skills", "Rapier, longsword or simple weapon; diplomat's or entertainer's pack; lute or other instrument; leather armor and dagger", [["Spellcasting", "Cast bard spells using Charisma."], ["Bardic Inspiration", "Bonus action: give a creature a d6 to add to one roll. Uses = Charisma modifier per long rest."]], "cha", 3, "College of Lore", ["Cutting Words", "Use Bardic Inspiration to reduce a creature's attack roll, ability check or damage roll."]],
  ["Cleric", "d8", ["wis", "cha"], "Light armor, medium armor, shields; simple weapons", "", "Choose 2: History, Insight, Medicine, Persuasion, Religion", "Mace; scale mail or leather armor; light crossbow and bolts or simple weapon; priest's or explorer's pack; shield; holy symbol", [["Spellcasting", "Cast cleric spells using Wisdom."], ["Divine Domain", "Choose a domain that grants features and domain spells."]], "wis", 1, "Life Domain", ["Disciple of Life", "Healing spells of 1st level or higher restore extra hit points equal to 2 + the spell's level."]],
  ["Druid", "d8", ["int", "wis"], "Light armor, medium armor, shields (nonmetal); clubs, daggers, darts, javelins, maces, quarterstaffs, scimitars, sickles, slings, spears", "Herbalism kit", "Choose 2: Arcana, Animal Handling, Insight, Medicine, Nature, Perception, Religion, Survival", "Wooden shield or simple weapon; scimitar or simple melee weapon; leather armor, explorer's pack and druidic focus", [["Druidic", "You know the secret language of druids."], ["Spellcasting", "Cast druid spells using Wisdom."]], "wis", 2, "Circle of the Land", ["Natural Recovery", "During a short rest, recover expended spell slots once per long rest."]],
  ["Fighter", "d10", ["str", "con"], "All armor, shields; simple and martial weapons", "", "Choose 2: Acrobatics, Animal Handling, Athletics, History, Insight, Intimidation, Perception, Survival", "Chain mail or leather armor with longbow; martial weapon and shield or two martial weapons; light crossbow or two handaxes; dungeoneer's or explorer's pack", [["Fighting Style", "Adopt a style such as Archery, Defense, Dueling or Great Weapon Fighting."], ["Second Wind", "Bonus action: regain 1d10 + fighter level hit points. Once per short or long rest."]], "", 3, "Champion", ["Improved Critical", "Your weapon attacks score a critical hit on a roll of 19 or 20."]],
  ["Monk", "d8", ["str", "dex"], "Simple weapons, shortswords", "One type of artisan's tools or one musical instrument", "Choose 2: Acrobatics, Athletics, History, Insight, Religion, Stealth", "Shortsword or simple weapon; dungeoneer's or explorer's pack; 10 darts", [["Unarmored Defense", "Without armor or shield, AC = 10 + Dex modifier + Wis modifier."], ["Martial Arts", "Use Dexterity for unarmed strikes and monk weapons; unarmed strike as a bonus action."]], "", 3, "Way of the Open Hand", ["Open Hand Technique", "Flurry of Blows hits can knock prone, push or deny reactions."]],
  ["Paladin", "d10", ["wis", "cha"], "All armor, shields; simple and martial weapons", "", "Choose 2: Athletics, Insight, Intimidation, Medicine, Persuasion, Religion", "Martial weapon and shield or two martial weapons; five javelins or simple melee weapon; priest's or explorer's pack; chain mail and holy symbol", [["Divine Sense", "Detect celestials, fiends and undead within 60 feet."], ["Lay on Hands", "A pool of healing equal to paladin level × 5 per long rest."]], "cha", 3, "Oath of Devotion", ["Sacred Weapon", "Channel Divinity: add Charisma modifier to attack rolls with a weapon for 1 minute."]],
  ["Ranger", "d10", ["str", "dex"], "Light armor, medium armor, shields; simple and martial weapons", "", "Choose 3: Animal Handling, Athletics, Insight, Investigation, Nature, Perception, Stealth, Survival", "Scale mail or leather armor; two shortswords or two simple melee weapons; dungeoneer's or explorer's pack; longbow and quiver of 20 arrows", [["Favored Enemy", "Advantage on tracking and recalling information about a chosen type of enemy."], ["Natural Explorer", "You are particularly familiar with one type of terrain."]], "wis", 3, "Hunter", ["Hunter's Prey", "Choose Colossus Slayer, Giant Killer or Horde Breaker."]],
  ["Rogue", "d8", ["dex", "int"], "Light armor; simple weapons, hand crossbows, longswords, rapiers, shortswords", "Thieves' tools", "Choose 4: Acrobatics, Athletics, Deception, Insight, Intimidation, Investigation, Perception, Performance, Persuasion, Sleight of Hand, Stealth", "Rapier or shortsword; shortbow and quiver or shortsword; burglar's, dungeoneer's or explorer's pack; leather armor, two daggers and thieves' tools", [["Expertise", "Double proficiency bonus for two chosen skill or thieves' tools proficiencies."], ["Sneak Attack", "Once per turn, deal an extra 1d6 damage with advantage or an adjacent ally (scales with level)."], ["Thieves' Cant", "A secret mix of dialect, jargon and code."]], "", 3, "Thief", ["Fast Hands", "Use Cunning Action to make Sleight of Hand checks, use thieves' tools or the Use an Object action."]],
  ["Sorcerer", "d6", ["con", "cha"], "Daggers, darts, slings, quarterstaffs, light crossbows", "", "Choose 2: Arcana, Deception, Insight, Intimidation, Persuasion, Religion", "Light crossbow and bolts or simple weapon; component pouch or arcane focus; dungeoneer's or explorer's pack; two daggers", [["Spellcasting", "Cast sorcerer spells using Charisma."], ["Sorcerous Origin", "Choose the source of your innate magic."]], "cha", 1, "Draconic Bloodline", ["Draconic Resilience", "Hit point maximum +1 per sorcerer level; unarmored AC = 13 + Dex modifier."]],
  ["Warlock", "d8", ["wis", "cha"], "Light armor; simple weapons", "", "Choose 2: Arcana, Deception, History, Intimidation, Investigation, Nature, Religion", "Light crossbow and bolts or simple weapon; component pouch or arcane focus; scholar's or dungeoneer's pack; leather armor, simple weapon and two daggers", [["Otherworldly Patron", "Strike a bargain with a being of otherworldly power."], ["Pact Magic", "Cast warlock spells using Charisma; slots recover on a short rest."]], "cha", 1, "The Fiend", ["Dark One's Blessing", "When you reduce a hostile creature to 0 hit points, gain temporary hit points."]],
  ["Wizard", "d6", ["int", "wis"], "Daggers, darts, slings, quarterstaffs, light crossbows", "", "Choose 2: Arcana, History, Insight, Investigation, Medicine, Religion", "Quarterstaff or dagger; component pouch or arcane focus; scholar's or explorer's pack; spellbook", [["Spellcasting", "Cast wizard spells from your spellbook using Intelligence."], ["Arcane Recovery", "Once per day during a short rest, recover some expended spell slots."]], "int", 2, "School of Evocation", ["Sculpt Spells", "Protect chosen creatures from your evocation spells' full effect."]],
];

// Level-gated SRD 5.1 (2014) class features. Summaries are granted by Level Up.
const CLASS_LEVEL_FEATURES: Record<string, [string, string, number][]> = {
Barbarian: [["Reckless Attack","At 2nd level, gain advantage on Strength-based melee attacks during your turn; attacks against you have advantage until your next turn.",2],["Danger Sense","At 2nd level, gain advantage on Dexterity saves against effects you can see, if not blinded, deafened or incapacitated.",2],["Extra Attack","At 5th level, attack twice with the Attack action.",5],["Fast Movement","At 5th level, speed increases by 10 feet while not wearing heavy armor.",5],["Feral Instinct","At 7th level, gain advantage on initiative and can act normally while surprised if you rage first.",7],["Brutal Critical","At 9th level, add one weapon damage die on a melee critical hit; extra dice increase at levels 13 and 17.",9],["Relentless Rage","At 11th level, a successful Constitution save can leave you at 1 HP instead of 0 while raging.",11],["Persistent Rage","At 15th level, rage ends early only if you fall unconscious or choose to end it.",15],["Indomitable Might","At 18th level, use your Strength score if a Strength check total is lower.",18],["Primal Champion","At 20th level, Strength and Constitution each increase by 4, maximum 24.",20]],
Bard: [["Jack of All Trades","At 2nd level, add half proficiency bonus to ability checks that do not already include it.",2],["Song of Rest","At 2nd level, allies regain an extra 1d6 HP when spending Hit Dice during a short rest.",2],["Expertise","At 3rd level, double proficiency bonus for two proficient skills.",3],["Font of Inspiration","At 5th level, Bardic Inspiration recharges on a short or long rest.",5],["Countercharm","At 6th level, use an action to grant nearby allies advantage against frightened or charmed effects.",6],["Magical Secrets","At 10th level, learn two spells from any class; gain more at bard levels 14 and 18.",10]],
Cleric: [["Channel Divinity","At 2nd level, gain Channel Divinity and Turn Undead; uses increase at levels 6 and 18.",2],["Destroy Undead","At 5th level, Turn Undead destroys qualifying undead; its CR threshold increases at levels 8, 11, 14 and 17.",5],["Divine Intervention","At 10th level, call on your deity for aid; recharges after a long rest on success.",10]],
Druid: [["Wild Shape","At 2nd level, transform into eligible beasts twice per short or long rest; limits improve with druid level.",2],["Timeless Body","At 18th level, age more slowly and cannot be magically aged.",18],["Beast Spells","At 18th level, cast many druid spells while using Wild Shape.",18],["Archdruid","At 20th level, use Wild Shape without limit and cast many spells in beast form.",20]],
Fighter: [["Action Surge","At 2nd level, take one additional action on your turn once per short or long rest; gain a second use at level 17.",2],["Martial Archetype","At 3rd level, gain your chosen fighter archetype features.",3],["Extra Attack","At 5th level, attack twice with the Attack action; attacks increase at levels 11 and 20.",5],["Indomitable","At 9th level, reroll a failed saving throw once per long rest; gain more uses at levels 13 and 17.",9]],
Monk: [["Ki","At 2nd level, gain ki points equal to monk level; regain them after a short or long rest.",2],["Unarmored Movement","At 2nd level, speed increases while unarmored and not using a shield.",2],["Deflect Missiles","At 3rd level, use your reaction to reduce ranged weapon damage and spend ki to throw a caught missile.",3],["Slow Fall","At 4th level, use your reaction to reduce falling damage by five times monk level.",4],["Extra Attack","At 5th level, attack twice with the Attack action.",5],["Stunning Strike","At 5th level, spend 1 ki on a melee weapon hit to attempt to stun the target.",5],["Evasion","At 7th level, take no damage on a successful Dexterity save for half damage, and half on failure.",7],["Purity of Body","At 10th level, gain immunity to disease and poison.",10],["Diamond Soul","At 14th level, gain proficiency in all saving throws and spend ki to reroll a failed save.",14],["Empty Body","At 18th level, spend ki to become invisible and resistant to damage.",18]],
Paladin: [["Divine Health","At 3rd level, become immune to disease.",3],["Extra Attack","At 5th level, attack twice with the Attack action.",5],["Aura of Protection","At 6th level, you and nearby allies add your Charisma modifier to saving throws while you are conscious.",6],["Aura of Courage","At 10th level, you and nearby allies cannot be frightened while you are conscious.",10],["Improved Divine Smite","At 11th level, melee weapon hits deal an extra 1d8 radiant damage.",11],["Cleansing Touch","At 14th level, end one spell on yourself or a willing creature by touch a number of times equal to Charisma modifier per long rest.",14]],
Ranger: [["Primeval Awareness","At 3rd level, expend a spell slot to sense certain creature types nearby.",3],["Extra Attack","At 5th level, attack twice with the Attack action.",5],["Land’s Stride","At 8th level, move through nonmagical difficult terrain and plants without extra movement.",8],["Hide in Plain Sight","At 10th level, prepare camouflage to gain a bonus to Stealth while motionless.",10],["Vanish","At 14th level, hide as a bonus action and cannot be tracked by nonmagical means unless you leave a trail.",14],["Feral Senses","At 18th level, fight unseen creatures without disadvantage when you can detect them.",18],["Foe Slayer","At 20th level, add Wisdom modifier to one attack or damage roll against a favored enemy each turn.",20]],
Rogue: [["Cunning Action","At 2nd level, Dash, Disengage or Hide as a bonus action.",2],["Uncanny Dodge","At 5th level, use your reaction to halve damage from an attack you can see.",5],["Evasion","At 7th level, take no damage on a successful Dexterity save for half damage, and half on failure.",7],["Reliable Talent","At 11th level, treat a d20 roll of 9 or lower as 10 for proficient ability checks.",11],["Blindsense","At 14th level, detect hidden or invisible creatures within 10 feet if you can hear.",14],["Slippery Mind","At 15th level, gain proficiency in Wisdom saving throws.",15],["Elusive","At 18th level, attacks against you cannot gain advantage while you are not incapacitated.",18]],
Sorcerer: [["Font of Magic","At 2nd level, gain sorcery points equal to sorcerer level; regain them on a long rest.",2],["Metamagic","At 3rd level, choose two Metamagic options; learn more at levels 10 and 17.",3],["Sorcerous Restoration","At 20th level, regain 4 sorcery points on a short rest.",20]],
Warlock: [["Eldritch Invocations","At 2nd level, learn two eldritch invocations; learn more as you gain warlock levels.",2],["Pact Boon","At 3rd level, choose Pact of the Chain, Blade or Tome.",3],["Mystic Arcanum (6th)","At 11th level, cast one 6th-level warlock spell once per long rest without a slot.",11],["Mystic Arcanum (7th)","At 13th level, gain one 7th-level warlock spell usable once per long rest.",13],["Mystic Arcanum (8th)","At 15th level, gain one 8th-level warlock spell usable once per long rest.",15],["Mystic Arcanum (9th)","At 17th level, gain one 9th-level warlock spell usable once per long rest.",17],["Eldritch Master","At 20th level, regain all Pact Magic slots after one minute of entreating your patron.",20]],
Wizard: [["Arcane Tradition","At 2nd level, gain your chosen arcane tradition features.",2],["Arcane Tradition Feature","Gain another tradition feature at levels 6, 10 and 14.",6],["Spell Mastery","At 18th level, cast chosen 1st- and 2nd-level spellbook spells without expending slots.",18],["Signature Spells","At 20th level, cast two chosen 3rd-level spells once each without slots per short or long rest.",20]],
};
const SUBCLASS_LEVEL_FEATURES: Record<string, [string, string, number][]> = {
Barbarian: [["Mindless Rage","At 6th level, while raging you cannot be charmed or frightened.",6],["Intimidating Presence","At 10th level, frighten a creature with a Charisma-based action.",10],["Retaliation","At 14th level, make a melee attack as a reaction when a nearby creature damages you.",14]],
Bard: [["Additional Magical Secrets","At 6th level, learn two spells from any class.",6],["Peerless Skill","At 14th level, expend Bardic Inspiration to add it to an ability check.",14]],
Cleric: [["Blessed Healer","At 6th level, regain HP when you heal another creature with a spell.",6],["Divine Strike","At 8th level, once per turn add 1d8 weapon damage; 2d8 at level 14.",8],["Supreme Healing","At 17th level, maximize healing dice of your spells.",17]],
Druid: [["Land’s Stride","At 6th level, move through nonmagical difficult terrain and plants without extra movement.",6],["Nature’s Ward","At 10th level, gain protections against fey, elementals, poison and disease.",10],["Nature’s Sanctuary","At 14th level, beasts and plants must succeed on a Wisdom save to attack you.",14]],
Fighter: [["Remarkable Athlete","At 7th level, add half proficiency bonus to certain Strength, Dexterity and Constitution checks.",7],["Additional Fighting Style","At 10th level, choose a second Fighting Style.",10],["Superior Critical","At 15th level, weapon attacks score a critical hit on 18–20.",15],["Survivor","At 18th level, regain HP at the start of your turn when below half HP and not at 0.",18]],
Monk: [["Wholeness of Body","At 6th level, regain HP equal to three times monk level once per long rest.",6],["Tranquility","At 11th level, gain a Sanctuary-like protection after a long rest until you attack or rest again.",11],["Quivering Palm","At 17th level, set up lethal vibrations with an unarmed strike; resolve by spending 3 ki.",17]],
Paladin: [["Aura of Devotion","At 7th level, you and nearby allies cannot be charmed while you are conscious.",7],["Purity of Spirit","At 15th level, gain constant protection against certain creature types.",15],["Holy Nimbus","At 20th level, radiate sunlight and damage nearby enemies once per long rest.",20]],
Ranger: [["Defensive Tactics","At 7th level, choose one defensive hunter option.",7],["Multiattack","At 11th level, gain a specialized multiattack option.",11],["Superior Hunter’s Defense","At 15th level, choose one advanced defensive option.",15]],
Rogue: [["Second-Story Work","At 3rd level, climbing costs no extra movement and running jumps use Dexterity.",3],["Supreme Sneak","At 9th level, gain advantage on Stealth checks when moving no more than half speed.",9],["Use Magic Device","At 13th level, ignore class, race and level requirements for magic item use.",13],["Thief’s Reflexes","At 17th level, take two turns during the first round of combat.",17]],
Sorcerer: [["Elemental Affinity","At 6th level, add Charisma modifier to damage of matching spells and spend sorcery points for resistance.",6],["Dragon Wings","At 14th level, sprout dragon wings and gain flying speed.",14],["Draconic Presence","At 18th level, spend sorcery points to radiate awe or fear.",18]],
Warlock: [["Dark One’s Own Luck","At 6th level, add a d10 to an ability check or saving throw once per short or long rest.",6],["Fiendish Resilience","At 10th level, choose a damage resistance after a short or long rest.",10],["Hurl Through Hell","At 14th level, banish a creature you hit to a lower plane once per long rest.",14]],
Wizard: [["Potent Cantrip","At 6th level, damaging cantrips still affect a creature that succeeds on its saving throw.",6],["Empowered Evocation","At 10th level, add Intelligence modifier to one damage roll of an evocation spell.",10],["Overchannel","At 14th level, maximize damage of wizard spells of 1st–5th level, with repeated-use consequences.",14]],
};

const SIMPLE_MELEE = ["Club", "Dagger", "Greatclub", "Handaxe", "Javelin", "Light hammer", "Mace", "Quarterstaff", "Sickle", "Spear"];
const SIMPLE_WEAPONS = [...SIMPLE_MELEE, "Light crossbow", "Dart", "Shortbow", "Sling"];
const MARTIAL_MELEE = ["Battleaxe", "Flail", "Glaive", "Greataxe", "Greatsword", "Halberd", "Lance", "Longsword", "Maul", "Morningstar", "Pike", "Rapier", "Scimitar", "Shortsword", "Trident", "War pick", "Warhammer", "Whip"];
const MARTIAL_WEAPONS = [...MARTIAL_MELEE, "Blowgun", "Hand crossbow", "Heavy crossbow", "Longbow", "Net"];
const choices = (names: string[]) => names.map((name) => ({ label: name, items: [{ name }] }));
const packChoices = (names: string[]) => choices(names);
const STARTING_EQUIPMENT: Record<string, NonNullable<CatalogEntry["startingEquipment"]>> = {
  Barbarian: { fixed: [{ name: "Explorer's pack" }, { name: "Javelin", quantity: 4 }], choices: [
    { id: "barbarian-weapon-a", prompt: "Choose a greataxe or a martial melee weapon.", options: [{ label: "Greataxe", items: [{ name: "Greataxe" }] }, { label: "Any martial melee weapon", items: [], pickFrom: MARTIAL_MELEE, pickCount: 1 }] },
    { id: "barbarian-weapon-b", prompt: "Choose two handaxes or one simple weapon.", options: [{ label: "Two handaxes", items: [{ name: "Handaxe", quantity: 2 }] }, { label: "Any simple weapon", items: [], pickFrom: SIMPLE_WEAPONS, pickCount: 1 }] },
  ] },
  Bard: { fixed: [{ name: "Leather armor" }, { name: "Dagger" }], choices: [
    { id: "bard-weapon", prompt: "Choose a rapier, a longsword, or a simple weapon.", options: [{ label: "Rapier", items: [{ name: "Rapier" }] }, { label: "Longsword", items: [{ name: "Longsword" }] }, { label: "Any simple weapon", items: [], pickFrom: SIMPLE_WEAPONS, pickCount: 1 }] },
    { id: "bard-pack", prompt: "Choose a diplomat's pack or an entertainer's pack.", options: packChoices(["Diplomat's pack", "Entertainer's pack"]) },
    { id: "bard-instrument", prompt: "Choose a lute or another musical instrument.", options: choices(["Lute", "Bagpipes", "Drum", "Dulcimer", "Flute", "Lyre", "Horn", "Pan flute", "Shawm", "Viol"]) },
  ] },
  Cleric: { fixed: [{ name: "Shield" }, { name: "Holy symbol (amulet)" }], choices: [
    { id: "cleric-pack", prompt: "Choose a priest's pack or an explorer's pack.", options: packChoices(["Priest's pack", "Explorer's pack"]) },
    { id: "cleric-weapon-a", prompt: "Choose a mace or a warhammer (warhammer requires proficiency).", options: choices(["Mace", "Warhammer"]) },
    { id: "cleric-armor", prompt: "Choose scale mail, leather armor, or chain mail (chain mail requires proficiency).", options: choices(["Scale mail armor", "Leather armor", "Chain mail armor"]) },
    { id: "cleric-weapon-b", prompt: "Choose a light crossbow with 20 bolts or any simple weapon.", options: [{ label: "Light crossbow and 20 bolts", items: [{ name: "Light crossbow" }, { name: "Crossbow bolts", quantity: 20 }] }, ...choices(SIMPLE_WEAPONS)] },
  ] },
  Druid: { fixed: [{ name: "Leather armor" }, { name: "Explorer's pack" }, { name: "Druidic focus" }], choices: [
    { id: "druid-weapon-a", prompt: "Choose a wooden shield or any simple weapon.", options: [{ label: "Wooden shield", items: [{ name: "Shield" }] }, ...choices(SIMPLE_WEAPONS)] },
    { id: "druid-weapon-b", prompt: "Choose a scimitar or any simple melee weapon.", options: [{ label: "Scimitar", items: [{ name: "Scimitar" }] }, { label: "Any simple melee weapon", items: [], pickFrom: SIMPLE_MELEE, pickCount: 1 }] },
  ] },
  Fighter: { fixed: [], choices: [
    { id: "fighter-armor", prompt: "Choose chain mail, or leather armor with a longbow and 20 arrows.", options: [
      { label: "Chain mail", items: [{ name: "Chain mail armor" }] },
      { label: "Leather armor, longbow and 20 arrows", items: [{ name: "Leather armor" }, { name: "Longbow" }, { name: "Arrows", quantity: 20 }] },
    ] },
    { id: "fighter-weapon-a", prompt: "Choose one martial weapon and a shield, or two martial weapons.", options: [
      { label: "Martial weapon and shield", items: [{ name: "Shield" }], pickFrom: MARTIAL_WEAPONS, pickCount: 1 },
      { label: "Two martial weapons", items: [], pickFrom: MARTIAL_WEAPONS, pickCount: 2 },
    ] },
    { id: "fighter-weapon-b", prompt: "Choose a light crossbow with 20 bolts, or two handaxes.", options: [
      { label: "Light crossbow and 20 bolts", items: [{ name: "Light crossbow" }, { name: "Crossbow bolts", quantity: 20 }] },
      { label: "Two handaxes", items: [{ name: "Handaxe", quantity: 2 }] },
    ] },
    { id: "fighter-pack", prompt: "Choose a dungeoneer's pack or an explorer's pack.", options: packChoices(["Dungeoneer's pack", "Explorer's pack"]) },
  ] },
  Monk: { fixed: [{ name: "Dart", quantity: 10 }], choices: [
    { id: "monk-weapon", prompt: "Choose a shortsword or any simple weapon.", options: [{ label: "Shortsword", items: [{ name: "Shortsword" }] }, { label: "Any simple weapon", items: [], pickFrom: SIMPLE_WEAPONS, pickCount: 1 }] },
    { id: "monk-pack", prompt: "Choose a dungeoneer's pack or an explorer's pack.", options: packChoices(["Dungeoneer's pack", "Explorer's pack"]) },
  ] },
  Paladin: { fixed: [{ name: "Chain mail armor" }, { name: "Holy symbol (amulet)" }], choices: [
    { id: "paladin-weapon-a", prompt: "Choose one martial weapon and a shield, or two martial weapons.", options: [
      { label: "Martial weapon and shield", items: [{ name: "Shield" }], pickFrom: MARTIAL_WEAPONS, pickCount: 1 },
      { label: "Two martial weapons", items: [], pickFrom: MARTIAL_WEAPONS, pickCount: 2 },
    ] },
    { id: "paladin-weapon-b", prompt: "Choose five javelins or any simple melee weapon.", options: [{ label: "Five javelins", items: [{ name: "Javelin", quantity: 5 }] }, { label: "Any simple melee weapon", items: [], pickFrom: SIMPLE_MELEE, pickCount: 1 }] },
    { id: "paladin-pack", prompt: "Choose a priest's pack or an explorer's pack.", options: packChoices(["Priest's pack", "Explorer's pack"]) },
  ] },
  Ranger: { fixed: [{ name: "Longbow" }, { name: "Quiver" }, { name: "Arrows", quantity: 20 }], choices: [
    { id: "ranger-pack", prompt: "Choose a dungeoneer's pack or an explorer's pack.", options: packChoices(["Dungeoneer's pack", "Explorer's pack"]) },
    { id: "ranger-armor", prompt: "Choose scale mail or leather armor.", options: choices(["Scale mail armor", "Leather armor"]) },
    { id: "ranger-weapons", prompt: "Choose two shortswords or two simple melee weapons.", options: [
      { label: "Two shortswords", items: [{ name: "Shortsword", quantity: 2 }] },
      { label: "Two simple melee weapons", items: [], pickFrom: SIMPLE_MELEE, pickCount: 2 },
    ] },
  ] },
  Rogue: { fixed: [{ name: "Leather armor" }, { name: "Dagger", quantity: 2 }, { name: "Thieves' tools" }], choices: [
    { id: "rogue-weapon-a", prompt: "Choose a rapier or a shortsword.", options: choices(["Rapier", "Shortsword"]) },
    { id: "rogue-weapon-b", prompt: "Choose a shortbow with 20 arrows, or a shortsword.", options: [
      { label: "Shortbow, quiver and 20 arrows", items: [{ name: "Shortbow" }, { name: "Quiver" }, { name: "Arrows", quantity: 20 }] },
      { label: "Shortsword", items: [{ name: "Shortsword" }] },
    ] },
    { id: "rogue-pack", prompt: "Choose a burglar's pack, dungeoneer's pack, or explorer's pack.", options: packChoices(["Burglar's pack", "Dungeoneer's pack", "Explorer's pack"]) },
  ] },
  Sorcerer: { fixed: [{ name: "Dagger", quantity: 2 }], choices: [
    { id: "sorcerer-pack", prompt: "Choose a dungeoneer's pack or an explorer's pack.", options: packChoices(["Dungeoneer's pack", "Explorer's pack"]) },
    { id: "sorcerer-weapon", prompt: "Choose a light crossbow with 20 bolts or any simple weapon.", options: [{ label: "Light crossbow and 20 bolts", items: [{ name: "Light crossbow" }, { name: "Crossbow bolts", quantity: 20 }] }, ...choices(SIMPLE_WEAPONS)] },
    { id: "sorcerer-focus", prompt: "Choose a component pouch or an arcane focus.", options: [{ label: "Component pouch", items: [{ name: "Component pouch" }] }, { label: "Arcane focus", items: [{ name: "Arcane focus (crystal)" }] }] },
  ] },
  Warlock: { fixed: [{ name: "Leather armor" }, { name: "Dagger", quantity: 2 }], choices: [
    { id: "warlock-weapon", prompt: "Choose a light crossbow with 20 bolts or any simple weapon.", options: [{ label: "Light crossbow and 20 bolts", items: [{ name: "Light crossbow" }, { name: "Crossbow bolts", quantity: 20 }] }, ...choices(SIMPLE_WEAPONS)] },
    { id: "warlock-focus", prompt: "Choose a component pouch or an arcane focus.", options: [{ label: "Component pouch", items: [{ name: "Component pouch" }] }, { label: "Arcane focus", items: [{ name: "Arcane focus (crystal)" }] }] },
    { id: "warlock-simple-weapon", prompt: "Choose one simple weapon.", options: [{ label: "Any simple weapon", items: [], pickFrom: SIMPLE_WEAPONS, pickCount: 1 }] },
    { id: "warlock-pack", prompt: "Choose a scholar's pack or a dungeoneer's pack.", options: packChoices(["Scholar's pack", "Dungeoneer's pack"]) },
  ] },
  Wizard: { fixed: [{ name: "Spellbook" }], choices: [
    { id: "wizard-weapon", prompt: "Choose a quarterstaff or a dagger.", options: choices(["Quarterstaff", "Dagger"]) },
    { id: "wizard-focus", prompt: "Choose a component pouch or an arcane focus.", options: [{ label: "Component pouch", items: [{ name: "Component pouch" }] }, { label: "Arcane focus", items: [{ name: "Arcane focus (crystal)" }] }] },
    { id: "wizard-pack", prompt: "Choose a scholar's pack or an explorer's pack.", options: packChoices(["Scholar's pack", "Explorer's pack"]) },
  ] },
};

const CLASSES = CLASS_DATA.map(([name, hitDie, saves, armorWeapons, tools, skillChoices, equipment, features, spellcasting]) =>
  e("class", name, { hitDie, saves, armorWeapons, tools, skillChoices, details: [["Starting equipment", equipment]], startingEquipment: STARTING_EQUIPMENT[name], traits: [...features.map(([n, d]) => t(n, d, 1)), ...(CLASS_LEVEL_FEATURES[name] ?? []).map(([n, d, level]) => t(n, d, level))], spellcasting: spellcasting || undefined }));
const SUBCLASSES = CLASS_DATA.map(([cls, , , , , , , , , level, name, [fn, fd]]) => e("subclass", name, { parent: cls, traits: [t(fn, fd, level), ...(SUBCLASS_LEVEL_FEATURES[cls] ?? []).map(([n, d, featureLevel]) => t(n, d, featureLevel))] }));
/** Level at which each SRD class chooses its subclass (D&D 5e 2014). */
export const SUBCLASS_LEVELS: Record<string, number> = Object.fromEntries(CLASS_DATA.map(([name, , , , , , , , , level]) => [name, level]));

const BACKGROUNDS = [e("background", "Acolyte", { skills: sk("Insight", "Religion"), languages: "Two languages of your choice",
  items: ["Holy symbol", "Prayer book", "Incense (5 sticks)", "Vestments", "Common clothes", "Pouch with 15 gp"],
  traits: [t("Shelter of the Faithful", "You and companions can receive free healing and care at temples of your faith.")] })];

const ALIGNMENTS = ["Lawful Good", "Neutral Good", "Chaotic Good", "Lawful Neutral", "Neutral", "Chaotic Neutral", "Lawful Evil", "Neutral Evil", "Chaotic Evil", "Unaligned"].map((n) => e("alignment", n));
const SKILL_ENTRIES = SKILLS.map((s) => e("skill", s.label, { skills: [s.key], details: [["Ability", ABILITIES.find((a) => a.key === s.ability)!.label]] }));
const SAVE_ENTRIES = ABILITIES.map((a) => e("save", `${a.label} saving throw`, { saves: [a.key] }));
const ARMOR_PROFS = ["Light armor", "Medium armor", "Heavy armor", "Shields"].map((n) => e("armorProf", n, { armorWeapons: n }));
const WEAPON_PROFS = ["Simple weapons", "Martial weapons"].map((n) => e("weaponProf", n, { armorWeapons: n }));
const TOOL_NAMES = ["Alchemist's supplies", "Brewer's supplies", "Calligrapher's supplies", "Carpenter's tools", "Cartographer's tools", "Cobbler's tools", "Cook's utensils", "Glassblower's tools", "Jeweler's tools", "Leatherworker's tools", "Mason's tools", "Painter's supplies", "Potter's tools", "Smith's tools", "Tinker's tools", "Weaver's tools", "Woodcarver's tools", "Disguise kit", "Forgery kit", "Herbalism kit", "Navigator's tools", "Poisoner's kit", "Thieves' tools", "Dice set", "Playing card set", "Bagpipes", "Drum", "Dulcimer", "Flute", "Lute", "Lyre", "Horn", "Pan flute", "Shawm", "Viol", "Vehicles (land)", "Vehicles (water)"];
const TOOL_PROFS = TOOL_NAMES.map((n) => e("toolProf", n, { tools: n }));
const LANGUAGES = ["Common", "Dwarvish", "Elvish", "Giant", "Gnomish", "Goblin", "Halfling", "Orc", "Abyssal", "Celestial", "Draconic", "Deep Speech", "Infernal", "Primordial", "Sylvan", "Undercommon"].map((n) => e("language", n, { languages: n }));

// [name, category, cost, damage, type, weight, properties]
const W: string[][] = [
  ["Club", "Simple melee", "1 sp", "1d4", "bludgeoning", "2 lb.", "Light"], ["Dagger", "Simple melee", "2 gp", "1d4", "piercing", "1 lb.", "Finesse, light, thrown (20/60)"],
  ["Greatclub", "Simple melee", "2 sp", "1d8", "bludgeoning", "10 lb.", "Two-handed"], ["Handaxe", "Simple melee", "5 gp", "1d6", "slashing", "2 lb.", "Light, thrown (20/60)"],
  ["Javelin", "Simple melee", "5 sp", "1d6", "piercing", "2 lb.", "Thrown (30/120)"], ["Light hammer", "Simple melee", "2 gp", "1d4", "bludgeoning", "2 lb.", "Light, thrown (20/60)"],
  ["Mace", "Simple melee", "5 gp", "1d6", "bludgeoning", "4 lb.", ""], ["Quarterstaff", "Simple melee", "2 sp", "1d6", "bludgeoning", "4 lb.", "Versatile (1d8)"],
  ["Sickle", "Simple melee", "1 gp", "1d4", "slashing", "2 lb.", "Light"], ["Spear", "Simple melee", "1 gp", "1d6", "piercing", "3 lb.", "Thrown (20/60), versatile (1d8)"],
  ["Light crossbow", "Simple ranged", "25 gp", "1d8", "piercing", "5 lb.", "Ammunition (80/320), loading, two-handed"], ["Dart", "Simple ranged", "5 cp", "1d4", "piercing", "1/4 lb.", "Finesse, thrown (20/60)"],
  ["Shortbow", "Simple ranged", "25 gp", "1d6", "piercing", "2 lb.", "Ammunition (80/320), two-handed"], ["Sling", "Simple ranged", "1 sp", "1d4", "bludgeoning", "", "Ammunition (30/120)"],
  ["Battleaxe", "Martial melee", "10 gp", "1d8", "slashing", "4 lb.", "Versatile (1d10)"], ["Flail", "Martial melee", "10 gp", "1d8", "bludgeoning", "2 lb.", ""],
  ["Glaive", "Martial melee", "20 gp", "1d10", "slashing", "6 lb.", "Heavy, reach, two-handed"], ["Greataxe", "Martial melee", "30 gp", "1d12", "slashing", "7 lb.", "Heavy, two-handed"],
  ["Greatsword", "Martial melee", "50 gp", "2d6", "slashing", "6 lb.", "Heavy, two-handed"], ["Halberd", "Martial melee", "20 gp", "1d10", "slashing", "6 lb.", "Heavy, reach, two-handed"],
  ["Lance", "Martial melee", "10 gp", "1d12", "piercing", "6 lb.", "Reach, special"], ["Longsword", "Martial melee", "15 gp", "1d8", "slashing", "3 lb.", "Versatile (1d10)"],
  ["Maul", "Martial melee", "10 gp", "2d6", "bludgeoning", "10 lb.", "Heavy, two-handed"], ["Morningstar", "Martial melee", "15 gp", "1d8", "piercing", "4 lb.", ""],
  ["Pike", "Martial melee", "5 gp", "1d10", "piercing", "18 lb.", "Heavy, reach, two-handed"], ["Rapier", "Martial melee", "25 gp", "1d8", "piercing", "2 lb.", "Finesse"],
  ["Scimitar", "Martial melee", "25 gp", "1d6", "slashing", "3 lb.", "Finesse, light"], ["Shortsword", "Martial melee", "10 gp", "1d6", "piercing", "2 lb.", "Finesse, light"],
  ["Trident", "Martial melee", "5 gp", "1d6", "piercing", "4 lb.", "Thrown (20/60), versatile (1d8)"], ["War pick", "Martial melee", "5 gp", "1d8", "piercing", "2 lb.", ""],
  ["Warhammer", "Martial melee", "15 gp", "1d8", "bludgeoning", "2 lb.", "Versatile (1d10)"], ["Whip", "Martial melee", "2 gp", "1d4", "slashing", "3 lb.", "Finesse, reach"],
  ["Blowgun", "Martial ranged", "10 gp", "1", "piercing", "1 lb.", "Ammunition (25/100), loading"], ["Hand crossbow", "Martial ranged", "75 gp", "1d6", "piercing", "3 lb.", "Ammunition (30/120), light, loading"],
  ["Heavy crossbow", "Martial ranged", "50 gp", "1d10", "piercing", "18 lb.", "Ammunition (100/400), heavy, loading, two-handed"], ["Longbow", "Martial ranged", "50 gp", "1d8", "piercing", "2 lb.", "Ammunition (150/600), heavy, two-handed"],
];
const WEAPONS = W.map(([name, cat, cost, damage, damageType, weight, props]) => e("weapon", name!, { damage, damageType, details: [["Category", cat!], ["Cost", cost!], ["Weight", weight!], ["Properties", props!]] }));
// [name, type, cost, AC, strength, stealth, weight]
const A: string[][] = [
  ["Padded", "Light", "5 gp", "11 + Dex modifier", "", "Disadvantage", "8 lb."], ["Leather", "Light", "10 gp", "11 + Dex modifier", "", "", "10 lb."], ["Studded leather", "Light", "45 gp", "12 + Dex modifier", "", "", "13 lb."],
  ["Hide", "Medium", "10 gp", "12 + Dex modifier (max 2)", "", "", "12 lb."], ["Chain shirt", "Medium", "50 gp", "13 + Dex modifier (max 2)", "", "", "20 lb."], ["Scale mail", "Medium", "50 gp", "14 + Dex modifier (max 2)", "", "Disadvantage", "45 lb."],
  ["Breastplate", "Medium", "400 gp", "14 + Dex modifier (max 2)", "", "", "20 lb."], ["Half plate", "Medium", "750 gp", "15 + Dex modifier (max 2)", "", "Disadvantage", "40 lb."],
  ["Ring mail", "Heavy", "30 gp", "14", "", "Disadvantage", "40 lb."], ["Chain mail", "Heavy", "75 gp", "16", "Str 13", "Disadvantage", "55 lb."], ["Splint", "Heavy", "200 gp", "17", "Str 15", "Disadvantage", "60 lb."], ["Plate", "Heavy", "1,500 gp", "18", "Str 15", "Disadvantage", "65 lb."],
];
const ARMOR = A.map(([name, type, cost, ac, str, stealth, weight]) => e("armor", `${name} armor`, { details: [["Category", `${type} armor`], ["Armor class", ac!], ["Cost", cost!], ["Weight", weight!], ["Strength", str || "—"], ["Stealth", stealth || "—"]] }));
const SHIELDS = [e("shield", "Shield", { details: [["Armor class", "+2"], ["Cost", "10 gp"], ["Weight", "6 lb."]] })];
const GEAR = [["Backpack", "2 gp", "5 lb."], ["Bedroll", "1 gp", "7 lb."], ["Rope, hempen (50 feet)", "1 gp", "10 lb."], ["Torch", "1 cp", "1 lb."], ["Rations (1 day)", "5 sp", "2 lb."], ["Waterskin", "2 sp", "5 lb. (full)"], ["Tinderbox", "5 sp", "1 lb."], ["Crowbar", "2 gp", "5 lb."], ["Grappling hook", "2 gp", "4 lb."], ["Healer's kit", "5 gp", "3 lb."], ["Potion of healing", "50 gp", "1/2 lb."], ["Lantern, hooded", "5 gp", "2 lb."], ["Oil (flask)", "1 sp", "1 lb."], ["Holy symbol (amulet)", "5 gp", "1 lb."], ["Component pouch", "25 gp", "2 lb."], ["Arcane focus (crystal)", "10 gp", "1 lb."], ["Spellbook", "50 gp", "3 lb."], ["Quiver", "1 gp", "1 lb."], ["Arrows (20)", "1 gp", "1 lb."], ["Crossbow bolts (20)", "1 gp", "1 1/2 lb."], ["Mess kit", "2 sp", "1 lb."], ["Clothes, common", "5 sp", "3 lb."], ["Pouch", "5 sp", "1 lb."], ["Caltrops (bag of 20)", "1 gp", "2 lb."], ["Ball bearings (bag of 1,000)", "1 gp", "2 lb."]]
  .map(([name, cost, weight]) => e("gear", name!, { details: [["Cost", cost!], ["Weight", weight!]] }));
const TOOLS = TOOL_NAMES.filter((n) => !n.startsWith("Vehicles")).map((n) => e("tool", n));
const PACKS = ([["Burglar's pack", "16 gp", "Backpack, ball bearings, string, bell, 5 candles, crowbar, hammer, 10 pitons, hooded lantern, 2 flasks of oil, 5 days rations, tinderbox, waterskin, 50 ft. hempen rope"], ["Diplomat's pack", "39 gp", "Chest, 2 cases for maps and scrolls, fine clothes, ink, ink pen, lamp, 2 flasks of oil, 5 sheets of paper, perfume, sealing wax, soap"], ["Dungeoneer's pack", "12 gp", "Backpack, crowbar, hammer, 10 pitons, 10 torches, tinderbox, 10 days rations, waterskin, 50 ft. hempen rope"], ["Entertainer's pack", "40 gp", "Backpack, bedroll, 2 costumes, 5 candles, 5 days rations, waterskin, disguise kit"], ["Explorer's pack", "10 gp", "Backpack, bedroll, mess kit, tinderbox, 10 torches, 10 days rations, waterskin, 50 ft. hempen rope"], ["Priest's pack", "19 gp", "Backpack, blanket, 10 candles, tinderbox, alms box, 2 blocks of incense, censer, vestments, 2 days rations, waterskin"], ["Scholar's pack", "40 gp", "Backpack, book of lore, ink, ink pen, 10 sheets of parchment, little bag of sand, small knife"]] as const)
  .map(([name, cost, contents]) => e("pack", name, { description: contents, details: [["Cost", cost]] }));
const OTHER = [e("otherEquipment", "Riding horse", { details: [["Cost", "75 gp"], ["Speed", "60 ft."]] }), e("otherEquipment", "Mule", { details: [["Cost", "8 gp"], ["Speed", "40 ft."]] }), e("otherEquipment", "Rowboat", { details: [["Cost", "50 gp"]] })];

const FEATS = [e("feat", "Grappler", { description: "Prerequisite: Strength 13. You have advantage on attack rolls against a creature you are grappling. As an action, try to pin a creature grappled by you: make another grapple check. On success, you and the creature are both restrained until the grapple ends." })];
const fromTraits = (cat: CategoryId, list: CatalogEntry[]) => list.flatMap((src) => (src.traits ?? []).map((tr) => e(cat, tr.name, { id: `srd:${cat}:${slug(src.name)}-${slug(tr.name)}`, parent: src.name, description: tr.description })));

// Complete 319-spell SRD 5.1 catalog, with class lists and casting metadata.
const SPELLS = SRD_SPELLS;

export const SRD: CatalogEntry[] = [
  ...RACES, ...SUBRACES, ...CLASSES, ...SUBCLASSES, ...BACKGROUNDS, ...ALIGNMENTS,
  ...SKILL_ENTRIES, ...SAVE_ENTRIES, ...ARMOR_PROFS, ...WEAPON_PROFS, ...TOOL_PROFS, ...LANGUAGES,
  ...WEAPONS, ...ARMOR, ...SHIELDS, ...GEAR, ...TOOLS, ...PACKS, ...OTHER,
  ...fromTraits("classFeature", [...CLASSES, ...SUBCLASSES]), ...fromTraits("racialTrait", [...RACES, ...SUBRACES]), ...fromTraits("backgroundFeature", BACKGROUNDS), ...FEATS,
  ...SPELLS,
];
