import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { ConnectedSheet } from "@/components/squire/ConnectedSheet";
import { VoiceButton } from "@/components/squire/VoiceButton";
import { DiceBox } from "@/components/squire/DiceBox";
import { useAppLanguage } from "@/lib/app-language";
import { characterStore, useCharacters } from "@/lib/character";

export const Route = createFileRoute("/character/$id")({
  head: () => ({
    meta: [
      { title: "Character sheet — Squire" },
      { name: "robots", content: "noindex" },
      {
        name: "description",
        content:
          "Manage your Squire character sheet, saved combat actions, spells, and confirmed dice rolls.",
      },
      { property: "og:title", content: "Character sheet — Squire" },
      {
        property: "og:description",
        content: "Your editable tabletop character sheet with saved combat actions and spells.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SheetPage,
});

function SheetPage() {
  const { id } = Route.useParams();
  const [activeTab, setActiveTab] = useState<"sheet" | "dice">("sheet");
  const { language } = useAppLanguage();
  const es = language === "es-MX";
  const characters = useCharacters();
  if (characters === null) return null;
  const c = characters.find((x) => x.id === id);
  return (
    <div className="mx-auto w-full max-w-2xl px-3 pt-4">
      <Link to="/" className="squire-btn mb-4">
        <ArrowLeft aria-hidden className="size-5" /> All characters
      </Link>
      {!c ? (
        <p className="border-2 border-foreground p-6 text-lg">
          This character doesn't exist anymore.
        </p>
      ) : (
        <>
          <header className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] border-2 border-foreground">
            <h1 className="min-w-0 truncate px-4 py-3 font-display text-3xl font-bold">{c.name}</h1>
            <p className="flex items-center border-l-2 border-foreground px-4 font-display text-2xl">
              Level {c.level || "—"}
            </p>
          </header>
          <div className="mb-3 grid grid-cols-2 border-2 border-foreground" role="group" aria-label={es ? "Herramientas del personaje" : "Character tools"}>
            <button
              type="button"
              className={`min-h-12 px-3 font-semibold ${activeTab === "sheet" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
              aria-pressed={activeTab === "sheet"}
              onClick={() => setActiveTab("sheet")}
            >
              {es ? "Hoja de personaje" : "Character sheet"}
            </button>
            <button
              type="button"
              className={`min-h-12 border-l-2 border-foreground px-3 font-semibold ${activeTab === "dice" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
              aria-pressed={activeTab === "dice"}
              onClick={() => setActiveTab("dice")}
            >
              {es ? "Caja de dados" : "Dice box"}
            </button>
          </div>
          {activeTab === "sheet" ? <ConnectedSheet key={c.id} character={c} onChange={characterStore.upsert} /> : <DiceBox />}
          <VoiceButton character={c} onChange={characterStore.upsert} />
        </>
      )}
    </div>
  );
}
