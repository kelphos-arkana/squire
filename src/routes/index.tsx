import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Mic, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CharacterForm, type CharacterFormValues } from "@/components/squire/CharacterForm";
import { InitialSetupForm } from "@/components/squire/InitialSetupForm";
import { VoiceCharacterCreation, type VoiceCreationDraft } from "@/components/squire/VoiceCharacterCreation";
import { characterStore, classLabel, newCharacter, systemLabel, useCharacters, type Character } from "@/lib/character";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Squire — Who are you today?" }, { name: "description", content: "Choose or create your tabletop RPG character." }, { property: "og:title", content: "Squire — Who are you today?" }, { property: "og:description", content: "Choose your character and open an accessible, editable tabletop RPG sheet." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Index,
});

function Index() {
  const characters = useCharacters();
  const [formFor, setFormFor] = useState<Character | "new" | null>(null);
  const [setupFor, setSetupFor] = useState(false);
  const [voiceCreationOpen, setVoiceCreationOpen] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState<VoiceCreationDraft | undefined>();
  const [toDelete, setToDelete] = useState<Character | null>(null);

  const submit = (v: CharacterFormValues) => {
    if (formFor === "new") characterStore.upsert(newCharacter(v));
    else if (formFor) characterStore.upsert({ ...formFor, name: v.name, image: v.image });
    setFormFor(null);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-6">
      <header><span className="squire-wordmark">Squire</span></header>
      <h1 className="mt-8 text-center font-display text-4xl font-bold sm:text-5xl">Who are you today?</h1>

      {characters === null ? null : characters.length === 0 ? (
        <div className="mx-auto mt-10 max-w-md border-2 border-foreground p-6 text-center">
          <p className="text-lg">You don't have any characters yet.</p>
          <div className="mt-4 flex flex-col gap-3">
            <button className="squire-btn squire-btn-primary justify-center" onClick={() => { setVoiceDraft(undefined); setVoiceCreationOpen(true); }}>
              <Plus aria-hidden className="size-5" /> Create new character with voice
            </button>
            <button className="squire-btn justify-center" onClick={() => { setVoiceDraft(undefined); setSetupFor(true); }}>Create character manually</button>
          </div>
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-6 min-[420px]:grid-cols-2 md:grid-cols-3">
          {characters.map((c) => (
            <li key={c.id} className="flex flex-col gap-2">
              <Link to="/character/$id" params={{ id: c.id }} className="squire-card flex flex-col hover:bg-accent">
                <span className="border-b-2 border-foreground px-3 py-2 text-center font-display text-xl font-semibold">{c.name}</span>
                <span className="flex aspect-square items-center justify-center overflow-hidden border-b-2 border-foreground">
                  {c.image ? <img src={c.image} alt="" className="size-full object-cover" /> : <UserRound aria-hidden className="size-16 text-muted-foreground" />}
                </span>
                <span className="flex flex-col px-3 py-2 text-lg leading-snug">
                  <span>Level {c.level || "—"}</span>
                  <span>{classLabel(c)}</span>
                  <span>{systemLabel(c.system)}</span>
                </span>
              </Link>
              <div className="grid grid-cols-2 gap-2">
                <button className="squire-btn justify-center" onClick={() => setFormFor(c)}><Pencil aria-hidden className="size-4" /> Edit<span className="sr-only"> {c.name}</span></button>
                <button className="squire-btn justify-center" onClick={() => setToDelete(c)}><Trash2 aria-hidden className="size-4" /> Delete<span className="sr-only"> {c.name}</span></button>
              </div>
            </li>
          ))}
          <li className="grid grid-cols-1 gap-3">
            <button onClick={() => { setVoiceDraft(undefined); setVoiceCreationOpen(true); }} className="squire-card flex aspect-[3/2] w-full flex-col items-start justify-between p-4 text-left hover:bg-accent">
              <span className="font-display text-2xl font-semibold leading-tight">New character<br /><span className="text-base">Create with voice</span></span>
              <Mic aria-hidden className="size-12 self-center" strokeWidth={1.5} />
              <span />
            </button>
            <button onClick={() => { setVoiceDraft(undefined); setSetupFor(true); }} className="squire-card flex aspect-[3/2] w-full flex-col items-start justify-between p-4 text-left hover:bg-accent">
              <span className="font-display text-2xl font-semibold leading-tight">New character<br /><span className="text-base">Create manually</span></span>
              <Pencil aria-hidden className="size-12 self-center" strokeWidth={1.5} />
              <span />
            </button>
          </li>
        </ul>
      )}

      {formFor && (
        <CharacterForm key={formFor === "new" ? "new" : formFor.id} open onOpenChange={(o) => !o && setFormFor(null)} initial={formFor === "new" ? undefined : formFor} onSubmit={submit} />
      )}
      {voiceCreationOpen && (
        <VoiceCharacterCreation open onOpenChange={setVoiceCreationOpen} onComplete={(draft) => { setVoiceDraft(draft); setVoiceCreationOpen(false); setSetupFor(true); }} />
      )}
      {setupFor && (
        <InitialSetupForm key={voiceDraft ? "voice-prefilled" : "manual"} open autoSubmit={!!voiceDraft} onOpenChange={(o) => { if (!o) { setSetupFor(false); setVoiceDraft(undefined); } }} initialValues={voiceDraft} onSubmit={(c) => { characterStore.upsert(c); setSetupFor(false); setVoiceDraft(undefined); }} />
      )}
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className="rounded-none border-2 border-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl">Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>This removes the character sheet permanently.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="squire-btn">Keep</AlertDialogCancel>
            <AlertDialogAction className="squire-btn squire-btn-danger" onClick={() => { if (toDelete) characterStore.remove(toDelete.id); setToDelete(null); }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
