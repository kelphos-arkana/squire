import { useState } from "react";
import { Dices, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { needsAttack, needsSave, rollDice, type Action, type DiceResult } from "@/lib/actions";

export function ActionDialog({
  action,
  spell,
  onClose,
}: {
  action: Action;
  spell: boolean;
  onClose: () => void;
}) {
  const [attack, setAttack] = useState<DiceResult | null>(null);
  const [damage, setDamage] = useState<DiceResult | null>(null);
  const [error, setError] = useState("");
  const attackRequired = needsAttack(action);
  const hasDamage = !!action.damage.trim();
  const execute = (kind: "attack" | "damage") => {
    setError("");
    try {
      if (kind === "attack")
        setAttack(rollDice(action.attackDie, [action.bonus, action.attackModifier]));
      else setDamage(rollDice(action.damage, [action.damageModifier]));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to roll these dice.");
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[85dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-none border-2 border-foreground p-4 sm:p-6 [&>button:last-child]:size-11 [&>button:last-child]:right-1 [&>button:last-child]:top-1">
        <DialogTitle className="pr-10 font-display text-2xl tracking-normal break-words">
          {action.name || (spell ? "Spell" : "Combat action")}
        </DialogTitle>
        <DialogDescription className="text-base">
          {attackRequired
            ? "Roll confirms only the attack dice. Damage is rolled separately; you decide whether the attack hits."
            : hasDamage
              ? "Roll Damage confirms only the damage dice. No target saving throw will be rolled."
              : "No dice roll is configured for this action."}
        </DialogDescription>
        <div className="flex flex-col gap-3 break-words">
          {spell && (
            <p>
              <strong>Spell level:</strong> {action.level || "—"}
              {action.castingAttribute && (
                <>
                  <br />
                  <strong>Casting attribute:</strong> {action.castingAttribute}
                </>
              )}
            </p>
          )}
          {needsSave(action) && (
            <div className="border-2 border-foreground p-3">
              <p>
                <strong>Target saving throw:</strong> {action.saveAbility || "Not specified"}
              </p>
              <p>
                <strong>Save DC:</strong> {action.saveDC || "Not specified"}
              </p>
              <p>The target makes this saving throw.</p>
            </div>
          )}
          {action.effects && (
            <p className="whitespace-pre-wrap">
              <strong>Effects / notes:</strong> {action.effects}
            </p>
          )}
          {attackRequired && (
            <div className="flex flex-col gap-2">
              <p>
                <strong>{spell ? "Spell attack" : "Attack"} dice:</strong>{" "}
                {action.attackDie || "Not specified"}
              </p>
              <p>
                <strong>{spell ? "Spell attack bonus" : "Attack bonus"}:</strong>{" "}
                {action.bonus || "0"}
              </p>
              {action.attackModifier && (
                <p>
                  <strong>Additional attack modifier:</strong> {action.attackModifier}
                </p>
              )}
              {attack && (
                <Result
                  result={attack}
                  damage={false}
                  damageType=""
                  bonus={action.bonus}
                  extra={action.attackModifier}
                  spell={spell}
                />
              )}
              <Button
                className="squire-btn squire-btn-primary h-auto whitespace-normal"
                onClick={() => execute("attack")}
              >
                <Dices aria-hidden />
                {attack ? "Roll Again" : "Roll"}
              </Button>
            </div>
          )}
          {hasDamage && (
            <div className="flex flex-col gap-2">
              <p>
                <strong>Damage dice:</strong> {action.damage}
                {action.damageType && ` (${action.damageType})`}
              </p>
              <p>
                <strong>Additional damage modifier:</strong> {action.damageModifier || "0"}
              </p>
              {damage && (
                <Result
                  result={damage}
                  damage
                  damageType={action.damageType}
                  bonus=""
                  extra=""
                  spell={spell}
                />
              )}
              {(!attackRequired || attack) && (
                <>
                  <p>
                    Confirm a separate damage roll: {action.damage}
                    {action.damageModifier && `; modifier ${action.damageModifier}`}.
                  </p>
                  <Button
                    className="squire-btn squire-btn-primary h-auto whitespace-normal"
                    onClick={() => execute("damage")}
                  >
                    <Dices aria-hidden />
                    {damage ? "Roll Damage Again" : "Roll Damage"}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
        {error && (
          <p role="alert" className="font-semibold">
            {error}
          </p>
        )}
        <Button variant="outline" className="squire-btn h-auto" onClick={onClose}>
          <X aria-hidden />
          Cancel
        </Button>
      </DialogContent>
    </Dialog>
  );
}
function Result({
  result,
  damage,
  damageType,
  bonus,
  extra,
  spell,
}: {
  result: DiceResult;
  damage: boolean;
  damageType: string;
  bonus: string;
  extra: string;
  spell: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="border-2 border-foreground bg-card p-3"
    >
      <h3 className="font-display text-xl font-semibold">
        {damage ? "Damage result" : "Attack result"}
      </h3>
      {result.dice.map((die, i) => (
        <p key={i}>
          <strong>{die.notation}:</strong> {die.values.join(" + ")}
        </p>
      ))}
      {!damage && (
        <>
          <p>
            {spell ? "Spell attack bonus" : "Attack bonus"}: {bonus || "0"}
          </p>
          {extra && <p>Additional attack modifier: {extra}</p>}
        </>
      )}
      <p>
        {damage ? "Modifier" : "Combined modifiers"}: {result.modifier >= 0 ? "+" : ""}
        {result.modifier}
      </p>
      <p className="mt-2 text-2xl font-bold">
        {damage ? "Total damage" : "Total"}: {result.total}
        {damage && damageType ? ` ${damageType} damage` : ""}
      </p>
    </div>
  );
}
