---
tags: [meta]
---

# Vault Guide

How this brain is organized. Read this once, then mostly ignore it.

## Folder structure
- `01-Concept/` — the pitch, the loop, scope boundaries. Rarely changes; if it does, it's a big deal.
- `02-Systems/` — one note per gameplay system (Fishing, Rods, Market, etc). These describe *rules and mechanics*, not implementation.
- `03-Content/` — actual game content: fish species tables, rarity tiers, rod catalog. These grow over time and are meant to be edited as tables.
- `04-Tech/` — architecture, stack choices, data model. Implementation-facing, not player-facing.
- `05-Roadmap/` — what's next, what's out of scope, open questions blocking progress.
- `06-Decisions/` — dated decision log. One file per meaningful decision (a "why did we do it this way" record). Append-only in spirit — don't rewrite history, add a new entry that supersedes an old one and link back.
- `Templates/` — copy these when adding new fish species, systems, or decisions, so structure stays consistent.

## Conventions
- **Linking**: link liberally with `[[Note Name]]`. If a link is red (doesn't exist yet), that's fine — it marks something worth writing later.
- **Status tags**: system/content notes carry a `status` frontmatter field: `idea`, `spec'd`, `in-progress`, `built`, `live`. Update it as things move.
- **Open questions**: don't let unresolved design questions rot inside a system note. Put a `## Open Questions` section at the bottom of the note AND add a one-liner to [[Open-Questions]] linking back.
- **Decisions**: when a non-obvious design or tech choice gets made (and especially if it was debated), log it in `06-Decisions/` using the template. Future-you will not remember why gold sinks were shaped a certain way.
- **No implementation details in Systems notes**: `02-Systems/` describes game rules a designer would care about. Code structure, schema, endpoints belong in `04-Tech/`.

## Suggested (optional) Obsidian plugins
None required — everything here works with plain markdown and core Obsidian. If you want more:
- **Dataview**: could auto-generate tables (e.g. list all fish species by rarity) instead of hand-maintaining `03-Content/Fish-Species.md`. Not set up yet — the content notes use plain markdown tables so the vault works with zero plugins.
- **Templater**: for the `Templates/` folder if you want hotkey-driven note creation.
