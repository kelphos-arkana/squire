import { useState } from "react";
import { Button } from "@/components/ui/button";
import { rollDice } from "@/lib/actions";
import { useAppLanguage } from "@/lib/app-language";
import { useAccessibilityAnnouncer } from "./AccessibilityAnnouncer";

const DICE = [
  { sides: 4, label: "D4" },
  { sides: 6, label: "D6" },
  { sides: 8, label: "D8" },
  { sides: 10, label: "D10" },
  { sides: 12, label: "D12" },
  { sides: 20, label: "D20" },
  { sides: 100, label: "D100" },
  { sides: "Fudge", label: "Fudge" },
] as const;

type DiceBoxResult = {
  label: string;
  faces: (number | string)[];
  total: number;
};

export function DiceBox() {
  const { language } = useAppLanguage();
  const es = language === "es-MX";
  const announce = useAccessibilityAnnouncer();
  const [result, setResult] = useState<DiceBoxResult | null>(null);

  const roll = (die: (typeof DICE)[number], count: number) => {
    if (die.sides === "Fudge") {
      const faces = Array.from({ length: count }, () => {
        const value = Math.floor(Math.random() * 3) - 1;
        return value === -1 ? "−" : value === 1 ? "+" : "0";
      });
      const total = faces.reduce<number>((sum, face) => sum + (face === "+" ? 1 : face === "−" ? -1 : 0), 0);
      setResult({ label: `${count}dF`, faces, total });
      announce(`${count} Fudge ${es ? "dados" : "dice"}. ${es ? "Resultado total" : "Total"}: ${total}.`);
      return;
    }

    const rolled = rollDice(`${count}d${die.sides}`);
    const faces = rolled.dice.flatMap((term) => term.values);
    setResult({ label: `${count}d${die.sides}`, faces, total: rolled.total });
    announce(`${count}d${die.sides}. ${es ? "Resultados" : "Results"}: ${faces.join(", ")}. ${es ? "Total" : "Total"}: ${rolled.total}.`);
  };

  return (
    <section className="flex flex-col gap-4 border-2 border-foreground p-3 sm:p-4" aria-labelledby="dice-box-title">
      <div>
        <h2 id="dice-box-title" className="font-display text-2xl font-bold">{es ? "Caja de dados" : "Dice box"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {es ? "Elige cuántos dados quieres lanzar. Toca un número para tirar inmediatamente." : "Choose how many dice to roll. Tap a number to roll immediately."}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[19rem] border-collapse text-center">
          <thead>
            <tr>
              <th scope="col" className="border-b-2 border-foreground p-2 text-left text-sm">{es ? "Dado" : "Die"}</th>
              {[1, 2, 3, 4, 5, 6].map((count) => (
                <th key={count} scope="col" className="border-b-2 border-foreground p-1 text-sm">{count}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DICE.map((die) => (
              <tr key={die.label}>
                <th scope="row" className="border-b border-border p-2 text-left font-semibold">{die.label}</th>
                {[1, 2, 3, 4, 5, 6].map((count) => (
                  <td key={count} className="border-b border-l border-border p-1">
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-10 min-w-9 rounded-none px-2 text-base font-semibold tabular-nums hover:bg-accent focus-visible:ring-2"
                      aria-label={es ? `Lanzar ${count} ${die.label}` : `Roll ${count} ${die.label}`}
                      onClick={() => roll(die, count)}
                    >
                      {count}
                    </Button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="min-h-32 border-2 border-dashed border-border p-3" aria-live="polite" aria-atomic="true">
        {result ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xl font-bold">{result.label}</h3>
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{es ? "Resultado" : "Result"}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {result.faces.map((face, index) => (
                <span key={index} className="flex size-11 items-center justify-center border-2 border-foreground text-lg font-bold tabular-nums">{face}</span>
              ))}
            </div>
            <p className="flex items-baseline justify-between border-t border-border pt-2">
              <span className="font-semibold">{es ? "Total" : "Total"}</span>
              <strong className="font-display text-3xl tabular-nums">{result.total}</strong>
            </p>
          </div>
        ) : (
          <p className="flex min-h-24 items-center justify-center text-center text-sm text-muted-foreground">
            {es ? "Los resultados aparecerán aquí." : "Roll results will appear here."}
          </p>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {es ? "Las tiradas son independientes: no aplican modificadores ni cambian los datos del personaje." : "Rolls are standalone: no modifiers are applied and character data is not changed."}
      </p>
    </section>
  );
}
