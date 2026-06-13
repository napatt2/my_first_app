# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running the app

No build step or server required. Open `index.html` directly in a browser. All state is persisted to `localStorage` — clear it via DevTools → Application → Local Storage to reset.

## Architecture

Single-page vanilla JS app with no dependencies beyond Google Fonts. Three files, each with one responsibility:

| File | Role |
|------|------|
| `index.html` | Structure: two tab panes (`#today-tab`, `#calendar-tab`) inside `.app-wrapper` |
| `style.css` | All styles including `.color-0`–`.color-9` gradient palettes and calendar dot colours |
| `app.js` | All state, storage, and DOM manipulation — no framework |

### Data model (localStorage)

| Key | Shape | Notes |
|-----|-------|-------|
| `habits_v2` | `Array<{id, name, emoji, color}>` | `color` is 0–9, cycles via `habits.length % 10` |
| `history_v1` | `{ "YYYY-MM-DD": string[] }` | Each value is an array of completed habit IDs for that day |

`habits_v1` (old format with a `done` boolean) is migrated to `habits_v2` + `history_v1` automatically on first load. Do not write back to `habits_v1`.

### Key invariants

- **`TODAY`** is a module-level `const` string (`"YYYY-MM-DD"`) computed once at load. Completion toggling always writes to `completions[TODAY]`.
- Calendar dot colours compare `completions[dateStr]` (array of IDs) against the current `habits` array: green = all done, yellow = partial, red = none. Past days with no entry in `completions` are treated as zero done (red).
- `history` is a reserved browser global — the completion map is named `completions` in JS to avoid shadowing it.
- `escapeHTML()` must be called before inserting any user-supplied string into `innerHTML`.
- Calendar renders lazily — `renderCalendar()` is called only when the Calendar tab is activated or a month nav button is clicked.

### Design tokens

All colours and shadows are CSS custom properties on `:root`. The accent gradient is `--gradient-start → --gradient-mid → --gradient-end` (purple → indigo → blue). Background colour palette classes (`.color-0` – `.color-9`) live in `style.css` and are referenced by index stored on each habit.
