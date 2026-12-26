import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ABILITIES, SKILLS, uid, type AbilityKey, type Character, type Dnd5eSheet, type SpellLevel, type SpellList } from "@/lib/character";
import { DerivedControls } from "./StatisticsContext";
import { ActionStatistics, StatisticsConfiguration, Choice, abilityOptions } from "./StatisticsConfiguration";
import { Section } from "./Section";
import { CheckField, EditableList, Grid, TextField } from "./fields";
import { ManagedActions } from "./ManagedActions";
import { CatalogBrowser } from "./CatalogBrowser";
import { fromAttack, fromSpell, saveSpell, toAttack, upsertAction, rollDice, healingConsumableFormula, type Action } from "@/lib/actions";
import { SRD } from "@/lib/srd";
import { homebrewStore } from "@/lib/catalog";
import type { CatalogEntry } from "@/lib/catalog";
import { calculateSpellSlots, synchronizeSpellSlots } from "@/lib/spell-slots";
import { getSpellcastingProgress } from "@/lib/spell-progression";
import { abilityModifier } from "@/lib/statistics";
import { LevelUpDialog } from "./LevelUpDialog";
import { useAccessibilityAnnouncer } from "./AccessibilityAnnouncer";
import { ammoError, consumeWeaponAmmo, equipmentCompatibilityError, synchronizeEquipmentArmor, synchronizeWeaponActions } from "@/lib/weapon-actions";
import { applyLongRest, applyShortRestHealing, applyShortRestResources, classHitDiceAvailable, hitDieSides, synchronizeClassResources, changeClassResource, spellRecoveryLimit, applySpellSlotRecovery } from "@/lib/rest-rules";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AdvancedCharacterTools, ConcentrationPanel, QuickRollButtons, RecentRollsPanel } from "./AdvancedCharacterTools";
import { ClassFeatures } from "./ClassFeatures";
import { getFightingStyleEffects } from "@/lib/class-choice-rules";

type Upd = (patch: Partial<Dnd5eSheet>) => void;

const XP_THRESHOLDS = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];

export function CharacterSheet({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const s = character.sheet;
  const [levelUpOpen, setLevelUpOpen] = useState(false);
  const [restDialog, setRestDialog] = useState<"short" | "long" | null>(null);
  const [restClassId, setRestClassId] = useState(character.classes[0]?.id ?? "");
  const [restHitDice, setRestHitDice] = useState("1");
  const [recoveryResourceId, setRecoveryResourceId] = useState<string | null>(null);
  const [recoveryChoices, setRecoveryChoices] = useState<Record<number, number>>({});
  const announce = useAccessibilityAnnouncer();
  const totalLevel = Math.max(1, Math.min(20, Number.parseInt(character.level, 10) || 1));
  const currentXP = Math.max(0, Number.parseInt(s.xp, 10) || 0);
  const nextLevelXP = totalLevel < 20 ? XP_THRESHOLDS[totalLevel] : null;
  const isEquipped = (item: (typeof s.items)[number]) => item.equipped === true;
  const equippedItems = s.items.filter(isEquipped);
  const equipmentCatalog = [...SRD, ...homebrewStore.list()];
  const getItemCatalogEntry = (item: (typeof s.items)[number]) => equipmentCatalog.find(entry => entry.id === item.origin?.entryId) ?? equipmentCatalog.find(entry => entry.name.toLowerCase().replace(/[^a-z0-9]/g, "") === item.name.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const getEquippedCatalogEntry = getItemCatalogEntry;
  const hasProtectionStyle = (s.classChoices ?? []).some((choice) => choice.category === "fighting-style" && choice.name.trim().toLowerCase() === "protection");
  const hasEquippedShield = equippedItems.some((item) => getItemCatalogEntry(item)?.category === "shield");
  const fightingStyleEffectsForAction = (action: Action) => {
    const weaponItem = s.items.find((item) => item.id === action.sourceItemId);
    const weaponEntry = weaponItem ? getItemCatalogEntry(weaponItem) : undefined;
    const category = weaponEntry?.details?.find(([label]) => label.toLowerCase() === "category")?.[1]?.toLowerCase() ?? "";
    const properties = weaponEntry?.details?.find(([label]) => label.toLowerCase() === "properties")?.[1]?.toLowerCase() ?? "";
    const otherEquippedWeapon = equippedItems.some((item) => {
      if (item.id === weaponItem?.id) return false;
      return getItemCatalogEntry(item)?.category === "weapon";
    });
    return getFightingStyleEffects(character, {
      rangedWeaponAttack: category.includes("ranged"),
      meleeWeaponAttack: category.includes("melee"),
      oneHandedMeleeWeapon: category.includes("melee") && !properties.includes("two-handed") && !(properties.includes("versatile") && weaponItem?.wieldedTwoHanded === true),
      wieldingOtherWeapon: otherEquippedWeapon,
      wearingArmor: equippedItems.some((item) => getItemCatalogEntry(item)?.category === "armor"),
      offhandAttack: action.offhandAttack === true || /off[ -]?hand/i.test(action.name),
      wieldingWithTwoHands: properties.includes("two-handed") || (properties.includes("versatile") && weaponItem?.wieldedTwoHanded === true),
    });
  };
  const isEquippableItem = (item: (typeof s.items)[number]) => {
    const entry = getItemCatalogEntry(item);
    const isAmmo = entry?.category === "gear" && (entry.details?.some(([label, value]) => label.toLowerCase() === "item type" && value.toLowerCase() === "ammo") || /arrow|crossbow bolt|blowgun needle|sling bullet/i.test(entry.name)) || /arrow|crossbow bolt|blowgun needle|sling bullet/i.test(item.name);
    return Boolean(entry && ["weapon", "armor", "shield"].includes(entry.category)) || Boolean(isAmmo);
  };
  const equipBackpackItem = (item: (typeof s.items)[number]) => {
    const error = equipmentCompatibilityError(character, item.id);
    if (error) { announce(error); return; }
    set({ items: s.items.map(entry => entry.id === item.id ? { ...entry, equipped: true } : entry) });
    announce(`${item.name || "Item"} equipped.`);
  };
  const backpackItems = s.items.filter((item) => !isEquipped(item));
  const carriedWeight = s.items.reduce((total, item) => total + (Number.isFinite(item.weight) ? Math.max(0, item.weight ?? 0) * Math.max(0, item.quantity.trim() === "" ? 1 : Number.parseFloat(item.quantity) || 0) : 0), 0);
  const carryingCapacity = Math.max(0, Number.parseInt(s.abilities.str.score, 10) || 0) * 15;
  const hasWeightData = s.items.some(item => item.weight !== undefined && Number.isFinite(item.weight));
  const damageSpells = s.spellLevels.flatMap((level, index) =>
    level.spells
      .filter((spell) => (spell.spellKind !== "prepared" && spell.spellKind !== "spellbook" || spell.prepared) && spell.damage.trim() && !spell.damageType.toLowerCase().includes("healing") && spell.damageType.toLowerCase() !== "hit points affected")
      .map((spell) => ({ spell, level: index })),
  );
  useEffect(() => {
    const withResources = synchronizeClassResources(character);
    if (withResources !== character) onChange(withResources);
  }, [character, onChange]);
  useEffect(() => {
    const withArmor = synchronizeEquipmentArmor(character);
    const synchronized = synchronizeWeaponActions(withArmor);
    if (synchronized !== character) onChange(synchronized);
  }, [character, onChange]);
  useEffect(() => {
    const synchronized = synchronizeSpellSlots(character);
    if (synchronized !== character) onChange(synchronized);
  }, [character, onChange]);
  const set: Upd = (patch) => {
    const nextSheet = { ...s, ...patch };
    onChange({ ...character, sheet: nextSheet });

    if ("hpCurrent" in patch) {
      announce(`Hit points: ${nextSheet.hpCurrent || "not set"} of ${nextSheet.hpMax || "maximum not set"}.`);
    } else if ("hpTemp" in patch) {
      announce(`Temporary hit points: ${nextSheet.hpTemp || "0"}.`);
    } else if ("items" in patch) {
      const previous = s.items;
      const next = nextSheet.items;
      const added = next.filter((item) => !previous.some((old) => old.id === item.id));
      const removed = previous.filter((item) => !next.some((current) => current.id === item.id));
      const changed = next.filter((item) => {
        const old = previous.find((entry) => entry.id === item.id);
        return old && old.quantity !== item.quantity;
      });
      if (added.length === 1) {
        const item = added[0];
        announce(`Added to backpack: ${item.name || "unnamed item"}, quantity ${item.quantity || "1"}.`);
      } else if (removed.length === 1) {
        announce(`Removed ${removed[0].name || "item"} from backpack.`);
      } else if (changed.length === 1) {
        const item = changed[0];
        announce(`${item.name || "Item"} quantity: ${item.quantity || "1"}.`);
      } else if (added.length || removed.length) {
        announce(`Backpack updated. ${next.length} items.`);
      }
    }
  };
  const txt = (k: { [K in keyof Dnd5eSheet]: Dnd5eSheet[K] extends string ? K : never }[keyof Dnd5eSheet], label: string, extra?: { multiline?: boolean; className?: string }) => (
    <TextField label={label} value={s[k]} statKey={`sheet:${k}`} commitOnBlur={Boolean(character.statistics?.values[`sheet:${k}`])} onChange={(v) => set({ [k]: v } as Partial<Dnd5eSheet>)} {...extra} />
  );

  return (
    <div className="flex flex-col gap-3">
      <Section title="Character">
        <Grid>
          <TextField label="Name" value={character.name} onChange={(name) => onChange({ ...character, name })} />
          <div className="flex min-w-0 flex-col gap-1"><span className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Total level</span><span className="squire-input flex min-h-11 items-center">{character.level || "1"}</span></div>
          {txt("race", "Race")}
          {txt("background", "Background")}
          {txt("alignment", "Alignment")}
          {txt("xp", "Experience points")}
        </Grid>
        <h3 className="mt-6 mb-2 font-display text-xl font-semibold">Classes</h3>
        {character.classes.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {character.classes.map((classEntry) => (
              <li key={classEntry.id} className="flex flex-wrap items-center justify-between gap-2 border border-border p-3">
                <div className="min-w-0"><strong>{classEntry.name || "Unnamed class"}</strong>{classEntry.subclass && <p className="text-sm text-muted-foreground">{classEntry.subclass}</p>}</div>
                <span className="text-sm text-muted-foreground">Level {classEntry.level}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No classes added.</p>}
        <Button type="button" className="squire-btn squire-btn-primary mt-3 flex min-h-16 w-full flex-col gap-0 py-2" onClick={() => setLevelUpOpen(true)} disabled={totalLevel >= 20}>
          <span className="font-display text-xl font-semibold leading-tight">Level Up</span>
          <span className="text-xs font-normal opacity-65">{totalLevel >= 20 ? "Maximum level reached" : nextLevelXP === null ? "EXP. next level" : "EXP. next level  " + currentXP.toLocaleString() + " / " + nextLevelXP.toLocaleString() + " XP"}</span>
        </Button>
        <LevelUpDialog character={character} open={levelUpOpen} onOpenChange={setLevelUpOpen} onComplete={onChange} />
      </Section>

      <Section title="Status">
        <Grid>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Hit Dice</span>
            {character.classes.length > 0 ? (
              <div className="squire-input flex min-h-11 flex-col justify-center gap-1 py-2">
                {character.classes.map((entry) => {
                  const maximum = Math.max(0, Number.parseInt(entry.level, 10) || 0);
                  const remaining = classHitDiceAvailable(character, entry);
                  return <span key={entry.id} className="text-sm">{entry.name}: {remaining}/{maximum} d{hitDieSides(entry)}</span>;
                })}
              </div>
            ) : <span className="squire-input flex min-h-11 items-center">{s.hitDice || "—"}</span>}
          </div>
          {txt("proficiency", "Proficiency bonus")}
          {txt("passivePerception", "Passive perception")}
          <div className="flex items-end"><CheckField label="Inspiration" checked={s.inspiration} onChange={(inspiration) => set({ inspiration })} /></div>
        </Grid>
        {(s.classResources ?? []).length > 0 && (
          <fieldset className="mt-4 border border-border p-3"><legend className="px-1 font-display text-lg font-semibold">Class Resources</legend>
            <div className="flex flex-col gap-3">{(s.classResources ?? []).map((resource) => (
              <div key={resource.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0"><strong>{resource.name}</strong><p className="text-sm text-muted-foreground">{resource.className} · Recovers on {resource.recharge} rest</p><span className="text-sm" aria-live="polite">{resource.current} of {resource.max} available</span></div>
                <div className="flex flex-wrap gap-2">
                  {(resource.name === "Arcane Recovery" || resource.name === "Natural Recovery") && (
                    <Button type="button" variant="outline" className="squire-btn min-h-11" disabled={resource.current < 1 || spellRecoveryLimit(character, resource.id) < 1 || !s.spellLevels.slice(1, 6).some((slot) => Number(slot.max) > Number(slot.current))} onClick={() => { setRecoveryResourceId(resource.id); setRecoveryChoices({}); }}>Recover spell slots</Button>
                  )}
                  <Button type="button" variant="outline" className="squire-btn min-h-11 min-w-11" aria-label={`Use one ${resource.name}`} disabled={resource.current <= 0} onClick={() => onChange(changeClassResource(character, resource.id, -1))}>−</Button>
                  <Button type="button" variant="outline" className="squire-btn min-h-11 min-w-11" aria-label={`Restore one ${resource.name}`} disabled={resource.current >= resource.max} onClick={() => onChange(changeClassResource(character, resource.id, 1))}>+</Button>
                </div>
              </div>))}</div>
          </fieldset>)}
        <Dialog open={recoveryResourceId !== null} onOpenChange={(open) => { if (!open) setRecoveryResourceId(null); }}>
          <DialogContent className="max-h-[85dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-none border-2 border-foreground [&>button:last-child]:size-11 [&>button:last-child]:right-1 [&>button:last-child]:top-1">
            <DialogTitle className="pr-10 font-display text-2xl">{recoveryResourceId ? (s.classResources ?? []).find((resource) => resource.id === recoveryResourceId)?.name : "Recover spell slots"}</DialogTitle>
            <DialogDescription>Choose expended spell slots to recover. The combined spell-slot levels cannot exceed {recoveryResourceId ? spellRecoveryLimit(character, recoveryResourceId) : 0}. Slots of 6th level or higher cannot be recovered. This feature is used once until your next long rest.</DialogDescription>
            <div className="flex flex-col gap-3">
              {s.spellLevels.slice(1, 6).map((slot, offset) => {
                const level = offset + 1;
                const missing = Math.max(0, (Number(slot.max) || 0) - (Number(slot.current) || 0));
                return <div key={level} className="flex items-center justify-between gap-3 border-b border-border pb-2">
                  <div><strong>Level {level}</strong><p className="text-sm text-muted-foreground">{missing} expended · {slot.current}/{slot.max} available</p></div>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" className="squire-btn min-h-10 min-w-10" aria-label={`Recover one fewer level ${level} slot`} disabled={(recoveryChoices[level] ?? 0) <= 0} onClick={() => setRecoveryChoices((current) => ({ ...current, [level]: Math.max(0, (current[level] ?? 0) - 1) }))}>−</Button>
                    <span className="min-w-6 text-center" aria-live="polite">{recoveryChoices[level] ?? 0}</span>
                    <Button type="button" variant="outline" className="squire-btn min-h-10 min-w-10" aria-label={`Recover one more level ${level} slot`} disabled={(recoveryChoices[level] ?? 0) >= missing || Object.entries(recoveryChoices).reduce((sum, [key, count]) => sum + Number(key) * count, 0) + level > (recoveryResourceId ? spellRecoveryLimit(character, recoveryResourceId) : 0)} onClick={() => setRecoveryChoices((current) => ({ ...current, [level]: (current[level] ?? 0) + 1 }))}>+</Button>
                  </div>
                </div>;
              })}
            </div>
            <p className="text-sm" aria-live="polite">Selected: {Object.entries(recoveryChoices).reduce((sum, [level, count]) => sum + Number(level) * count, 0)} of {recoveryResourceId ? spellRecoveryLimit(character, recoveryResourceId) : 0} spell-slot levels.</p>
            <Button type="button" className="squire-btn squire-btn-primary min-h-14 w-full" disabled={!recoveryResourceId || !Object.values(recoveryChoices).some((count) => count > 0)} onClick={() => {
              try {
                const next = applySpellSlotRecovery(character, recoveryResourceId, recoveryChoices);
                onChange(next);
                announce("Spell slots recovered. " + Object.entries(recoveryChoices).filter(([, count]) => count > 0).map(([level, count]) => count + " level " + level).join(", ") + ". Recovery feature used.");
                setRecoveryResourceId(null);
                setRecoveryChoices({});
              } catch (error) { announce(error instanceof Error ? error.message : "Spell slots could not be recovered."); }
            }}>Apply spell slot recovery</Button>
            <Button type="button" variant="outline" className="squire-btn min-h-12 w-full" onClick={() => setRecoveryResourceId(null)}>Cancel</Button>
          </DialogContent>
        </Dialog>
        <div className="mt-3 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2" aria-label="Rest options">
          <Button type="button" variant="outline" className="squire-btn min-h-14" onClick={() => { setRestClassId(character.classes[0]?.id ?? ""); setRestHitDice("1"); setRestDialog("short"); }}>Short Rest</Button>
          <Button type="button" variant="outline" className="squire-btn min-h-14" onClick={() => setRestDialog("long")}>Long Rest</Button>
        </div>
        <Dialog open={restDialog !== null} onOpenChange={(open) => { if (!open) setRestDialog(null); }}>
          <DialogContent className="max-h-[85dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-none border-2 border-foreground [&>button:last-child]:size-11 [&>button:last-child]:right-1 [&>button:last-child]:top-1">
            <DialogTitle className="pr-10 font-display text-2xl">{restDialog === "short" ? "Short Rest" : "Long Rest"}</DialogTitle>
            {restDialog === "short" ? (
              <>
                <DialogDescription>Choose which Hit Dice to spend. Each die restores hit points based on its roll plus your Constitution modifier.</DialogDescription>
                {character.classes.length > 1 && (
                  <label className="flex flex-col gap-2 text-sm font-semibold">Class
                    <select className="squire-input min-h-12 w-full" value={restClassId} onChange={(event) => { setRestClassId(event.target.value); setRestHitDice("1"); }}>
                      {character.classes.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} — {classHitDiceAvailable(character, entry)} available</option>)}
                    </select>
                  </label>
                )}
                {(() => {
                  const selectedClass = character.classes.find((entry) => entry.id === restClassId) ?? character.classes[0];
                  const available = selectedClass ? classHitDiceAvailable(character, selectedClass) : 0;
                  return (
                    <>
                      <p className="text-sm text-muted-foreground">{selectedClass ? selectedClass.name + ": " + available + " Hit Dice available." : "No class Hit Dice are available."}</p>
                      {available < 1 && (
                        <Button type="button" className="squire-btn squire-btn-primary min-h-14 w-full" onClick={() => {
                          onChange(applyShortRestResources(character));
                          announce("Short rest complete. No Hit Dice were spent.");
                          setRestDialog(null);
                        }}>Complete Short Rest</Button>
                      )}
                      <label className="flex flex-col gap-2 text-sm font-semibold">Hit Dice to spend
                        <input className="squire-input min-h-12 w-full" type="number" min="1" max={available} step="1" value={restHitDice} onChange={(event) => setRestHitDice(event.target.value)} disabled={available < 1} />
                      </label>
                      <Button type="button" className="squire-btn squire-btn-primary min-h-14 w-full" disabled={!selectedClass || available < 1 || !Number.isInteger(Number(restHitDice)) || Number(restHitDice) < 1 || Number(restHitDice) > available} onClick={() => {
                        try {
                          const result = applyShortRestHealing(character, selectedClass!.id, Number(restHitDice));
                          onChange(applyShortRestResources(result.character));
                          announce("Short rest complete. Hit Dice rolled: " + result.rolled.join(", ") + ". Constitution modifier: " + (result.con >= 0 ? "+" : "") + result.con + ". Restored " + result.healing + " hit points. " + result.remaining + " Hit Dice remain for " + selectedClass!.name + ".");
                          setRestDialog(null);
                        } catch (error) {
                          announce(error instanceof Error ? error.message : "The short rest could not be completed.");
                        }
                      }}>Roll and Apply Short Rest</Button>
                    </>
                  );
                })()}
              </>
            ) : (
              <>
                <DialogDescription>A long rest restores hit points, spell slots, and other currently supported long-rest resources. It also restores spent Hit Dice according to the current rest rules. Continue?</DialogDescription>
                <Button type="button" className="squire-btn squire-btn-primary min-h-14 w-full" onClick={() => {
                  try {
                    const rested = applyLongRest(character);
                    onChange({ ...rested, sheet: { ...rested.sheet, exhaustionLevel: Math.max(0, (rested.sheet.exhaustionLevel ?? 0) - 1) } });
                    announce("Long rest complete. Hit points, spell slots, supported rest resources restored, and exhaustion reduced by one level.");
                    setRestDialog(null);
                  } catch (error) {
                    announce(error instanceof Error ? error.message : "The long rest could not be completed.");
                  }
                }}>Confirm Long Rest</Button>
              </>
            )}
            <Button type="button" variant="outline" className="squire-btn min-h-12 w-full" onClick={() => setRestDialog(null)}>Cancel</Button>
          </DialogContent>
        </Dialog>
        <StatisticsConfiguration character={character} onChange={onChange} kind="modifiers" />
      </Section>

      <Section title="Attributes">
        <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3">
          {ABILITIES.map((a) => (
            <li key={a.key} className="border border-foreground p-3">
              <h3 className="mb-2 text-center font-display text-xl font-semibold">{a.label}</h3>
              <div className="grid grid-cols-2 gap-2">
                <TextField label="Score" commitOnBlur value={s.abilities[a.key].score} onChange={(score) => set({ abilities: { ...s.abilities, [a.key]: { ...s.abilities[a.key], score } } })} />
                <TextField label="Modifier" statKey={`ability:${a.key}`} commitOnBlur value={s.abilities[a.key].mod} onChange={(mod) => set({ abilities: { ...s.abilities, [a.key]: { ...s.abilities[a.key], mod } } })} />
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Saving Throws">
        <ProfList kind="save" character={character} onCharacterChange={onChange} rows={ABILITIES.map((a) => ({ key: a.key, label: a.label, sub: "", ...s.saves[a.key] }))}
          onChange={(key, patch) => set({ saves: { ...s.saves, [key]: { ...s.saves[key as keyof Dnd5eSheet["saves"]], ...patch } } })} />
      </Section>

      <Section title="Skills">
        <ProfList kind="skill" character={character} onCharacterChange={onChange} rows={SKILLS.map((k) => ({ key: k.key, label: k.label, sub: ABILITIES.find((a) => a.key === (character.statistics?.skills?.[k.key]?.ability ?? k.ability))?.short ?? "", ...(s.skills[k.key] ?? { value: "+0", proficient: false }) }))}
          onChange={(key, patch) => set({ skills: { ...s.skills, [key]: { value: "+0", proficient: false, ...s.skills[key], ...patch } } })} />
      </Section>

      <Section title="Combat">
        <Grid>
          {txt("hpCurrent", "Current hit points")}
          {txt("hpMax", "Maximum hit points")}
          {txt("hpTemp", "Temporary hit points")}
          {txt("ac", "Armor class")}
          {txt("speed", "Speed")}
          {txt("initiative", "Initiative")}
        </Grid>
        <fieldset className="mt-4 border border-foreground p-3">
          <legend className="px-1 font-display text-lg font-semibold">Death saving throws</legend>
          <DeathRow label="Successes" value={s.deathSuccesses} onChange={(deathSuccesses) => set({ deathSuccesses })} />
          <DeathRow label="Failures" value={s.deathFailures} onChange={(deathFailures) => set({ deathFailures })} />
        </fieldset>
        <ManagedActions actions={s.attacks.map(fromAttack)}
          getAttackBonus={(action) => fightingStyleEffectsForAction(action).attackBonus}
          getDamageBonus={(action) => {
            const effects = fightingStyleEffectsForAction(action);
            const ability = character.statistics?.links?.[action.id]?.ability;
            const abilityMod = ability ? Number.parseInt(character.sheet.abilities[ability]?.mod ?? "0", 10) || 0 : 0;
            return effects.damageBonus + (effects.addAbilityModifierToOffhandDamage ? abilityMod : 0);
          }}
          shouldRerollGreatWeaponDamage={(action) => fightingStyleEffectsForAction(action).rerollDamageOnesAndTwos}
          canAttack={(action) => ammoError(character, action.id)}
          onAttackRoll={(action) => {
            const next = consumeWeaponAmmo(character, action.id);
            if (next !== character) onChange(next);
          }}
          renderStatistics={(a) => <ActionStatistics character={character} onChange={onChange} id={a.id} name={a.name} />}
          getDamageAbilityModifier={(a) => {
            const ability = character.statistics?.links?.[a.id]?.ability;
            return ability ? character.sheet.abilities[ability]?.mod ?? "" : "";
          }}
          onSave={(action) => set({ attacks: upsertAction(s.attacks, toAttack(action)) })}
          onDelete={(id) => set({ attacks: s.attacks.filter((a) => a.id !== id) })} />
        {hasProtectionStyle && <p className="border border-border p-3 text-sm text-muted-foreground">
          <strong>Protection:</strong> {hasEquippedShield ? "With your shield equipped, when a creature attacks an ally within 5 feet, you can use your reaction to impose disadvantage on that attack." : "Equip a shield to use this style."} Squire does not yet track enemy turns or spend reactions automatically, so apply this reaction manually.
        </p>}
        <h3 className="mt-6 mb-2 font-display text-xl font-semibold">Damage spells</h3>
        <ManagedActions spell actions={damageSpells.map(({ spell, level }) => fromSpell(spell, level))}
          renderStatistics={(action) => <ActionStatistics spell character={character} onChange={onChange} id={action.id} name={action.name} />}
          getDamageBonus={(action) => {
            const hasAgonizingBlast = (character.sheet.classChoices ?? []).some((choice) => choice.category === "invocation" && choice.name.trim().toLowerCase() === "agonizing blast");
            return hasAgonizingBlast && action.name.trim().toLowerCase() === "eldritch blast"
              ? Number.parseInt(character.sheet.abilities.cha.mod, 10) || 0
              : 0;
          }}
          getDamageAbilityModifier={(action) => {
            if (!action.damageAbilityModifier) return "";
            const link = character.statistics?.links?.[action.id];
            const fallback = ABILITIES.find((ability) => ability.label.toLowerCase() === action.castingAttribute.toLowerCase() || ability.key === action.castingAttribute.toLowerCase())?.key;
            const ability = link?.ability ?? fallback;
            return ability ? character.sheet.abilities[ability]?.mod ?? "" : "";
          }}
          onSave={(action) => {
            const sourceLevel = damageSpells.find(({ spell }) => spell.id === action.id)?.level ?? Math.max(0, Number.parseInt(action.level, 10) || 0);
            set({ spellLevels: saveSpell(s.spellLevels, sourceLevel, action) });
          }}
          onDelete={(id) => set({ spellLevels: s.spellLevels.map((level) => ({ ...level, spells: level.spells.filter((spell) => spell.id !== id) })) })} />
        <ConcentrationPanel character={character} onChange={onChange} />
        <AdvancedCharacterTools character={character} onChange={onChange} />
        <StatisticsConfiguration character={character} onChange={onChange} kind="status" />
      </Section>
      <Section title="Recent Rolls">
        <RecentRollsPanel character={character} />
      </Section>

      <Section title="Equipped">
        {equippedItems.length === 0 ? (
          <p className="text-muted-foreground">No equipment currently equipped.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {equippedItems.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 border border-foreground p-3">
                <div className="min-w-0">
                  <span className="font-semibold">{item.name || "Unnamed item"}</span>
                  {(() => {
                    const entry = getEquippedCatalogEntry(item);
                    const category = entry?.details?.find(([label]) => label.toLowerCase() === "category")?.[1];
                    const armorClass = entry?.details?.find(([label]) => label.toLowerCase() === "armor class")?.[1];
                    const ammoType = entry?.details?.find(([label]) => label.toLowerCase() === "ammo type")?.[1];
                    const isAmmo = entry?.category === "gear" && entry.details?.some(([label, value]) => label.toLowerCase() === "item type" && value.toLowerCase() === "ammo");
                    const descriptor = entry?.category === "armor" ? `${category ?? "Armor"} · AC ${armorClass ?? "—"}` : entry?.category === "shield" ? `Shield · +${armorClass?.replace(/^\+/, "") ?? "2"} AC` : isAmmo ? `Ammo · ${ammoType ?? "Ammunition"}` : entry?.category === "weapon" ? entry.details?.find(([label]) => label.toLowerCase() === "ammo")?.[1] ? `Uses ${entry.details.find(([label]) => label.toLowerCase() === "ammo")?.[1]}` : null : null;
                    return descriptor ? <span className="ml-2 text-sm text-muted-foreground">{descriptor}</span> : null;
                  })()}
                  {Number(item.quantity) > 1 && <span className="ml-2 text-muted-foreground">× {item.quantity}</span>}
                  {(() => {
                    const entry = getEquippedCatalogEntry(item);
                    const properties = entry?.details?.find(([label]) => label.toLowerCase() === "properties")?.[1]?.toLowerCase() ?? "";
                    return entry?.category === "weapon" && properties.includes("versatile") ? (
                      <label className="mt-2 flex min-h-10 items-center gap-2 text-sm">
                        <input type="checkbox" checked={item.wieldedTwoHanded === true} onChange={(event) => set({ items: s.items.map((current) => current.id === item.id ? { ...current, wieldedTwoHanded: event.target.checked } : current) })} />
                        Wield with two hands (versatile)
                      </label>
                    ) : null;
                  })()}
                </div>
                {item.requiresAttunement && <Button type="button" variant={item.attuned ? "default" : "outline"} className="squire-btn h-auto" aria-pressed={Boolean(item.attuned)} onClick={() => {
                  const attunedCount = s.items.filter(entry => entry.attuned && entry.id !== item.id).length;
                  if (!item.attuned && attunedCount >= 3) { announce("You can be attuned to a maximum of three magic items."); return; }
                  set({ items: s.items.map(entry => entry.id === item.id ? { ...entry, attuned: !entry.attuned } : entry) });
                  announce(item.attuned ? `${item.name} no longer attuned.` : `${item.name} attuned.`);
                }}>{item.attuned ? "Attuned" : "Attune"}</Button>}
                {item.maxCharges !== undefined && <Button type="button" variant="outline" className="squire-btn h-auto" disabled={(item.charges ?? 0) <= 0} onClick={() => {
                  const remaining = Math.max(0, (item.charges ?? 0) - 1);
                  set({ items: s.items.map(entry => entry.id === item.id ? { ...entry, charges: remaining } : entry) });
                  announce(`${item.name}: ${remaining} of ${item.maxCharges} charges remaining.`);
                }}>Use charge ({item.charges ?? 0}/{item.maxCharges})</Button>}
                {item.consumable && <Button type="button" variant="outline" className="squire-btn h-auto" disabled={Math.max(0, Number(item.quantity || "1")) <= 0} onClick={() => {
                  const quantity = item.quantity.trim() === "" ? 1 : Number(item.quantity);
                  if (!Number.isSafeInteger(quantity) || quantity <= 0) { announce("The item quantity is invalid."); return; }
                  const catalogEntry = getItemCatalogEntry(item);
                  const text = [catalogEntry?.description, catalogEntry?.effects, ...(catalogEntry?.details ?? []).map(([label, value]) => `${label}: ${value}`), item.notes].filter(Boolean).join(" ");
                  const formula = healingConsumableFormula(item.name, item.healingFormula) || text.match(/\b\d+d\d+(?:[+-]\d+)?\b/i)?.[0] || "";
                  const remaining = Math.max(0, quantity - 1);
                  if (formula) {
                    try {
                      const result = rollDice(formula);
                      const currentHp = Math.max(0, Number.parseInt(s.hpCurrent, 10) || 0);
                      const maxHp = Math.max(0, Number.parseInt(s.hpMax, 10) || 0);
                      const newHp = Math.min(maxHp || currentHp + result.total, currentHp + result.total);
                      set({ hpCurrent: String(newHp), items: s.items.map(entry => entry.id === item.id ? { ...entry, quantity: String(remaining) } : entry) });
                      const dice = result.dice.flatMap(die => die.values).join(", ");
                      announce(`${item.name}: rolled ${formula}. Dice: ${dice}. Total ${result.total}. Restored ${newHp - currentHp} hit points. ${remaining} remaining.`);
                    } catch (error) { announce(error instanceof Error ? error.message : "Could not roll this healing item."); }
                  } else {
                    set({ items: s.items.map(entry => entry.id === item.id ? { ...entry, quantity: String(remaining) } : entry) });
                    announce(`${item.name || "Consumable"} used. ${remaining} remaining.`);
                  }
                }}>Use</Button>}
                <Button type="button" variant="outline" className="squire-btn h-auto" onClick={() => set({ items: s.items.map((entry) => entry.id === item.id ? { ...entry, equipped: false } : entry) })}>
                  Unequip
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Backpack">
        <Button type="button" className="squire-btn mb-4 w-full" onClick={() => window.dispatchEvent(new CustomEvent("squire:new-custom-item", { detail: { manual: true } }))}>New Item</Button>
        <fieldset className="mb-4 border border-border p-3">
          <legend className="px-1 font-display text-lg font-semibold">Carrying capacity</legend>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={Boolean(s.trackCarryingCapacity)} onChange={e => set({ trackCarryingCapacity: e.target.checked })} />
            Track carrying weight (optional)
          </label>
          {s.trackCarryingCapacity && <div className="mt-2" aria-live="polite">
            <p className="font-semibold tabular-nums">Carried weight: {carriedWeight.toFixed(1)} lb / {carryingCapacity} lb</p>
            <p className="text-sm text-muted-foreground">Standard carrying capacity is Strength score × 15 lb. Weight is counted for both backpack and equipped items.</p>
            {!hasWeightData && <p className="mt-1 text-sm">Add a weight to each item to calculate your total.</p>}
            {hasWeightData && carriedWeight > carryingCapacity && <p className="mt-1 text-sm font-semibold" role="status">You are carrying more than your standard capacity.</p>}
          </div>}
        </fieldset>
        <fieldset className="mb-4 border border-foreground p-3">
          <legend className="px-1 font-display text-lg font-semibold">Currency</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(["cp", "sp", "ep", "gp", "pp"] as const).map((k) => (
              <TextField key={k} label={{ cp: "Copper (CP)", sp: "Silver (SP)", ep: "Electrum (EP)", gp: "Gold (GP)", pp: "Platinum (PP)" }[k]} value={s.currency[k]} inputMode="numeric" onChange={(v) => set({ currency: { ...s.currency, [k]: v } })} />
            ))}
          </div>
        </fieldset>
        <EditableList items={backpackItems} onChange={(items) => set({ items: [...items, ...equippedItems] })} addLabel="Add item" itemLabel={(i) => i.name || "Unnamed item"} layout="inventory"
          summary={(i) => <span>Quantity: {i.quantity || "1"}</span>}
          details={(i) => i.notes.trim() ? i.notes : null}
          renderActions={(item) => {
            const quantityText = item.quantity.trim();
            const quantity = quantityText === "" ? 1 : Number(quantityText);
            const validQuantity = Number.isSafeInteger(quantity) && quantity >= 0;
            const currentLabel = item.quantity || "1";
            const canEquip = isEquippableItem(item);
            return (
              <>
                {canEquip && <Button type="button" variant="outline" className="squire-btn h-auto" disabled={!validQuantity || quantity <= 0} onClick={() => equipBackpackItem(item)}>Equip</Button>}
                {item.requiresAttunement && <Button type="button" variant={item.attuned ? "default" : "outline"} className="squire-btn h-auto" aria-pressed={Boolean(item.attuned)} onClick={() => {
                  const attunedCount = s.items.filter(entry => entry.attuned && entry.id !== item.id).length;
                  if (!item.attuned && attunedCount >= 3) { announce("You can be attuned to a maximum of three magic items."); return; }
                  set({ items: s.items.map(entry => entry.id === item.id ? { ...entry, attuned: !entry.attuned } : entry) });
                  announce(item.attuned ? `${item.name} no longer attuned.` : `${item.name} attuned.`);
                }}>{item.attuned ? "Attuned" : "Attune"}</Button>}
                {item.maxCharges !== undefined && <Button type="button" variant="outline" className="squire-btn h-auto" disabled={(item.charges ?? 0) <= 0} onClick={() => set({ items: s.items.map(entry => entry.id === item.id ? { ...entry, charges: Math.max(0, (entry.charges ?? 0) - 1) } : entry) })}>Use charge ({item.charges ?? 0}/{item.maxCharges})</Button>}
                {item.consumable && <Button type="button" variant="outline" className="squire-btn h-auto" disabled={!validQuantity || quantity <= 0} onClick={() => {
                  const catalogEntry = getItemCatalogEntry(item);
                  const catalogText = [catalogEntry?.description, catalogEntry?.effects, ...(catalogEntry?.details ?? []).map(([label, value]) => `${label}: ${value}`), item.notes].filter(Boolean).join(" ");
                  const inferredHealing = healingConsumableFormula(item.name, item.healingFormula) || catalogText.match(/\b\d+d\d+(?:[+-]\d+)?\b/i)?.[0] || "";
                  const remaining = Math.max(0, quantity - 1);
                  if (inferredHealing) {
                    try {
                      const result = rollDice(inferredHealing);
                      const currentHp = Math.max(0, Number.parseInt(s.hpCurrent, 10) || 0);
                      const maxHp = Math.max(0, Number.parseInt(s.hpMax, 10) || 0);
                      const healed = Math.min(result.total, Math.max(0, maxHp - currentHp));
                      const newHp = Math.min(maxHp || currentHp + result.total, currentHp + result.total);
                      set({ hpCurrent: String(newHp), items: s.items.map(entry => entry.id === item.id ? { ...entry, quantity: String(remaining) } : entry) });
                      const dice = result.dice.flatMap(die => die.values).join(", ");
                      announce(`${item.name}: rolled ${inferredHealing}. Dice: ${dice}. Total ${result.total}. Restored ${healed} hit points. HP ${newHp}/${maxHp || "—"}; ${remaining} remaining.`);
                    } catch (error) { announce(error instanceof Error ? error.message : "Could not roll this healing item."); }
                  } else {
                    set({ items: s.items.map(entry => entry.id === item.id ? { ...entry, quantity: String(remaining) } : entry) });
                    announce(`${item.name || "Consumable"} used. ${remaining} remaining.`);
                  }
                }}>Use</Button>}
                <button type="button" className="squire-btn !min-h-0 size-9 px-0 text-base leading-none" disabled={!validQuantity || quantity <= 0}
                  aria-label={`Decrease ${item.name || "item"} quantity (currently ${currentLabel})`}
                  onClick={() => set({ items: s.items.map((entry) => entry.id === item.id ? { ...entry, quantity: String(Math.max(0, quantity - 1)) } : entry) })}>
                  <span aria-hidden="true">−</span>
                </button>
                <button type="button" className="squire-btn !min-h-0 size-9 px-0 text-base leading-none" disabled={!validQuantity}
                  aria-label={`Increase ${item.name || "item"} quantity (currently ${currentLabel})`}
                  onClick={() => set({ items: s.items.map((entry) => entry.id === item.id ? { ...entry, quantity: String(quantity + 1) } : entry) })}>
                  <span aria-hidden="true">+</span>
                </button>
              </>
            );
          }}
          make={() => ({ id: uid(), name: "", quantity: "1", notes: "" })}
          render={(i, u) => (<><Grid><TextField label="Item" value={i.name} onChange={(name) => u({ name })} /><TextField label="Quantity" value={i.quantity} onChange={(quantity) => u({ quantity })} /></Grid><div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(i.requiresAttunement)} onChange={e => u({ requiresAttunement: e.target.checked, attuned: e.target.checked ? Boolean(i.attuned) : false })} />Requires attunement</label><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(i.consumable)} onChange={e => u({ consumable: e.target.checked })} />Consumable</label><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(i.recoverChargesOnLongRest)} disabled={i.maxCharges === undefined} onChange={e => u({ recoverChargesOnLongRest: e.target.checked })} />Recover charges on long rest</label><TextField label="Healing dice (optional, e.g. 2d4+2)" value={i.healingFormula ?? ""} onChange={v => u({ healingFormula: v })} /><TextField label="Max charges (optional)" value={i.maxCharges === undefined ? "" : String(i.maxCharges)} inputMode="numeric" onChange={v => { const n = v.trim() === "" ? undefined : Math.max(0, Number(v) || 0); u({ maxCharges: n, charges: n === undefined ? undefined : Math.min(n, i.charges ?? n) }); }} /><TextField label="Current charges" value={i.charges === undefined ? "" : String(i.charges)} inputMode="numeric" onChange={v => u({ charges: v.trim() === "" ? undefined : Math.max(0, Number(v) || 0) })} /><TextField label="Weight (optional)" value={i.weight === undefined ? "" : String(i.weight)} inputMode="decimal" onChange={v => u({ weight: v.trim() === "" ? undefined : Math.max(0, Number(v) || 0) })} /></div><TextField label="Notes" value={i.notes} onChange={(notes) => u({ notes })} /></>)} />
      </Section>

      <Section title="Languages & Proficiencies">
        <div className="flex flex-col gap-4">
          {txt("languages", "Languages", { multiline: true })}
          {txt("tools", "Tool proficiencies", { multiline: true })}
          {txt("kits", "Kits", { multiline: true })}
          {txt("otherProficiencies", "Other proficiencies", { multiline: true })}
        </div>
      </Section>

      <Section title="Traits & Abilities">
        <EditableList items={s.traits} onChange={(traits) => set({ traits })} addLabel="Add trait or ability" itemLabel={(t) => t.name || "trait"}
          make={() => ({ id: uid(), name: "", kind: "", description: "" })}
          details={(t) => t.description.trim() ? <><span className="mb-2 block text-sm font-semibold uppercase text-muted-foreground">{t.kind || "Trait or ability"}</span>{t.description}</> : null}
          render={(t, u) => (<><Grid><TextField label="Name" value={t.name} onChange={(name) => u({ name })} /><TextField label="Type (feat, racial, class…)" value={t.kind} onChange={(kind) => u({ kind })} /></Grid><TextField label="Description" value={t.description} onChange={(description) => u({ description })} multiline /></>)} />
      </Section>

      <Section title="Class Features & Feats">
        <ClassFeatures character={character} onChange={onChange} />
      </Section>

      <Section title="Magic">
        <div className="flex flex-col gap-2">
          {s.spellLevels.map((lvl, i) => (
            <SpellLevelGroup key={i} character={character} onCharacterChange={onChange} index={i} level={lvl} onChange={(next) => {
                set({ spellLevels: s.spellLevels.map((x, j) => (j === i ? next : x)) });
                if (next.current !== lvl.current) announce(`Level ${i} spell slots: ${next.current} available out of ${next.max}.`);
              }}
              onSave={(action) => set({ spellLevels: saveSpell(s.spellLevels, i, action) })} />
          ))}
        </div>
        <WizardSpellbookPreparation character={character} onChange={onChange} />
        {calculateSpellSlots(character).pact.max > 0 && <PactMagicGroup character={character} onChange={onChange} />}
        <ClassSpellBrowser character={character} onChange={onChange} />
        <Section title="Spellcasting classes" level={3}>
          <EditableList<SpellList> items={s.spellLists} onChange={(spellLists) => set({ spellLists })} addLabel="Add spell list" itemLabel={(l) => l.className || "spell list"}
            make={() => ({ id: uid(), className: "", ability: "", saveDC: "", attackBonus: "" })}
            render={(l, u) => (<Grid>
              <TextField label="Class" value={l.className} onChange={(className) => u({ className })} />
              <TextField label="Spellcasting ability" commitOnBlur value={l.ability} onChange={(ability) => u({ ability, abilityKey: ABILITIES.find(a => a.label.toLowerCase() === ability.toLowerCase() || a.key === ability.toLowerCase())?.key })} />
              <TextField label="Spell save DC" statKey={`list:${l.id}:saveDC`} commitOnBlur value={l.saveDC} onChange={(saveDC) => u({ saveDC })} />
              <TextField label="Spell attack bonus" statKey={`list:${l.id}:attackBonus`} commitOnBlur value={l.attackBonus} onChange={(attackBonus) => u({ attackBonus })} />
            </Grid>)} />
        </Section>
      </Section>

      <Section title="Catalog & Homebrew">
        <CatalogBrowser character={character} onChange={onChange} />
      </Section>

      <Section title="Extras">
        <div className="flex flex-col gap-4">
          {txt("appearance", "Physical appearance", { multiline: true })}
          {txt("personality", "Personality traits", { multiline: true })}
          {txt("ideals", "Ideals", { multiline: true })}
          {txt("bonds", "Bonds", { multiline: true })}
          {txt("flaws", "Flaws", { multiline: true })}
        </div>
      </Section>
    </div>
  );
}


function WizardSpellbookPreparation({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const wizardClasses = character.classes.filter((cls) => cls.name.trim().toLowerCase() === "wizard" && (Number.parseInt(cls.level, 10) || 0) > 0);
  if (wizardClasses.length === 0) return null;
  const spellbookEntries = character.sheet.spellLevels.flatMap((level, levelIndex) =>
    level.spells.filter((spell) => spell.spellKind === "spellbook" && levelIndex > 0).map((spell) => ({ spell, levelIndex })),
  );
  if (spellbookEntries.length === 0) return null;
  return (
    <Section title="Prepare wizard spells" level={3}>
      {wizardClasses.map((cls) => {
        const classLevel = Number.parseInt(cls.level, 10) || 0;
        const intelligence = Number.parseInt(character.sheet.abilities.int.score, 10) || 10;
        const progress = getSpellcastingProgress("Wizard", classLevel, abilityModifier(intelligence));
        const classSpells = spellbookEntries.filter(({ spell }) => spell.spellcastingClass?.toLowerCase() === cls.name.toLowerCase());
        const preparedCount = classSpells.filter(({ spell }) => spell.prepared).length;
        return (
          <div key={cls.id} className="mb-4 last:mb-0">
            <p className="mb-2 text-sm font-semibold">{cls.name}: {preparedCount} / {progress.preparedLimit} prepared</p>
            <ul className="flex flex-col gap-2">
              {classSpells.map(({ spell, levelIndex }) => (
                <li key={spell.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2">
                  <span className="min-w-0">{spell.name} <span className="text-sm text-muted-foreground">Level {levelIndex}</span></span>
                  <Button type="button" variant={spell.prepared ? "default" : "outline"} className="squire-btn h-auto" aria-pressed={Boolean(spell.prepared)} disabled={!spell.prepared && preparedCount >= progress.preparedLimit}
                    onClick={() => {
                      const levels = character.sheet.spellLevels.map((level) => ({ ...level, spells: level.spells.map((entry) => entry.id === spell.id ? { ...entry, prepared: !entry.prepared } : entry) }));
                      onChange({ ...character, sheet: { ...character.sheet, spellLevels: levels } });
                    }}>
                    {spell.prepared ? "Prepared — remove" : "Prepare"}
                  </Button>
                </li>
              ))}
            </ul>
            {preparedCount >= progress.preparedLimit && <p className="mt-2 text-sm text-muted-foreground">Preparation limit reached. Unprepare a spell before preparing another.</p>}
          </div>
        );
      })}
    </Section>
  );
}
function ClassSpellBrowser({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const spellEntries = SRD.filter((entry) => entry.category === "spell" && entry.spell?.classes?.length);
  const casterClasses = character.classes.filter((cls) => {
    const level = Number.parseInt(cls.level, 10) || 0;
    const progress = getSpellcastingProgress(cls.name, level, 0);
    return progress.mode !== "none";
  });
  const [selectedClass, setSelectedClass] = useState(casterClasses[0]?.name ?? "");
  const [query, setQuery] = useState("");
  const activeClass = casterClasses.some((cls) => cls.name === selectedClass) ? selectedClass : casterClasses[0]?.name ?? "";
  const classEntry = character.classes.find((cls) => cls.name === activeClass);
  const classLevel = Number.parseInt(classEntry?.level ?? "0", 10) || 0;
  const baseProgress = getSpellcastingProgress(activeClass, classLevel, 0);
  const abilityScore = Number.parseInt(character.sheet.abilities[baseProgress.ability].score, 10) || 10;
  const progress = getSpellcastingProgress(activeClass, classLevel, abilityModifier(abilityScore));
  const preparedMode = progress.mode === "prepared";
  const bookMode = progress.mode === "spellbook";
  const preparedCount = character.sheet.spellLevels.flatMap((level) => level.spells)
    .filter((spell) => spell.spellcastingClass?.toLowerCase() === activeClass.toLowerCase() && (spell.spellKind === "prepared" || spell.spellKind === "spellbook") && spell.prepared).length;
  const allCharacterSpells = character.sheet.spellLevels.flatMap((level) => level.spells);
  const known = new Set(allCharacterSpells.map((spell) => spell.name.toLowerCase()));
  const findTrackedSpell = (entry: CatalogEntry) => allCharacterSpells.find((spell) =>
    spell.spellcastingClass?.toLowerCase() === activeClass.toLowerCase() && spell.origin?.entryId === entry.id,
  );
  const results = spellEntries.filter((entry) => {
    const tracked = findTrackedSpell(entry);
    const level = Number(entry.spell?.level ?? 0);
    const eligible = entry.spell?.classes?.includes(activeClass) && (level === 0 || level <= progress.maxSpellLevel);
    const availableForPreparation = preparedMode && level > 0 || bookMode && level > 0 && tracked?.spellKind === "spellbook";
    const visibleInBook = !bookMode || (level > 0 && tracked?.spellKind === "spellbook");
    return eligible && visibleInBook && (availableForPreparation || !known.has(entry.name.toLowerCase())) &&
      (!query.trim() || entry.name.toLowerCase().includes(query.trim().toLowerCase()));
  });
  const addSpell = (entry: CatalogEntry) => {
    if (!entry.spell) return;
    const levelIndex = Math.min(9, Math.max(0, Number.parseInt(entry.spell.level, 10) || 0));
    const tracked = findTrackedSpell(entry);
    if ((preparedMode || bookMode) && levelIndex > 0) {
      if (bookMode && !tracked) return;
      if (tracked) {
        if (!tracked.prepared && preparedCount >= progress.preparedLimit) return;
        const levels = character.sheet.spellLevels.map((level) => ({
          ...level,
          spells: level.spells.map((spell) => spell.id === tracked.id ? { ...spell, prepared: !tracked.prepared } : spell),
        }));
        onChange({ ...character, sheet: { ...character.sheet, spellLevels: levels } });
        return;
      }
      if (preparedCount >= progress.preparedLimit) return;
    } else if (bookMode || known.has(entry.name.toLowerCase())) return;

    const classCatalog = SRD.find((item) => item.category === "class" && item.name === activeClass);
    const abilityKey = classCatalog?.spellcasting ?? progress.ability;
    const ability = ABILITIES.find((item) => item.key === abilityKey);
    const existingList = character.sheet.spellLists.find((list) => list.className.toLowerCase() === activeClass.toLowerCase());
    const listId = existingList?.id ?? uid();
    const list = existingList ?? {
      id: listId, className: activeClass, ability: ability?.label ?? "", abilityKey,
      saveDC: "", attackBonus: "", origin: classEntry?.origin,
    };
    const spellId = uid();
    const details = (entry.details ?? []).map(([label, value]) => label + ": " + value).join("\\n");
    const isPreparedSpell = preparedMode && levelIndex > 0;
    const nextSpell = {
      id: spellId, name: entry.name, description: [entry.description, details].filter(Boolean).join("\\n"),
      level: String(levelIndex), castingAttribute: ability?.label ?? "", attackDie: "d20",
      bonus: "", saveAbility: entry.spell.saveAbility, saveDC: "",
      damage: entry.spell.damage, damageType: entry.spell.damageType,
      rollMode: entry.spell.rollMode, damageAbilityModifier: entry.spell.damageAbilityModifier,
      spellcastingClass: activeClass,
      spellKind: isPreparedSpell ? "prepared" as const : bookMode ? "spellbook" as const : "known" as const,
      prepared: isPreparedSpell,
      origin: { source: entry.source, entryId: entry.id },
    };
    const nextLevels = character.sheet.spellLevels.map((level, index) =>
      index === levelIndex ? { ...level, spells: [...level.spells, nextSpell] } : level,
    );
    const nextStatistics = character.statistics ? {
      ...character.statistics,
      links: {
        ...character.statistics.links,
        ...(abilityKey ? { [spellId]: { ability: abilityKey, proficient: true, spellListId: listId } } : {}),
      },
    } : character.statistics;
    onChange({
      ...character,
      sheet: {
        ...character.sheet,
        spellLists: existingList ? character.sheet.spellLists : [...character.sheet.spellLists, list],
        spellLevels: nextLevels,
      },
      ...(nextStatistics ? { statistics: nextStatistics } : {}),
    });
  };

  return (
    <Section title="Class spell list" level={3}>
      {casterClasses.length === 0 ? (
        <p className="text-sm text-muted-foreground">Add a spellcasting class to see its available SRD spells here.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-semibold uppercase text-muted-foreground">Class
              <select className="squire-input normal-case text-foreground" value={activeClass} onChange={(event) => setSelectedClass(event.target.value)}>
                {casterClasses.map((cls) => <option key={cls.id} value={cls.name}>{cls.name}</option>)}
              </select>
            </label>
            <TextField label="Find a spell" value={query} onChange={setQuery} />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {preparedMode ? `Prepared spells: ${preparedCount} / ${progress.preparedLimit}. Your full class list remains available; mark the spells you currently have prepared.` : bookMode ? `Prepared from spellbook: ${preparedCount} / ${progress.preparedLimit}. Only spells in your spellbook can be prepared.` : `${results.length} available SRD spells for ${activeClass}. Spells already on your sheet are hidden.`}
          </p>
          <ul className="mt-2 flex max-h-72 flex-col gap-2 overflow-y-auto">
            {results.map((entry) => {
              const tracked = findTrackedSpell(entry);
              const isPreparedSpell = (preparedMode || bookMode) && Number(entry.spell?.level) > 0;
              return (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2">
                  <span className="min-w-0"><strong>{entry.name}</strong><span className="ml-2 text-sm text-muted-foreground">{entry.spell?.level === "0" ? "Cantrip" : "Level " + entry.spell?.level}</span></span>
                  <Button type="button" variant="outline" className="squire-btn h-auto" disabled={Boolean(isPreparedSpell && !tracked?.prepared && preparedCount >= progress.preparedLimit)} onClick={() => addSpell(entry)}>
                    {isPreparedSpell ? tracked?.prepared ? "Prepared" : "Prepare" : "Add spell"}
                  </Button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Section>
  );
}

function DeathRow({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-24 font-semibold">{label}</span>
      {[1, 2, 3].map((n) => (
        <CheckField key={n} label={`${label} ${n}`} visibleLabel={false} checked={value >= n} onChange={(c) => onChange(c ? n : n - 1)} />
      ))}
      <span className="text-muted-foreground">{value} / 3</span>
    </div>
  );
}

function ProfList({ rows, onChange, kind, character, onCharacterChange }: { rows: { key: string; label: string; sub: string; value: string; proficient: boolean }[]; onChange: (key: string, patch: { value: string } | { proficient: boolean }) => void; kind: "skill" | "save"; character?: Character; onCharacterChange?: (c: Character) => void }) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const toggle = (key: string) => setExpanded((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);

  if (kind === "skill") {
    return (
      <ul className="flex flex-col divide-y divide-border">
        {rows.map((r) => {
          const isExpanded = expanded.includes(r.key);
          const skillConfig = character?.statistics?.skills?.[r.key];
          return (
            <li key={r.key} className="py-3">
              <div className="grid grid-cols-[auto_4.5rem_minmax(0,1fr)_auto] items-center gap-2 sm:gap-3">
                <CheckField label={`${r.label} proficient`} visibleLabel={false} checked={r.proficient} onChange={(proficient) => {
                  const stats = character?.statistics;
                  const config = stats?.skills?.[r.key];
                  if (character && stats && onCharacterChange && config?.expertise && !proficient) {
                    onCharacterChange({ ...character, sheet: { ...character.sheet, skills: { ...character.sheet.skills, [r.key]: { value: r.value, proficient } } }, statistics: { ...stats, skills: { ...stats.skills, [r.key]: { ability: config.ability, expertise: false } } } });
                  } else onChange(r.key, { proficient });
                }} />
                <TextField label={`${r.label} bonus`} className="[&>label]:sr-only" commitOnBlur value={r.value} onChange={(value) => onChange(r.key, { value })} />
                <span className="min-w-0 text-base font-semibold">
                  {r.label} <span className="font-normal text-muted-foreground">({r.sub})</span>
                </span>
                <Button type="button" variant="outline" className="squire-btn h-auto px-3" aria-expanded={isExpanded} onClick={() => toggle(r.key)}>
                  {isExpanded ? "Done" : "Edit"}
                </Button>
              </div>
              {character && onCharacterChange && <QuickRollButtons character={character} onChange={onCharacterChange} label={r.label} bonus={Number.parseInt(r.value.replace(/\s/g, ""), 10) || 0} />}
              {isExpanded && character?.statistics && onCharacterChange && (
                <div className="mt-3 border-l-2 border-border pl-3">
                  <Grid>
                    <Choice label={`${r.label} ability`} value={skillConfig?.ability ?? SKILLS.find(k => k.key === r.key)?.ability ?? "str"} options={abilityOptions} onChange={ability => {
                      const stats = character.statistics; if (!stats) return;
                      onCharacterChange({ ...character, statistics: { ...stats, skills: { ...stats.skills, [r.key]: { expertise: stats.skills?.[r.key]?.expertise ?? false, ability: ability as AbilityKey } } } });
                    }} />
                    <Choice label={`${r.label} proficiency`} value={skillConfig?.expertise ? "expertise" : r.proficient ? "proficient" : "none"} options={[{ value: "none", label: "Not proficient" }, { value: "proficient", label: "Proficient" }, { value: "expertise", label: "Expertise" }]} onChange={value => {
                      const stats = character.statistics; if (!stats) return;
                      onCharacterChange({ ...character, sheet: { ...character.sheet, skills: { ...character.sheet.skills, [r.key]: { value: r.value, proficient: value !== "none" } } }, statistics: { ...stats, skills: { ...stats.skills, [r.key]: { ability: stats.skills?.[r.key]?.ability ?? SKILLS.find(k => k.key === r.key)?.ability ?? "str", expertise: value === "expertise" } } } });
                    }} />
                  </Grid>
                  <DerivedControls statKey={`skill:${r.key}`} label={`${r.label} modifier`} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-border">
      {rows.map((r) => (
        <li key={r.key} className="py-2">
          <div className="grid grid-cols-[auto_5rem_minmax(0,1fr)] items-center gap-3">
            <CheckField label={`${r.label} proficient`} visibleLabel={false} checked={r.proficient} onChange={(proficient) => onChange(r.key, { proficient })} />
            <TextField label={`${r.label} modifier`} className="[&>label]:sr-only" commitOnBlur value={r.value} onChange={(value) => onChange(r.key, { value })} />
            <span className="min-w-0 text-lg">{r.label}</span>
          </div>
          {character && onCharacterChange && <QuickRollButtons character={character} onChange={onCharacterChange} label={r.label + " save"} bonus={Number.parseInt(r.value.replace(/\s/g, ""), 10) || 0} />}
          <DerivedControls statKey={`${kind}:${r.key}`} label={`${r.label} modifier`} />
        </li>
      ))}
    </ul>
  );
}

function SpellLevelGroup({ index, level, onChange, onSave, character, onCharacterChange }: { index: number; level: SpellLevel; onChange: (l: SpellLevel) => void; onSave: (a: Action) => void; character: Character; onCharacterChange: (c: Character) => void }) {
  const title = index === 0 ? "Cantrips" : `Level ${index}`;
  const unpreparedBookSpells = level.spells.filter((spell) => spell.spellKind === "spellbook" && !spell.prepared);
  return (
    <Section title={title} level={3} summary={index > 0 ? `${level.current}/${level.max}` : undefined}>
      {unpreparedBookSpells.length > 0 && <p className="mb-3 text-sm text-muted-foreground">{unpreparedBookSpells.length} spell{unpreparedBookSpells.length === 1 ? "" : "s"} in your spellbook not currently prepared. Prepare them in Class spell list before using them in Combat.</p>}
      {index > 0 && (
        <div className="mb-4 grid grid-cols-2 items-end gap-3">
          <TextField label="Available slots" value={level.current} inputMode="numeric" onChange={(current) => onChange({ ...level, current: String(Math.max(0, Math.min(Number(level.max) || 0, Number.parseInt(current, 10) || 0))) })} />
          <p className="mb-2 text-sm text-muted-foreground">Maximum: {level.max} (calculated automatically)</p>
        </div>
      )}
      <ManagedActions spell level={String(index)} actions={level.spells.filter((spell) => spell.spellKind !== "prepared" || spell.prepared).map((spell) => fromSpell(spell, index))}
        renderStatistics={(a) => <ActionStatistics spell character={character} onChange={onCharacterChange} id={a.id} name={a.name} />}
        getDamageAbilityModifier={(a) => {
          if (!a.damageType.toLowerCase().includes("healing") || !a.damageAbilityModifier) return "";
          const link = character.statistics?.links?.[a.id];
          const fallback = ABILITIES.find((ability) => ability.label.toLowerCase() === a.castingAttribute.toLowerCase() || ability.key === a.castingAttribute.toLowerCase())?.key;
          const ability = link?.ability ?? fallback;
          return ability ? character.sheet.abilities[ability]?.mod ?? "" : "";
        }}
        onSave={onSave} onDelete={(id) => onChange({ ...level, spells: level.spells.filter((spell) => spell.id !== id) })} />
    </Section>
  );
}

function PactMagicGroup({ character, onChange }: { character: Character; onChange: (c: Character) => void }) {
  const announce = useAccessibilityAnnouncer();
  const slots = character.sheet.pactSlots ?? { level: "0", max: "0", current: "0" };
  return (
    <Section title={`Pact Magic · Level ${slots.level}`} level={3} summary={`${slots.current}/${slots.max}`}>
      <div className="grid grid-cols-2 items-end gap-3">
        <TextField
          label="Available pact slots"
          value={slots.current}
          inputMode="numeric"
          onChange={(current) => {
            const available = String(Math.max(0, Math.min(Number(slots.max) || 0, Number.parseInt(current, 10) || 0)));
            onChange({
            ...character,
            sheet: {
              ...character.sheet,
              pactSlots: { ...slots, current: available },
            },
          });
            if (available !== slots.current) announce(`Pact Magic: ${available} level ${slots.level} slots available out of ${slots.max}.`);
          }}
        />
        <p className="mb-2 text-sm text-muted-foreground">
          All pact slots are level {slots.level}. They recover on a short or long rest.
        </p>
      </div>
    </Section>
  );
}
