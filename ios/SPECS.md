# Improv All-in-One for iOS: specification, acceptance criteria and test plan

Status: **draft for review** · Reference implementation: the web app in this repository (`src/`).

Where this document and the web app disagree, the web app's behaviour wins unless this
document marks a difference as **[iOS change]**. Every iOS change needs the owner's approval
in review.

---

## 0. How to read this document

- **F-x.y** = functional requirement. **AC-x.y** = acceptance criterion (testable, pass/fail).
- **UT-…** = unit test (logic, no UI). **FT-…** = functional/UI test (XCUITest in the simulator).
  **UAT-…** = user acceptance test, performed by the owner on his iPhone.
- Each AC names the test(s) that prove it. An AC without a test is not done.

---

## 1. Scope

### 1.1 In scope for v1
1. All seven tabs of the web app: Session Builder, Suggestions, Formats (incl. Theatresports
   evening generator), Archive, Format Forge, Topics to Fail At, Glossary.
2. Settings: theme, favourites, hidden items, backup export/import, reset.
3. PDF export of every document the web app exports, shared through the iOS share sheet.
4. Import of a web-app backup file, and export of a backup the web app can import.
5. Runs fully offline. No account, no server, no analytics.

### 1.2 Out of scope for v1 (see `BACKLOG.md`)
| Item | Reason |
| --- | --- |
| iCloud sync / backup | Needs the paid Apple Developer Program. Lowest priority. |
| Shared group list for Topics to Fail At | Needs CloudKit sharing and the paid program. |
| DOCX export | Moved to backlog by the owner. |
| Sync with the Mac mini server | Replaced by iCloud later. Backup files cover v1. |
| App Store / TestFlight release | Needs the paid program and content permission. |
| German UI | The web app's UI is English. German stays where the web app uses it (Theatresports export, PDF-derived titles). |

### 1.3 Constraints
- Installed locally from Xcode with a free Apple ID ("Personal Team"): the app must be
  re-installed every 7 days. **No data may be lost by a re-install** (see F-10.5).
- Free team: no iCloud, no push notifications, no App Groups. Nothing in v1 may depend on them.
- Minimum iOS: **17.0** (needed for SwiftData). Supported devices: iPhone only, portrait
  and landscape. iPad runs the iPhone layout (no iPad-specific design in v1).

---

## 2. Architecture

### 2.1 Stack
| Layer | Choice | Why |
| --- | --- | --- |
| UI | SwiftUI | Native look, dark mode, accessibility for free. |
| Persistence | SwiftData, local store only | Becomes the iCloud store later with a configuration change. |
| Logic | Swift package `ImprovCore` (no UI, no SwiftData imports) | Pure functions, testable in milliseconds, 1:1 port of `src/lib/*.js`. |
| PDF | `UIGraphicsPDFRenderer` (Core Graphics) | No third-party dependency. |
| Tests | Swift Testing (unit) + XCUITest (UI) | Both run headless from the command line. |
| Third-party code | **None** | Nothing to license, update or audit. |

### 2.2 Project layout
```
ios/
  SPECS.md                    this document
  tools/export-data.mjs       converts the web app's data (src/data/*) to JSON for the app
  tools/golden.mjs            runs the web app's logic on fixed inputs, writes golden files
  ImprovApp/                  Xcode project (app target, UI test target)
  ImprovCore/                 Swift package: models, logic, PDF document model
    Sources/ImprovCore/...
    Tests/ImprovCoreTests/...
    Tests/ImprovCoreTests/Golden/*.json
  Resources/Data/*.json       bundled reference data (generated, committed)
```

### 2.3 Single source of truth for content
- The web app's `src/data/` stays the only place where games, formats, glossary entries,
  suggestions, Theatresports data and the curriculum are edited.
- `ios/tools/export-data.mjs` writes them to `ios/Resources/Data/*.json`. Run it after any
  data change. The app never edits reference data.
- **AC-2.1** The bundled JSON matches the web data: same item counts and ids per file.
  Test: UT-DATA-01.

### 2.4 Determinism for tests
- Every function that uses randomness takes a `RandomNumberGenerator` parameter. Tests pass a
  seeded generator; the app passes the system generator.
- Every function that needs "today" or "now" takes a date parameter. Tests pass a fixed date.

### 2.5 Stored user data (SwiftData models)
Mirror of the web app's state, so a backup round-trips without loss:

| Model | Web field | Notes |
| --- | --- | --- |
| `AppSettings` (singleton) | `theme`, `hidden`, `favourites`, `seededPresets`, `suggestions` (settings part) | |
| `SessionDraft` (singleton) | `builder` | The Session Builder's work in progress. |
| `ArchiveEntry` | `archive[]` | Sessions and Format Forge days, incl. debriefs. |
| `UserFormat` | `formats[]` | Formats created from a Forge day. |
| `ForgeRun` (singleton) | `forge` | Live Forge day incl. timers. |
| `TheatresportsPlan` (singleton) | `theatresports` | Last generated evening. |
| `TopicSession` | `curriculum.topics[id][]` | One row per session of a topic. |
| `StarredSuggestion` | `suggestions.saved[]` | |

Nested values that the web app keeps as free-form objects (session items, step state, format
card, plan matches) are stored as `Codable` value types inside their parent model.

---

## 3. Global behaviour

### F-3 Navigation and shell
- **F-3.1** **[iOS change]** iOS shows at most 5 tabs before it adds a "More" tab. Proposal:
  tab bar = **Session · Topics · Formats · Archive · More**; "More" lists Suggestions,
  Format Forge and Glossary. (Alternative in open question Q1.)
- **F-3.2** Each screen has a navigation bar with the tab's title and the subtitle the web app
  shows (e.g. "62 / 90 min", "3 of 59 topics played"). A gear button opens Settings.
- **F-3.3** Deep links between tabs work as in the web app: a glossary chip in a format opens
  that glossary entry; "Duplicate & edit" in the archive opens the Session Builder; "Send to
  Format Library" opens the new format.
- **F-3.4** Transient confirmations ("Saved to archive", "Export failed: …") appear as a
  short banner that disappears after ~2.6 s, matching the web app's toasts.
- **F-3.5** Dark mode is the default; Settings can switch to light. **[iOS change]** A third
  option "Follow system" is offered.

**Acceptance**
- AC-3.1 All seven areas are reachable in at most two taps from launch. FT-NAV-01.
- AC-3.2 Every deep link of F-3.3 lands on the right screen with the right item open. FT-NAV-02.
- AC-3.3 Light, dark and system themes apply to every screen; no text is unreadable in either
  theme (checked on screenshots of every screen). FT-THEME-01, UAT-01.
- AC-3.4 Layout works on the smallest supported iPhone (SE, 375 pt wide) and the largest
  (Pro Max) without clipped text or horizontal scrolling, and with Dynamic Type up to
  "Extra Large". FT-LAYOUT-01.
- AC-3.5 Every interactive element has a VoiceOver label (the web app's `aria-label`s are the
  reference). FT-A11Y-01.

---

## 4. Session Builder

### Functional
- **F-4.1** A draft always exists. On first launch an empty draft is created with the Freeze
  Tag closer switched on.
- **F-4.2** Session length: presets 60, 90, 120, 180, 240, 360 min, plus a custom number.
- **F-4.3** Focus search: the user types a focus ("status, listening") and taps Find. The
  candidate list is computed exactly as `findCandidates()` in `src/lib/session.js`:
  tokenising, stop words, simple stemming, scores tag 6 / name 4 / description 2 / body 1,
  sorted by score then name, and "strong matches only" when at least 3 items score ≥ 4.
  Freeze Tag is never a candidate.
- **F-4.4** Library browser grouped by type (Warm-ups, Exercises, Main blocks, Theory), with
  toggles "Browse all" and "Favourites only". Hidden items (Settings) never appear.
- **F-4.5** Each library card shows name, description, type, duration, group fit and up to 3
  tags. Tapping expands Setup, Instructions, Coaching focus, Variations, Debrief questions and
  Source. A star toggles the favourite.
- **F-4.6** Ticking a card adds the block to the running order; unticking removes it.
- **F-4.7** Running order: numbered list; each item can move up/down, change duration by ±5 or
  by typing (clamped 1-600 min), and be removed. Breaks can be added (15 min default) with an
  optional note.
- **F-4.8** Freeze Tag rule (`applyFreezeTag`): switch on = exactly one Freeze Tag item, always
  last; switch off = none. Removing the Freeze Tag item switches it off.
- **F-4.9** Budget meter: total vs target; green when within 10 % (min 10 min) below target or
  exact, amber when more is missing, red when over. Message: "Exactly on target." /
  "N min over budget." / "N min still to fill."
- **F-4.10** At 240 min or more with no break, a warning asks for scheduled breaks.
- **F-4.11** Session details: title, group size, level.
- **F-4.12** Export Trainer Guide and Player Guide as PDF (see §11).
- **F-4.13** Save to archive with a required title. Saving the same draft again updates the
  existing archive entry (same id) instead of creating a duplicate.
- **F-4.14** "New session" (with confirmation) replaces the draft with a fresh one.

### Acceptance
| AC | Criterion | Tests |
| --- | --- | --- |
| AC-4.1 | For the golden focus strings (§13.2) the candidate ids and their order equal the web app's output. | UT-SES-01 (golden) |
| AC-4.2 | Freeze Tag is last after any add, move or remove while the switch is on, and absent when off. | UT-SES-02, FT-SES-01 |
| AC-4.3 | Duration cannot go below 1 or above 600 by buttons or typing. | UT-SES-03 |
| AC-4.4 | Budget colour and message match F-4.9 for: total = target, 1 min under, exactly 10 % under, 11 % under, 1 min over. | UT-SES-04 |
| AC-4.5 | Break warning shows at 240 min without a break and disappears when a break is added. | FT-SES-02 |
| AC-4.6 | Hidden library items never appear in the picker but still resolve inside an existing session. | UT-SES-05, FT-SES-03 |
| AC-4.7 | Saving twice produces one archive entry with the latest content. | UT-SES-06 |
| AC-4.8 | The draft survives killing and relaunching the app. | FT-PERSIST-01 |
| AC-4.9 | The archive summary line (`summarise()`) equals the web app's for the golden sessions. | UT-SES-07 (golden) |

---

## 5. Suggestions

### Functional
- **F-5.1** 13 categories, 50 suggestions each (English). Default active: first 6.
- **F-5.2** Active categories: min 1, max 11; refusing a change shows a message ("Keep at least
  one category active" / "Maximum 11 categories at once"). Order follows the data order.
- **F-5.3** "Reroll all" and per-card reroll. A reroll never repeats the current value when the
  pool has another one.
- **F-5.4** Auto-reroll on a timer: 15, 30, 60 s or custom (3-3600 s). A countdown shows the
  remaining seconds. **[iOS change]** While auto-reroll runs, the screen does not lock.
- **F-5.5** Star a suggestion; the starred list can be copied (one line per item,
  "Category: value"), shared as a .txt file, individual items removed, or all cleared (with
  confirmation).

### Acceptance
| AC | Criterion | Tests |
| --- | --- | --- |
| AC-5.1 | 10,000 seeded rerolls of a category never return the previous value. | UT-SUG-01 |
| AC-5.2 | Active-category limits hold at 1 and 11 with the right message. | UT-SUG-02, FT-SUG-01 |
| AC-5.3 | Auto-reroll fires every N s (±1 s) and resets the countdown after a manual reroll. | UT-SUG-03 (fake clock) |
| AC-5.4 | Custom interval < 3 is ignored; values are rounded to whole seconds. | UT-SUG-04 |
| AC-5.5 | Copied text equals the web app's format exactly. | UT-SUG-05 |
| AC-5.6 | Screen stays awake while auto-reroll is on and normal again when off. | UAT-05 |

---

## 6. Formats

### Functional
- **F-6.1** List of all formats (curated + Encyclopedia + user formats from Forge days),
  excluding hidden ones; "Favourites only" filter; star per format; "From a forge day" badge.
- **F-6.2** Detail: origin, structure summary, stages, typical duration, notes, related theory
  chips (open the glossary entry). User formats can be deleted (with confirmation).
- **F-6.3** The Theatresports format (`iefmt-theatresports`) shows a "Generate a show plan"
  card that opens the Theatresports generator (§7). No other format shows it.

### Acceptance
| AC | Criterion | Tests |
| --- | --- | --- |
| AC-6.1 | Format count equals curated + Encyclopedia + user formats minus hidden. | UT-FMT-01 |
| AC-6.2 | The generator entry appears on Theatresports only. | FT-FMT-01 |
| AC-6.3 | Deleting a user format removes it from the list and from storage. | FT-FMT-02 |

---

## 7. Theatresports evening generator

### Functional (port of `src/lib/theatresports.js`)
- **F-7.1** Settings before generating: teams 2 or 4, rounds 3-7, "Wider game pool" (default
  on).
- **F-7.2** One table per team pairing (2 teams = 1 match, 4 teams = 2 matches).
- **F-7.3** Round types per match: round 2 = joint scene, round 3 = Teamwunsch, all others =
  split (both teams play a different game from the same theme). The final match ends with a
  whole-group game. The latest split round after round 1 is marked flexible (*).
- **F-7.4** Round 1 uses an opener theme. A split round never repeats the previous round's
  theme and prefers themes not yet used in the match. A theme is only picked if it still has
  at least 2 unused games.
- **F-7.5** No game name appears twice in the whole evening (case-insensitive).
- **F-7.6** The starting side alternates across split and Teamwunsch rounds.
- **F-7.7** Each match gets a different audience warm-up.
- **F-7.8** Wide pool = curated Spielesammlung games first, then Encyclopedia stage games mapped
  by tag (marked ◇). Narrow pool = curated only.
- **F-7.9** Editing: include/exclude each cell, pick a game from the unused games of the theme,
  reroll a cell, change a round's theme, edit inspiration text, add a split round, remove a
  round, edit team names, edit the warm-up, edit moderator notes, regenerate.
- **F-7.10** An (i) button on each game with a library reference shows its full explanation.
- **F-7.11** The fixed yellow block "Wichtig für die Moderation" (`TS_MODERATOR_ESSENTIALS`) is
  always shown, identical every time.
- **F-7.12** Back-up games: 3 joint, 4 solo, random.
- **F-7.13** The plan is kept until regenerated and survives relaunch.
- **F-7.14** PDF export in German, laid out as in the web app (purple show-plan table, footnote
  for the flexible round, back-up games, moderator notes, full game explanations).

### Acceptance
| AC | Criterion | Tests |
| --- | --- | --- |
| AC-7.1 | For 500 seeded evenings per setting (2/4 teams × 3-7 rounds × wide on/off): round types follow F-7.3. | UT-TS-01 |
| AC-7.2 | Same 500 runs: no duplicate game names in any evening. | UT-TS-02 |
| AC-7.3 | Same runs: no split round repeats the previous theme; round 1 is an opener theme. | UT-TS-03 |
| AC-7.4 | Start sides alternate; warm-ups differ between matches. | UT-TS-04 |
| AC-7.5 | Narrow pool never contains an Encyclopedia game; wide pool contains at least one in ≥ 90 % of runs. | UT-TS-05 |
| AC-7.6 | The game picker never offers a game already used elsewhere in the evening. | UT-TS-06, FT-TS-02 |
| AC-7.7 | Every edit in F-7.9 changes only the targeted cell/row and keeps F-7.5. | UT-TS-07 |
| AC-7.8 | (i) shows the full text of the game; yellow block text equals the data file. | FT-TS-03 |
| AC-7.9 | The PDF contains the yellow block first, one table per match, and an explanation for every included game. | UT-PDF-04 |

---

## 8. Archive

### Functional
- **F-8.1** List of saved sessions and Forge days. Sort: Newest, Longest, A-Z. Filter by type
  (All, Sessions, Forge days) and by topic tag (tags collected from the session blocks).
- **F-8.2** Card shows title, date, duration, summary line, "Debriefed" badge.
- **F-8.3** Session detail: details, running order, re-export Trainer/Player Guide (PDF),
  "Duplicate & edit" (copy into the builder with "(copy)" suffix, new ids, no debriefs).
- **F-8.4** Forge day detail: format card, worksheet export (PDF), "Send to Format Library"
  (creates a user format via `formatFromCard()`).
- **F-8.5** Debriefs: a list per entry; form fields: date of the run, what worked, what did not
  work / timing, casting and group-size issues, corrections to carry forward. Delete per
  debrief.
- **F-8.6** Delete entry (with confirmation).
- **F-8.7** The three preset sessions are added on first launch, once. Deleting one does not
  bring it back.

### Acceptance
| AC | Criterion | Tests |
| --- | --- | --- |
| AC-8.1 | Sort and both filters give the same order and membership as the web app for the golden archive. | UT-ARC-01 (golden) |
| AC-8.2 | Duplicate creates new ids for the entry and every item, clears debriefs, appends "(copy)". | UT-ARC-02 |
| AC-8.3 | `formatFromCard()` output equals the web app's for the golden format cards. | UT-ARC-03 (golden) |
| AC-8.4 | Preset seeding happens once; a deleted preset stays deleted after relaunch. | UT-ARC-04, FT-ARC-01 |
| AC-8.5 | A debrief can be added and deleted; several debriefs per entry are kept in order. | FT-ARC-02 |

---

## 9. Format Forge

### Functional
- **F-9.1** 15 items (9 steps, breaks, shell items) with a step strip; current, done and other
  states are visually distinct; tap to jump.
- **F-9.2** Per step: target duration (editable), setup, coaching focus, pitfalls, worked
  example, live notes, "done" tick.
- **F-9.3** Per-step timer: start, pause, reset. The timer is based on wall-clock start time,
  so it keeps counting when the app is in the background or closed. It turns red when over the
  target.
- **F-9.4** Format card with 6 fields (working title, world premise, beat table, fixed every
  show, variable per show, open questions).
- **F-9.5** On-the-fly adjustments reference (expandable).
- **F-9.6** Day details, worksheet PDF export, save to archive, "New forge day" (with
  confirmation).

### Acceptance
| AC | Criterion | Tests |
| --- | --- | --- |
| AC-9.1 | Timer shows correct elapsed time after 10 s in background and after a relaunch while running (±1 s). | UT-FRG-01 (fake clock), FT-FRG-01 |
| AC-9.2 | Total minutes and done count match `forgeTotalMinutes` / `forgeDoneCount` for golden runs. | UT-FRG-02 (golden) |
| AC-9.3 | All notes and card fields survive relaunch. | FT-PERSIST-01 |

---

## 10. Topics to Fail At

### Functional (port of `src/lib/curriculum.js`)
- **F-10.1** 59 topics in 15 categories, each category collapsible; "Expand all" and
  "Collapse all". Categories start collapsed. Each header shows a progress bar and "played/total".
- **F-10.2** Each topic holds one or more sessions: tick box, date, **Trainer**, **Focus**,
  remove button. A topic with no saved session shows one blank row, which is saved on the
  first edit.
- **F-10.3** Ticking stamps today's date; the date is editable afterwards (date picker).
  Unticking clears the date.
- **F-10.4** "Play again" adds a new blank session under the same topic.
- **F-10.5** Status per topic: **played** (with ×N when N > 1), **planned** (trainer or focus
  filled, not ticked), **open**.
- **F-10.6** Overall progress "N of 59 topics played" in the header.
- **F-10.7** PDF export: "Coming up" (planned sessions) first, then every category with one row
  per played session (oldest first), "open" for unplayed topics.
- **F-10.8** Topic ids are stable; renaming a topic in the data keeps its sessions.

### Acceptance
| AC | Criterion | Tests |
| --- | --- | --- |
| AC-10.1 | Tick stamps the injected "today"; untick clears; edited date is kept. | UT-TOP-01 |
| AC-10.2 | Typing in the blank row saves a session and keeps keyboard focus. | UT-TOP-02, FT-TOP-01 |
| AC-10.3 | Removing the last session shows the blank row again and stores nothing. | UT-TOP-03 |
| AC-10.4 | Status and counts match F-10.5/F-10.6 for the golden data. | UT-TOP-04 (golden) |
| AC-10.5 | Expand all / Collapse all / single toggle work. | FT-TOP-02 |
| AC-10.6 | Dates display in Swiss format (17.12.2026) regardless of device region. | UT-TOP-05 |

---

## 11. Glossary

### Functional
- **F-11.1** 130 entries in groups Terms, Improvisers, Books, Philosophy; alphabetical.
- **F-11.2** Filters: group chips with counts, letter index; search across term and
  definition in English and German and the source reference.
- **F-11.3** Entry: definition, related terms (link to those entries), copy button.
- **F-11.4** Opening an entry from elsewhere scrolls it into view and expands it.

### Acceptance
| AC | Criterion | Tests |
| --- | --- | --- |
| AC-11.1 | Search results equal the web app's for the golden queries (incl. a German-only term). | UT-GLO-01 (golden) |
| AC-11.2 | Letter index only shows letters that exist in the current group. | UT-GLO-02 |
| AC-11.3 | Related-term links and deep links open the right entry. | FT-GLO-01 |

---

## 12. Settings, backup and data safety

### Functional
- **F-12.1** Theme (F-3.5).
- **F-12.2** Hidden items manager for library blocks and formats: search, show/hide per item,
  "Restore all"; counts "N / total hidden".
- **F-12.3** **Export all**: writes a JSON backup in the web app's format
  (`{ app: "improv-all-in-one", version, exportedAt, data }`) and opens the share sheet
  (save to Files, AirDrop, mail).
- **F-12.4** **Import**: pick a JSON file from Files; accepts the wrapped format and a bare
  state object; runs the same migration as the web app (`migrate()`); replaces all data after
  a confirmation. Sync settings in a web backup are ignored.
- **F-12.5** **Reset** (with confirmation) clears all data except the theme.
- **F-12.6** **[iOS change]** Data protection against the 7-day re-install:
  - the SwiftData store lives in the app container, which survives re-installing the same
    bundle id from Xcode;
  - additionally, the app writes an automatic backup JSON to its Documents folder (visible in
    the Files app under "On My iPhone") after every change, debounced to once per minute, and
    keeps the last 7 daily copies.

### Acceptance
| AC | Criterion | Tests |
| --- | --- | --- |
| AC-12.1 | Web backup → iOS import → iOS export → web import gives identical data (all fields). | UT-BAK-01 (golden round-trip), UAT-12 |
| AC-12.2 | A malformed or foreign JSON file is rejected with a clear message and changes nothing. | UT-BAK-02 |
| AC-12.3 | Hidden items vanish from Session Builder and Formats and reappear after "Restore all". | FT-SET-01 |
| AC-12.4 | Data survives re-installing the app from Xcode over an existing install. | UAT-13 |
| AC-12.5 | Auto-backup files appear in Files, max 7 are kept. | UT-BAK-03, UAT-14 |

---

## 13. PDF export (all documents)

### Functional
- **F-13.1** Documents: Trainer Guide, Player Guide, Format Forge Worksheet, Theatresports show
  plan, Topics to Fail At report.
- **F-13.2** Same document model as the web app (`src/export/docModel.js`): blocks section,
  sub, paragraph, bullets, numbered, coaching box, callout, key/value, agenda, table,
  showplan, Harold diagram, rule, space, page break. The builders (`src/export/builders.js`)
  are ported 1:1, so content and order are identical.
- **F-13.3** Visual template as in the web PDFs: A4, title block with meta line, blue section
  headers with yellow timing pill, cream coaching box, tables with repeated header row on page
  breaks, purple show-plan table, footer with author and page number.
- **F-13.4** Output opens the share sheet (Files, AirDrop, Print, Mail).

### Acceptance
| AC | Criterion | Tests |
| --- | --- | --- |
| AC-13.1 | For the golden inputs, the iOS document model (block list as JSON) equals the web app's exactly. | UT-PDF-01 (golden) |
| AC-13.2 | Every PDF opens in Preview, has the right page size (A4) and contains the expected text (extracted with PDFKit). | UT-PDF-02 |
| AC-13.3 | Long tables break across pages with the header row repeated; no text overflows a cell. | UT-PDF-03 |
| AC-13.4 | Side-by-side comparison of web and iOS PDF for each document type shows the same structure and styling. | UAT-15 |

---

## 14. Test procedure

### 14.1 Levels
| Level | Who | Where | When |
| --- | --- | --- | --- |
| Unit tests (Swift Testing) on `ImprovCore` | Claude | `swift test` on the Mac | Every change |
| Golden parity tests | Claude | Part of unit tests | Every change |
| UI / function tests (XCUITest) | Claude | iOS simulator, iPhone SE + iPhone 16 Pro Max | Before every hand-over |
| Screenshot review | Claude | Simulator, light + dark, both sizes | Before every hand-over |
| UAT | Owner | Own iPhone | After each milestone |

### 14.2 Golden parity tests
The web app is the reference. `ios/tools/golden.mjs` runs the web app's JavaScript on fixed
inputs and writes the results to `ImprovCore/Tests/ImprovCoreTests/Golden/`. The Swift tests
load the same inputs and must produce identical JSON. Fixed inputs:

| Golden file | Inputs |
| --- | --- |
| `candidates.json` | Focus strings: "status", "listening", "Harold structure", "game of the scene", "It's Tuesday", "", "xyz". |
| `summaries.json` | The 3 preset sessions + 2 hand-made sessions (with breaks, with Freeze Tag off). |
| `archive-sort.json` | A 10-entry archive under every sort × type × tag combination used in tests. |
| `format-from-card.json` | 3 format cards (full, empty, beat table with "-" and ":"). |
| `forge-totals.json` | 3 Forge runs with edited durations and done flags. |
| `curriculum.json` | 4 curriculum states (empty, planned only, played ×2, mixed). |
| `glossary-search.json` | Queries: "status", "Johnstone", a German-only word, "", a group + letter filter. |
| `docmodels/*.json` | Document model of every export for the golden sessions, runs, plans and curricula. |
| `backup-roundtrip.json` | A full web backup containing every kind of data. |

Randomised features (Suggestions, Theatresports) are tested by **properties** (rules that must
hold for every seed, §7 and §5), not by golden output, because JavaScript and Swift random
generators differ.

### 14.3 Unit test catalogue
| Area | Tests | Covers |
| --- | --- | --- |
| Data | UT-DATA-01 | AC-2.1 |
| Session | UT-SES-01…07 | AC-4.1-4.4, 4.6, 4.7, 4.9 |
| Suggestions | UT-SUG-01…05 | AC-5.1-5.5 |
| Formats | UT-FMT-01 | AC-6.1 |
| Theatresports | UT-TS-01…07 | AC-7.1-7.7 |
| Archive | UT-ARC-01…04 | AC-8.1-8.4 |
| Forge | UT-FRG-01…02 | AC-9.1, 9.2 |
| Topics | UT-TOP-01…05 | AC-10.1-10.4, 10.6 |
| Glossary | UT-GLO-01…02 | AC-11.1, 11.2 |
| Backup | UT-BAK-01…03 | AC-12.1, 12.2, 12.5 |
| PDF | UT-PDF-01…04 | AC-13.1-13.3, 7.9 |

### 14.4 UI / function test catalogue (XCUITest)
| Test | Flow |
| --- | --- |
| FT-NAV-01/02 | Reach every area; follow every deep link. |
| FT-THEME-01 | Switch light/dark/system; screenshot every screen. |
| FT-LAYOUT-01 | Every screen on iPhone SE and Pro Max, Dynamic Type XL; assert no element is cut off. |
| FT-A11Y-01 | Every button has an accessibility label (automated audit). |
| FT-PERSIST-01 | Fill builder, Forge, Topics, Theatresports; terminate; relaunch; assert all data. |
| FT-SES-01…03 | Build a session with breaks and Freeze Tag; reorder; warning; hidden items. |
| FT-SUG-01 | Category limits. |
| FT-FMT-01/02 | Generator entry; delete user format. |
| FT-TS-01…03 | Generate, edit every control, (i) sheet, export. |
| FT-ARC-01/02 | Presets; save, filter, duplicate, debrief, delete. |
| FT-FRG-01 | Timer through background and relaunch. |
| FT-TOP-01/02 | Placeholder typing keeps focus; tick, play again, remove; collapse/expand. |
| FT-GLO-01 | Search, letters, related links. |
| FT-SET-01 | Hide/restore; export and import a backup; reset. |

### 14.5 Commands (run by Claude on the Mac)
```bash
# logic, fast
cd ios/ImprovCore && swift test
# regenerate golden files after a web change
node ios/tools/golden.mjs
# app + UI tests on two simulators
xcodebuild test -project ios/ImprovApp/ImprovApp.xcodeproj -scheme ImprovApp \
  -destination 'platform=iOS Simulator,name=iPhone SE (3rd generation)' \
  -destination 'platform=iOS Simulator,name=iPhone 16 Pro Max'
```

### 14.6 Definition of done (per milestone)
1. All unit, golden and UI tests of the milestone pass; no test is skipped or disabled.
2. Build has zero warnings.
3. Screenshots (light + dark, SE + Pro Max) of every new screen reviewed.
4. Hand-over note: what was built, test results, known gaps, UAT checklist for the milestone.

### 14.7 UAT (owner, on the iPhone)
Performed after each milestone with the checklist from the hand-over note. Core checklist:

| UAT | Check |
| --- | --- |
| UAT-01 | Every screen readable in light and dark. |
| UAT-02 | Build a real session for your next training; export the Trainer Guide; print or open it. |
| UAT-03 | Use Suggestions on stage-like conditions (auto-reroll, star, copy). |
| UAT-04 | Generate a Theatresports evening, edit it, export it. |
| UAT-05 | Screen stays awake during auto-reroll. |
| UAT-06 | Save, find, duplicate and debrief a session in the archive. |
| UAT-07 | Run a Forge step with the timer, switch apps, come back. |
| UAT-08 | Plan and tick topics in Topics to Fail At; export the PDF. |
| UAT-09 | Look up glossary terms, including via a format's related theory. |
| UAT-12 | Export a backup from the web app, import it on iOS, check your real data. |
| UAT-13 | Wait for the 7-day expiry (or re-install from Xcode); data is still there. |
| UAT-14 | Find the automatic backups in the Files app. |
| UAT-15 | Compare one PDF of each type with the web app's version. |

Defect report (copy into a message): **Screen · Steps · Expected · Actual · Severity**
(Blocker = cannot use the feature; Major = wrong result; Minor = cosmetic).
Blockers and Majors are fixed before the next milestone starts.

---

## 15. Milestones
| # | Content | UAT focus |
| --- | --- | --- |
| M0 | Xcode project, `ImprovCore` package, data export script, golden script, CI command works | none |
| M1 | Data models, persistence, navigation shell, settings, backup import/export, auto-backup | UAT-01, 12-14 |
| M2 | Topics to Fail At, Suggestions, Glossary | UAT-03, 05, 08, 09 |
| M3 | Session Builder, Archive (incl. debriefs, presets) | UAT-02 (without PDF), 06 |
| M4 | Formats, Theatresports generator | UAT-04 (without PDF) |
| M5 | Format Forge | UAT-07 |
| M6 | PDF export for all five documents | UAT-02, 04, 08, 15 |
| M7 | Polish: accessibility, Dynamic Type, app icon, final full UAT | full checklist |

---

## 16. Open questions for review
- **Q1** Tab bar: the proposed "Session · Topics · Formats · Archive · More" (F-3.1), or a
  different set of four main tabs?
- **Q2** Theme option "Follow system" (F-3.5): add it, or keep dark/light only like the web app?
- **Q3** Screen stays awake during auto-reroll (F-5.4): wanted?
- **Q4** Automatic daily backups in Files (F-12.6): wanted, and is 7 copies right?
- **Q5** iOS 17 minimum: which iOS version runs on your iPhone?
- **Q6** App name on the home screen (max ~12 characters fit), e.g. "Improv" or "Fail Better"?
