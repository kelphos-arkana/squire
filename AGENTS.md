<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Squire rules
- Character data lives in browser localStorage via `src/lib/character.ts` store — spec asked for simple persistence without external services.
- Character = generic envelope (`system`, identity, classes[]) + per-system `sheet`; add RPG systems by extending `GameSystemId` — don't hardwire D&D 5e elsewhere.
- Sheet values stay free-text; D&D derived statistics are synchronized through `src/lib/statistics.ts`, with stable-ID metadata, protected manual overrides and explicit configuration for effects. Legacy nonempty values initialize as manual to preserve player data.
- The character store protects edits from older editors too; unresolved source-change decisions persist until the sheet presents them, so selector edits cannot silently reset overrides.
- Collapsible sections use `components/squire/Section.tsx` (whole heading row is one button with arrows both sides) — single focus stop, big target.

- Combat and spell editors hold local drafts until explicit save, then upsert by ID through the existing character store; this prevents duplicate edits and keeps characters isolated.
- Action mechanics and legacy adapters live in `src/lib/actions.ts`; optional fields preserve older saved sheets without migrating unrelated character data.
- Execute dice only from confirmation-button handlers using the dice-roller library; attack and damage results stay separate and never adjudicate hits or target saves.
- Primary-choice assignment (race, subrace, class, subclass, background) is derived from each character via `assignments()` in `src/lib/catalog.ts`, never stored in the catalog — keeps catalogs global and state per character.
