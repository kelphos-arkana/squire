import { useId, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { blankAction, needsAttack, needsSave, type Action, type RollMode } from "@/lib/actions";
import { Grid, TextField } from "./fields";
import { ActionDialog } from "./ActionDialog";

export function ManagedActions({
  actions,
  spell = false,
  level = "0",
  onSave,
  onDelete,
  renderStatistics,
  getDamageAbilityModifier,
  canAttack,
  onAttackRoll,
  getAttackBonus,
  getDamageBonus,
  shouldRerollGreatWeaponDamage,
}: {
  actions: Action[];
  spell?: boolean;
  level?: string;
  onSave: (action: Action) => void;
  onDelete: (id: string) => void;
  renderStatistics?: (action: Action) => ReactNode;
  getDamageAbilityModifier?: (action: Action) => string;
  canAttack?: (action: Action) => string | null;
  onAttackRoll?: (action: Action) => void;
  getAttackBonus?: (action: Action) => number;
  getDamageBonus?: (action: Action) => number;
  shouldRerollGreatWeaponDamage?: (action: Action) => boolean;
}) {
  const [draft, setDraft] = useState<Action | null>(null);
  const [selected, setSelected] = useState<Action | null>(null);
  const [deleting, setDeleting] = useState<Action | null>(null);
  const [notice, setNotice] = useState("");
  const [expandedControls, setExpandedControls] = useState<string[]>([]);
  const noun = spell ? "Spell" : "Attack";
  return (
    <div className="flex flex-col gap-3">
      {actions.length === 0 && <p className="text-muted-foreground">Nothing here yet.</p>}
      <ul className="flex flex-col gap-3">
        {actions.map((a, index) => (
          <li key={a.id} className="border border-foreground p-3">
            {spell ? (
              <>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    className="squire-btn h-auto min-w-0 flex-1 justify-start whitespace-normal text-left break-words"
                    onClick={() => setSelected(a)}
                  >
                    {a.name || "Unnamed spell"}
                  </Button>
                  <Button
                    variant="outline"
                    className="squire-btn h-auto shrink-0"
                    aria-expanded={expandedControls.includes(a.id)}
                    aria-label={`${expandedControls.includes(a.id) ? "Hide" : "Show"} controls for ${a.name || noun}`}
                    onClick={() => {
                      const isOpen = expandedControls.includes(a.id);
                      setExpandedControls((current) => isOpen ? current.filter((id) => id !== a.id) : [a.id]);
                      if (!isOpen) { setDraft({ ...a }); setNotice(""); }
                      else if (draft?.id === a.id) setDraft(null);
                    }}
                  >
                    <Pencil aria-hidden />
                    {expandedControls.includes(a.id) ? "Done" : "Edit"}
                    {expandedControls.includes(a.id) ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
                  </Button>
                </div>
                {a.damage.trim() && <p className="mt-2 text-sm text-muted-foreground">Damage: {a.damage}{a.damageType ? ` ${a.damageType}` : ""}</p>}
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  className="squire-btn h-auto w-full justify-start whitespace-normal text-left break-words"
                  onClick={() => setSelected(a)}
                >
                  <span className="mr-2 inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-current text-sm font-bold" aria-label={`Attack number ${index + 1}`}>{index + 1}</span>
                  {a.name || "Unnamed attack"}
                </Button>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {a.damage.trim() && <span className="mr-auto text-sm text-muted-foreground">Damage: {a.damage}{a.damageType ? ` ${a.damageType}` : ""}</span>}
                  <Button
                    variant="outline"
                    className="squire-btn h-auto"
                    aria-expanded={expandedControls.includes(a.id)}
                    aria-label={`${expandedControls.includes(a.id) ? "Hide" : "Show"} controls for ${a.name || noun}`}
                    onClick={() => {
                      const isOpen = expandedControls.includes(a.id);
                      setExpandedControls((current) => isOpen ? current.filter((id) => id !== a.id) : [a.id]);
                      if (!isOpen) { setDraft({ ...a }); setNotice(""); }
                      else if (draft?.id === a.id) setDraft(null);
                    }}
                  >
                    <Pencil aria-hidden />
                    {expandedControls.includes(a.id) ? "Done" : "Edit"}
                    {expandedControls.includes(a.id) ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
                  </Button>
                </div>
              </>
            )}
            {expandedControls.includes(a.id) && (
              <div className="mt-3 border-t border-border pt-3">
                <Button
                  variant="outline"
                  className="squire-btn h-auto"
                  aria-label={`Delete ${a.name || noun}`}
                  onClick={() => setDeleting(a)}
                >
                  <Trash2 aria-hidden />
                  Delete
                </Button>
                {renderStatistics?.(a)}
              </div>
            )}
          </li>
        ))}
      </ul>
      {!draft && (
        <Button
          variant="outline"
          className="squire-btn h-auto self-start whitespace-normal"
          onClick={() => {
            setDraft(blankAction(spell, level));
            setNotice("");
          }}
        >
          <Plus aria-hidden />
          {spell ? (level === "0" ? "Add cantrip" : "Add spell") : "Add attack or ability"}
        </Button>
      )}
      {draft && (
        <ActionEditor
          key={draft.id}
          initial={draft}
          spell={spell}
          onCancel={() => { setDraft(null); setExpandedControls((current) => current.filter((id) => id !== draft.id)); }}
          onSave={(a) => {
            onSave(a);
            setDraft(null);
            setExpandedControls((current) => current.filter((id) => id !== a.id));
            setNotice(`${noun} saved.`);
          }}
        />
      )}
      <p role="status" aria-live="polite">
        {notice}
      </p>
      {selected && (
        <ActionDialog action={selected} spell={spell} damageAbilityModifier={getDamageAbilityModifier?.(selected) ?? ""} attackBonus={getAttackBonus?.(selected) ?? 0} damageBonus={getDamageBonus?.(selected) ?? 0} rerollDamageOnesAndTwos={shouldRerollGreatWeaponDamage?.(selected) ?? false} canAttack={() => canAttack?.(selected) ?? null} onAttackRoll={() => onAttackRoll?.(selected)} onClose={() => setSelected(null)} />
      )}
      {deleting && (
        <Dialog
          open
          onOpenChange={(o) => {
            if (!o) setDeleting(null);
          }}
        >
          <DialogContent className="w-[calc(100%-1.5rem)] rounded-none border-2 border-foreground [&>button:last-child]:size-11 [&>button:last-child]:right-1 [&>button:last-child]:top-1">
            <DialogTitle className="pr-10 font-display text-2xl tracking-normal break-words">
              Delete {deleting.name || noun}?
            </DialogTitle>
            <DialogDescription>
              This removes the saved {noun.toLowerCase()} from this character.
            </DialogDescription>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="squire-btn h-auto"
                onClick={() => setDeleting(null)}
              >
                Cancel
              </Button>
              <Button
                className="squire-btn squire-btn-danger h-auto"
                onClick={() => {
                  onDelete(deleting.id);
                  setDeleting(null);
                  if (draft?.id === deleting.id) setDraft(null);
                  setExpandedControls((current) => current.filter((id) => id !== deleting.id));
                  setNotice(`${noun} deleted.`);
                }}
              >
                Delete
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
function ActionEditor({
  initial,
  spell,
  onSave,
  onCancel,
}: {
  initial: Action;
  spell: boolean;
  onSave: (a: Action) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const id = useId();
  const field = (key: Exclude<keyof Action, "rollMode" | "offhandAttack" | "sourceItemId">, label: string, multiline = false) => (
    <TextField
      label={label}
      value={draft[key]}
      multiline={multiline}
      onChange={(value) => setDraft({ ...draft, [key]: value })}
    />
  );
  return (
    <form
      className="flex flex-col gap-4 border border-foreground p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
    >
      <h3 className="font-display text-xl font-semibold">
        {spell ? "Spell" : "Attack / combat action"}
      </h3>
      <Grid>
        {field("name", spell ? "Spell name" : "Attack name")}
        {spell && (
          <>
            {field("level", "Spell level")}
            {field("castingAttribute", "Casting attribute")}
          </>
        )}
      </Grid>
      {!spell && <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={draft.offhandAttack === true} onChange={(event) => setDraft({ ...draft, offhandAttack: event.target.checked })} />
        This is an off-hand attack
      </label>}
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-semibold uppercase text-muted-foreground">
          Roll requirements
        </label>
        <select
          id={id}
          className="squire-input"
          value={draft.rollMode}
          onChange={(e) => setDraft({ ...draft, rollMode: e.target.value as RollMode })}
        >
          <option value="attack">Attack roll</option>
          <option value="save">Saving throw</option>
          <option value="both">Attack roll and saving throw</option>
          <option value="neither">Neither</option>
        </select>
      </div>
      {needsAttack(draft) && (
        <Grid>
          {field("attackDie", "Attack die")}
          {field("bonus", spell ? "Spell attack bonus" : "Attack bonus")}
          {field("attackModifier", "Additional attack modifier")}
        </Grid>
      )}
      {needsSave(draft) && (
        <Grid>
          {field("saveAbility", "Saving throw ability")}
          {field("saveDC", "Saving throw DC")}
        </Grid>
      )}
      <Grid>
        {field("damage", "Damage dice")}
        {field("damageType", "Damage type")}
        {field("damageModifier", "Additional damage modifier")}
      </Grid>
      {field("effects", "Additional effects and notes", true)}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="squire-btn squire-btn-primary h-auto whitespace-normal">
          <Save aria-hidden />
          Save {spell ? "Spell" : "Attack"}
        </Button>
        <Button type="button" variant="outline" className="squire-btn h-auto" onClick={onCancel}>
          <X aria-hidden />
          Cancel
        </Button>
      </div>
    </form>
  );
}
