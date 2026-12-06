# Boxit design system

Boxit is a collection: things you picked up through the week, boxed up in one place.
The tagline is "Box it. Zip it. Close it." The design
borrows from collecting. Days are **stamps** you fill, milestones are stamps you earn, and the
palette is deliberately small: chalk paper, pine ink, one fern green for actions, and marigold
kept for streaks and stamps.

All values live in `app/tokens.css`. Component styles in `app/styles.css` only read tokens, so a
change to a token changes the whole app.

## Colour

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--bg` | Chalk `#f2f4ef` | `#0d1411` | The page |
| `--surface` | White `#ffffff` | `#16201b` | Cards, sheets, the bottom bar |
| `--surface-sunken` | `#e8ece5` | `#111a16` | Search field, stat tiles, placeholders |
| `--text` | Pine `#10231c` | `#e9f0ea` | Text, the selected filter |
| `--text-soft` | Moss `#57685f` | `#94a59b` | Secondary text and icons |
| `--border` | Mist `#dce2da` | `#25332b` | Outlines, dashed "not yet" states |
| `--primary` | Fern `#17804f` | `#4cc38a` | Buttons, links, the selected tab |
| `--spark` | Marigold `#ffb81c` | `#ffc53d` | Streak and stamps only |
| `--danger` | Tomato `#d93a3f` | `#ff7a7a` | Delete confirmation, errors |

Rules:

- **Fern means "you can press this".** Do not use it for decoration.
- **Marigold means "earned"**: filled day stamps, earned stamps and the streak. Nothing else.
- **Everything else is neutral**: chalk, white, grey and pine. Notes, source pills and cards
  without a picture carry no colour of their own.
- **A dashed outline means "not yet"**: an empty day, a locked stamp, a save waiting to upload.

## Type

One typeface, **Figtree**, does all the work. This follows how production apps handle type:
Zomato sets its whole app in one family (Okra) and builds hierarchy from weights and a numbered
size scale, and Android's Material Design does the same with roles (title, body, label).
Bricolage Grotesque survives only in the Boxit wordmark. Both fonts are open-licensed and
bundled in `app/fonts/` so the app works offline.

| Token | Size | Role | Used for |
| --- | --- | --- | --- |
| `--text-xs` | 12 | Caption | Timestamps, stamp captions |
| `--text-sm` | 13 | Label | Pills, chips, meta lines, section labels |
| `--text-body` | 15 | Body | Descriptions, notes, buttons |
| `--text-md` | 16 | Input and reading | Text fields, report body |
| `--text-lg` | 17 | Title, medium | Card titles |
| `--text-xl` | 20 | Title, large | Sheet and panel headings |
| `--text-2xl` | 22 | Screen title | One per screen: a save's title, a report's title |
| `--text-3xl` | 28 | Numeral | Big numbers only |

Rules:

- **Weight carries hierarchy.** Regular (400) for reading, medium (500) for secondary lines,
  semibold (600) for titles, labels and buttons, bold (700) for the one screen title and numerals.
- **Nothing is larger than 22px except numbers and the wordmark.**
- **Titles are short.** Card titles clamp to two lines. Social posts whose page title is really
  "Name on Instagram: caption" are shown as "Reel by Name", with the caption under Description.
- **Long text folds.** A description over about six lines starts folded with "Show more".
- Labels are sentence case; nothing is set in all caps. Times and counts use tabular figures.

## Space, shape, elevation

- **Space** is a 4px grid: `--space-1` (4) to `--space-12` (48). Cards pad 16, sheets pad 20.
- **Radius grows with the object**: thumbnails 8, inputs and note blocks 14, cards 20, sheets and
  the week panel 28, pills fully round.
- **Three elevations only**: cards (`--shadow-card`, barely there), floating controls
  (`--shadow-raised`), sheets (`--shadow-sheet`). Dark mode swaps card shadows for a border.
- **Tap targets** are at least `--touch` (48px); in-card actions are 44px.

## Components

| Component | Class | Notes |
| --- | --- | --- |
| Button | `.btn` + `.btn-primary` / `.btn-outline` / `.btn-quiet` | One primary button per screen or sheet |
| Text field | `.field` | Border turns fern on focus |
| Filter chip | `.chip` | Selected chip inverts to pine |
| Card | `.card` + `.card--link` / `--image` / `--note` / `--file` | Shape depends on what was saved (below) |
| Card action | `.act`, `.more` | Revealed by the "…" button; delete asks for a second tap |
| Week panel | `.week`, `.stamp` | The one dark block on the page |
| Sheet | `.sheet` + `.scrim` | Add, note-after-share, progress |
| Toast | `.toast` | One at a time, above the bottom bar |
| Bottom bar | `.tabs` | Two destinations: Saved, Reports |
| Add button | `.fab` | Floats above the bottom bar on Saved |

Cards put the picture first (layout B, chosen December 2026):

- **Saves with a picture** (video thumbnails, article images, screenshots): the picture fills the
  card at `--poster-height`. The title, author and time sit on it in white, over the black fade
  `--scrim-image`, so they stay readable on any image. The source is a white pill in the top corner.
- **Saves without a picture** (most Instagram links, some web pages): a grey panel with one big
  word ("Reel", "Post", or the site name) in place of the picture.
- **Notes** are plain white cards with your words in display type.
- **Your note on a save** is a grey strip under the picture.
- **Actions** (Open, Add note, Delete) are behind the "…" button, so the feed stays clean.

## Motion

Motion only answers something you did. Nothing animates on its own when a page loads.

| Token | Value | Used for |
| --- | --- | --- |
| `--dur-fast` | 120ms | Press feedback (buttons scale to 96%) |
| `--dur-base` | 220ms | Tab change, toast, delete, closing a sheet |
| `--dur-slow` | 420ms | Opening a sheet, the save moment |
| `--ease-out` | fast start, soft stop | Most movement |
| `--ease-spring` | slight overshoot | Things that "land": new card, stamp, tick |

**The save moment** is the one choreographed sequence: the tick draws, the new card lands at the
top with a green ring that fades, and today's stamp and the streak counter pop.

With "reduce motion" switched on in Android, all of this is off and state changes are instant.

## Streaks and stamps

Kept deliberately small. It should nudge the habit, not become the point.

- **Week panel**: seven stamps, Monday to Sunday. A day fills when you save anything that day and
  shows how many.
- **Streak**: consecutive days with at least one save. It stays alive until the end of today.
- **Stamps** (eight): first save, 10, 50 and 100 saves; 3, 7 and 30-day streaks; four different
  sources in one week. Earning one shows a toast and a short burst of confetti, once.
- Everything is worked out on the phone from the rows in your sheet. Nothing extra is stored there.

To add a stamp, add one line to the `STAMPS` list in `app/app.js`.

## Voice

Plain and short. Buttons say what happens ("Save", "Add note", "Disconnect this phone"). Errors
say what went wrong and what to do next. Empty screens tell you how to fill them.
