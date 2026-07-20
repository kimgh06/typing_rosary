# Design System

## Product Direction

Typing Rosary is a quiet Latin typing practice tool for Catholic rosary prayer. The first screen should feel like an actual practice desk, not a marketing page.

The UI balances two modes:

- prayerful focus: calm hierarchy, restrained motion, low visual noise
- typing precision: clear target text, visible correction states, reliable progress

The product has two working states, not a marketing funnel:

- preparation desk: choose today's mystery, one mystery, one decade, 15 decades, or 20 decades
- practice desk: type one short Latin phrase while the rosary map accumulates progress around it

## Visual Principles

- The current Korean translation sits above the Latin phrase in one vertical reading column.
- The current Latin typing phrase is the only Latin copy on screen and remains the visual anchor.
- Rosary progress is the signature navigation pattern.
- Feedback uses completion, current, mistake, and paused states without harsh warning colors.
- Mobile uses a dedicated alphabet keyboard and compact progress summary.

## Color Tokens

- Canvas: `#f8f4ee`
- Surface: `#fffdf8`
- Ink: `#251f1b`
- Muted ink: `#736960`
- Line: `#ded3c6`
- Wine: `#7a2736`
- Deep wine: `#64202c`
- Brass: `#b0843a`
- Blue: `#2f6173`
- Success: `#3f6f58`
- Mistake: `#9b3f35`
- Quiet canvas: `#eee7dd`
- Raised paper: `#ffffff`
- Wine tint: `#f5e9e8`
- Blue tint: `#e8f0f1`
- Brass tint: `#f4ead7`

The palette must not collapse into a single hue. Warm paper tones are the background, while wine, brass, blue, and green carry state.

## Typography

- Latin target: Georgia, `Times New Roman`, serif
- Korean UI and translation: system sans-serif
- Counters and timing: `SFMono-Regular`, Consolas, monospace

Target phrase sizing:

- desktop: 48-64px
- tablet: 40-52px
- mobile: 32-42px

No viewport-width font scaling. Use responsive containers and discrete media queries.

UI scale:

- page title: 36px desktop, 30px mobile
- section title: 24px desktop, 21px mobile
- body: 15-17px
- label and counter: 12-14px

Use `text-wrap: balance` for Korean headings and `text-wrap: pretty` for supporting copy.

## Layout Tokens

- Base spacing unit: 4px
- Desktop content width: 1440px maximum
- Preparation summary rail: 320px
- Practice progress rail: 288px
- Practice translation rail: 280px
- Panel radius: 8px
- Control radius: 6px
- Header height: 64px desktop, 56px mobile
- Keyboard height: stable within each breakpoint; key content never changes layout

## Components

- `AppShell`: two-column desktop shell, single-column mobile shell
- `StartPanel`: range and mystery selection before practice
- `RosaryProgress`: bead-based progress, with current and complete states
- `TypingLine`: large Latin phrase with per-character state
- `LatinKeyboard`: alphabet-only input surface for mobile and optional desktop use
- `SessionControls`: pause, resume, restart, elapsed time
- `RangeSelector`: segmented range control with progressive disclosure for mystery and decade choices
- `SelectionSummary`: selected scope, included decades, bead count, phrase count, and start/continue action
- `PracticeHeader`: compact range breadcrumb and desktop utility actions
- `TranslationRail`: current official Korean text and nearby prayer context
- `PausePanel`: saved-position pause state with resume and current-phrase restart
- `CompletionPanel`: quiet session result and next actions

## Interaction States

- Idle: muted target letters and clear start action
- Active: current character underline and filled completed characters
- Mistake: calm red-brown foreground and soft background, no shake
- Paused: typing disabled, controls remain available
- Complete: current bead fills, next phrase advances
- Ready: the selected scope is summarized before the first keystroke
- Corrected: a mistaken current character briefly settles into the correct state
- Word boundary: alphabet-only input keeps the original word spacing visible with a quiet middle-dot guide

Motion is limited to opacity, color, background-color, and small transforms. Duration should stay between 120ms and 180ms.

Buttons and interactive rows have visible hover, pressed, and keyboard focus states. The primary action uses wine; secondary actions remain paper or text-only. Destructive session restart is never adjacent to the character delete action and always requires confirmation.

## Responsive Rules

- Desktop: sidebar left, practice stage center, translation right or below.
- Mobile: no fixed sidebar. Use top status, horizontal beads, translation under the phrase, keyboard at bottom.
- Controls must keep stable dimensions, especially bead rows, keyboard keys, and timer boxes.
- At 768-1023px: replace fixed rails with compact top summaries; keep the practice phrase dominant.
- Below 768px: use a sticky status bar and bottom alphabet keyboard. The preparation summary becomes an inline final step rather than a sidebar.
- The mobile keyboard exposes 26 letters plus a visually quieter delete control. It does not open the OS keyboard.

## Accessibility Constraints

- Semantic navigation, main, section, aside, progress, and button elements are required.
- Every icon-only control has an accessible name and tooltip.
- Focus rings must be visible against paper and tinted surfaces.
- Status changes use `aria-live` without announcing every typed character.
- Paused and completed states retain a clear route back to scope selection.
- Color never carries correct, current, mistake, or completed state alone.

## Accepted Debt

- The bundled Korean official translations contain fewer lines than some Latin typing segments. Until phrase-level official alignment is curated, the UI maps each short Latin segment to the nearest official Korean line by relative position.
- The Fatima prayer is an optional devotional prayer rather than a universal liturgical text. The app uses the Korean Catholic Bishops' Conference prayer-book wording and labels its provenance separately from liturgical texts.
