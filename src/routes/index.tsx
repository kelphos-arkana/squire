import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Download, Mic, Pencil, Plus, Trash2, Upload, UserRound } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CharacterForm, type CharacterFormValues } from "@/components/squire/CharacterForm";
import { InitialSetupForm } from "@/components/squire/InitialSetupForm";
import { VoiceCharacterCreation, type VoiceCreationDraft } from "@/components/squire/VoiceCharacterCreation";
import { characterStore, classLabel, newCharacter, systemLabel, useCharacters, type Character } from "@/lib/character";
import { createCharacterBackup, getCharactersToImport, parseCharacterBackup } from "@/lib/character-backup";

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
  const [deleteModeArmed, setDeleteModeArmed] = useState(false);
  const [backupMessage, setBackupMessage] = useState("");
  const importInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const handler = (event: Event) => setDeleteModeArmed((event as CustomEvent<boolean>).detail);
    window.addEventListener("squire:delete-mode", handler);
    return () => window.removeEventListener("squire:delete-mode", handler);
  }, []);
  const activeCharacters = (characters ?? []).filter((c) => !c.dead);
  const deadCharacters = (characters ?? []).filter((c) => c.dead);


  const requestDelete = (character: Character) => {
    if (document.documentElement.dataset.confirmDestructive === "false") {
      characterStore.remove(character.id);
      return;
    }
    setToDelete(character);
  };

  const downloadBackup = (selected: Character[], filename: string) => {
    const backup = createCharacterBackup(selected);
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importBackup = async (file?: File) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const incoming = parseCharacterBackup(parsed);
      const result = getCharactersToImport(incoming, characters ?? []);
      if (result.characters.length === 0) {
        setBackupMessage(`No characters imported. ${result.skipped} already existed.`);
      } else {
        result.characters.forEach((character) => characterStore.upsert(character));
        setBackupMessage(`Imported ${result.characters.length} character(s). ${result.skipped} already existed and were skipped.`);
      }
    } catch (error) {
      setBackupMessage(error instanceof Error ? error.message : "The backup could not be read. No characters were changed.");
    } finally {
      if (importInputRef.current) importInputRef.current.value = "";
    }
  };

  const submit = (v: CharacterFormValues) => {
    if (formFor === "new") characterStore.upsert(newCharacter(v));
    else if (formFor) characterStore.upsert({ ...formFor, name: v.name, image: v.image });
    setFormFor(null);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-6">
      <header className="flex flex-wrap items-center justify-between gap-3"><span className="squire-wordmark">Squire</span><div className="flex flex-wrap gap-2"><button className="squire-btn justify-center" disabled={!characters || characters.length === 0} onClick={() => downloadBackup(characters ?? [], "squire-backup.json")}><Download aria-hidden className="size-4" /> Export all</button><button className="squire-btn justify-center" onClick={() => importInputRef.current?.click()}><Upload aria-hidden className="size-4" /> Import backup</button><input ref={importInputRef} type="file" accept=".json,application/json" className="sr-only" aria-label="Choose Squire backup file" onChange={(event) => void importBackup(event.target.files?.[0])} /></div></header>
      {backupMessage && <p className="mt-3 rounded border-2 border-foreground p-3 text-sm" role="status">{backupMessage}</p>}
      <h1 className="mt-8 text-center font-display text-4xl font-bold sm:text-5xl">Who are you today?</h1>

      {characters === null ? null : activeCharacters.length === 0 ? (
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
          {activeCharacters.map((c) => (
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
                <button className="squire-btn justify-center" onClick={() => characterStore.setDead(c.id, true)}>Mark dead<span className="sr-only"> {c.name}</span></button>
                <button className="squire-btn justify-center" onClick={() => downloadBackup([c], `squire-${c.name.trim().replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}.json`)}><Download aria-hidden className="size-4" /> Export<span className="sr-only"> {c.name}</span></button>
                <button className="squire-btn squire-btn-danger justify-center" disabled={!deleteModeArmed} aria-disabled={!deleteModeArmed} onClick={() => requestDelete(c)}><Trash2 aria-hidden className="size-4" /> Delete<span className="sr-only"> {c.name}</span></button>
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

      {deadCharacters.length > 0 && <section className="mt-10 border-t-2 border-foreground pt-5" aria-labelledby="graveyard-title">
        <h2 id="graveyard-title" className="font-display text-2xl font-bold">Character graveyard</h2>
        <p className="mt-1 text-sm text-muted-foreground">Characters marked as dead are kept here. You can still open their sheets or bring them back.</p>
        <ul className="mt-4 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:grid-cols-3">
          {deadCharacters.map((c) => <li key={c.id} className="squire-card flex flex-col">
            <Link to="/character/$id" params={{ id: c.id }} className="flex flex-col hover:bg-accent">
              <span className="border-b-2 border-foreground px-3 py-2 text-center font-display text-xl font-semibold">{c.name}</span>
              <span className="px-3 py-2">Dead · Level {c.level || "—"} · {classLabel(c)}</span>
            </Link>
            <button className="squire-btn m-2 justify-center" onClick={() => characterStore.setDead(c.id, false)}>Restore character</button>
            <button className="squire-btn mx-2 justify-center" onClick={() => downloadBackup([c], `squire-${c.name.trim().replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}.json`)}><Download aria-hidden className="size-4" /> Export character</button>
            <button className="squire-btn squire-btn-danger mx-2 mb-2 justify-center" disabled={!deleteModeArmed} onClick={() => requestDelete(c)}>Delete permanently</button>
          </li>)}
        </ul>
      </section>}

      {formFor && (
        <CharacterForm key={formFor === "new" ? "new" : formFor.id} open onOpenChange={(o) => !o && setFormFor(null)} initial={formFor === "new" ? undefined : formFor} onSubmit={submit} />
      )}
      {voiceCreationOpen && (
        <VoiceCharacterCreation open onOpenChange={setVoiceCreationOpen} onComplete={(draft) => { setVoiceDraft(draft); setVoiceCreationOpen(false); setSetupFor(true); }} />
      )}
      {setupFor && (
        <InitialSetupForm key={voiceDraft ? "voice-prefilled" : "manual"} open onOpenChange={(o) => { if (!o) { setSetupFor(false); setVoiceDraft(undefined); } }} initialValues={voiceDraft} onSubmit={(c) => { characterStore.upsert(c); setSetupFor(false); setVoiceDraft(undefined); }} />
      )}
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className="rounded-none border-2 border-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl">Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>This character will be permanently deleted and cannot be recovered. Are you sure?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="squire-btn">Keep character</AlertDialogCancel>
            <AlertDialogAction className="squire-btn squire-btn-danger" onClick={() => { if (toDelete) characterStore.remove(toDelete.id); setToDelete(null); setDeleteModeArmed(false); window.dispatchEvent(new CustomEvent("squire:delete-mode", { detail: false })); }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
