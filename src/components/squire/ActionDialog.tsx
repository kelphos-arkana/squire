import { useState } from "react";
import { Dices, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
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
      if (kind === "attack") {
        setAttack(rollDice(action.attackDie, [action.bonus, action.attackModifier]));
        setDamage(null);
      } else {
        setDamage(rollDice(action.damage, [action.damageModifier]));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to roll these dice.");
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[85dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-none border-2 border-foreground p-4 sm:p-6 [&>button:last-child]:size-11 [&>button:last-child]:right-1 [&>button:last-child]:top-1">
        <DialogTitle className="pr-10 text-center font-display text-2xl tracking-normal break-words">
          {action.name || (spell ? "Spell" : "Combat action")}
        </DialogTitle>

        {(needsSave(action) || action.effects) && (
          <div className="flex flex-col gap-2 text-sm">
            {needsSave(action) && (
              <p>
                <strong>Saving throw:</strong> {action.saveAbility || "Not specified"} · <strong>DC:</strong> {action.saveDC || "—"}
              </p>
            )}
            {action.effects && <p className="whitespace-pre-wrap">{action.effects}</p>}
          </div>
        )}

        {attackRequired && (
          <section className="flex flex-col items-center gap-4 py-2">
            {attack && <AttackResult result={attack} />}
            <Button
              className="squire-btn squire-btn-primary h-auto min-h-14 w-full whitespace-normal text-lg"
              onClick={() => execute("attack")}
            >
              <Dices aria-hidden />
              {attack ? "Roll for attack" : "Attack roll"}
            </Button>
          </section>
        )}

        {hasDamage && (!attackRequired || attack) && (
          <section className="flex flex-col items-center gap-3 border-t border-border pt-4">
            {damage && <DamageResult result={damage} damageType={action.damageType} />}
            <Button
              className="squire-btn squire-btn-primary h-auto min-h-14 w-full whitespace-normal text-lg"
              onClick={() => execute("damage")}
            >
              <Dices aria-hidden />
              {damage ? "Roll for damage" : "Roll for damage"}
            </Button>
          </section>
        )}

        {error && <p role="alert" className="font-semibold">{error}</p>}
        <Button variant="outline" className="squire-btn h-auto w-full" onClick={onClose}>
          <X aria-hidden />
          Close
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function AttackResult({ result }: { result: DiceResult }) {
  const dieValues = result.dice.flatMap((die) => die.values);
  const faceValue = dieValues.length === 1 ? dieValues[0] : dieValues.reduce((sum, value) => sum + value, 0);

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="flex w-full flex-col items-center gap-3 py-2">
      <div className="flex size-36 items-center justify-center rounded-full border-4 border-foreground bg-card">
        <span className="font-display text-6xl font-bold tabular-nums">{faceValue}</span>
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Total</p>
        <p className="font-display text-4xl font-bold tabular-nums">{result.total}</p>
      </div>
    </div>
  );
}

function DamageResult({ result, damageType }: { result: DiceResult; damageType: string }) {
  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="w-full py-2 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Damage</p>
      <p className="font-display text-4xl font-bold tabular-nums">
        {result.total}{damageType ? ` ${damageType}` : ""}
      </p>
    </div>
  );
}
