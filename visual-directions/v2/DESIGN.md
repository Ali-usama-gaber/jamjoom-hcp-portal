# Auditorium 2.0 — design rules for the Jamjoom HCP Portal

Status: PROVISIONAL. Colour and typeface are proposals until Jamjoom supplies brand guidelines. The one sourced value is `--c-brand` #00259A, sampled from the logo file published on jamjoompharma.com. Values live in `tokens.css`; components in `portal.css` read tokens only.

## Idea
One room, two states. Lights up (light, cool, layered) for every working page; lights down (dark) only for Presentation Mode and inside the session player. Approved content sits on raised white surfaces. JAM, an animated mark (never a person, never the logo), stands in the room beside it.

## Six rules
1. The content surface is the subject: approved content is on the brightest, most raised surface.
2. Light for work, dark only for presentations.
3. Two voices: serif (`--f-read`) is approved Jamjoom content, word for word; sans (`--f-ui`) is the portal and JAM.
4. Orange (`--c-live`) means "JAM, now": one line from JAM to the one thing he is talking about, only while he speaks or points. Never selection, hover, status or decoration. Never text (use `--c-live-ink`).
5. Thread is thin: fine lines with small round markers; dashed line + square marker = leaves scientific content.
6. JAM helps, content leads: JAM never grows over content, never opens Presentation Mode unasked, can always be paused, stopped or hidden ("Board only").

## Brand
Logo: the genuine files from jamjoompharma.com, in `img/brand/` (`jamjoom-pharma-blue.png`, `jamjoom-pharma-white.png`, `jamjoom-mark.png`). Never redrawn, recoloured or stretched; height set, width auto. Only a 344×121 PNG was available: ask Jamjoom for a vector file. Blue logo on light surfaces, white logo on the dark stage.

## Colour
Lights up: brand #00259A (12.6:1 on white) · brand-deep #001B73 · brand-soft #E8EDFB · brand-line #B9C6EE · room #EDF1F8 → room-2 #E1E7F2 · sheet #FFFFFF · well #F5F7FB · ink #0A1233 (18.3:1) · ink-2 #48516F (7.9:1) · rule #E3E8F1 · field-edge #7A84A3 (3.7:1) · live #E04C06 · live-ink #B03A00 (6.1:1) · live-tint #FFF6F0 · live-line #F3B592 · danger #A4161A · zone #1D2740.
Lights down: night #040921 → night-2 #0B1640 · board #FBFCFE · on #EEF1FB · on-2 #A9B3D6 · on-edge #6F7BA6 · live-night #FF7A2F.
Selection is blue (the doctor's choice). Live is orange (JAM). The current presentation step is white.
Not done: a full contrast re-measurement of every pair after the move to the logo blue.

## Type
Archivo (UI, JAM) · STIX Two Text (approved content) · Alexandria and Noto Naskh Arabic for Arabic.
Scale (rem): xs .75 · sm .875 · base 1 · md 1.125 (reading) · lg 1.25 (JAM's line) · xl 1.4375 (item titles) · 2xl clamp(1.625–2) (content titles) · display clamp(1.75–2.375) (page headings). Headings are sized for a working tool, not a slide. Reading measure 40rem. Arabic: no letter-spacing, taller line heights.

## Depth, shape, motion
Radius: xs 6 (tags) · sm 10 (buttons, fields) · md 14 (rows, wells) · lg 20 (cards, panels, dock) · xl 28 (sheet, board) · pill (navigation).
Elevation, one light from above, shadows tinted with the ink hue: `--e-in` (wells, fields) · `--e-1` (buttons, chips) · `--e-2` (cards, panels) · `--e-3` (hover, JAM panel, dock, stuck header) · `--e-4` (the board) · `--e-live` (the surface JAM is on).
Surface order: room < well < card/panel < sheet < floating < board.
Motion: `--dur-1` 160ms hover/press · `--dur-2` 280ms component state · `--dur-3` 500ms surface arriving/leaving · `--dur-4` 800ms the room changing. `--ease` (out) and `--ease-io`.
Moments: first-arrival stagger and JAM stepping in; cross-page view transitions (where the browser supports them); card hover lift; JAM panel quiet ↔ speaking; the orange line drawing itself and following moving surfaces; expand/collapse; Presentation Mode (page recedes, board rises, JAM settles; Return reverses to the same scroll position and state). Everything is instant under reduced motion.
Space: 4px base: 4 8 12 16 24 32 48 64. Desktop: 12 columns, 24px gutters, 48px margins; content = columns 1–8; JAM = 9–12. One breakpoint at 900px.
Layers: header/nav 30 · dock 35 · stage 40 · thread 45 · JAM 50 · toast 60. 44px minimum targets.

## JAM
JAM is an animated brand mark (`jam_mark.py`, Concept B), never a person and never the logo. No human avatar anywhere (final decision, 2026-12-07).
Three experiences on one system (`jam.js`, text in `tours.js`):
- Ask JAM: the persistent button on every page. It walks through the current page section by section: spotlight, auto-scroll, a card with Next / Back / Pause / Exit, optional voice.
- Conversation: "Ask a question" in the walkthrough opens the chat panel with the page as context; scroll position is kept.
- Portal journey: first visit, across five pages, with Skip; progress and completion are remembered per account; replay from JAM, the footer or Preferences.
The connecting stroke: one orange line (`--c-live`) from JAM's mark to the nearest edge of the element being explained, drawn once per step, redrawn as the page moves. If the card has to sit over a tall section the line goes to that section's heading; if there is nothing sensible to point at, no line is drawn. No other decorative lines.
Phone: the button is the mark alone in the bottom corner (start side in RTL); the walkthrough card docks to the bottom or top, whichever is away from the element.
JAM is rule-based in this prototype and says so in the panel. See `ARCHITECTURE.md` section 7.

## Cards and images
Every card opens its own page. Product cards show the official pack image on a white field, 4:3. News cards show the official news image when one exists, otherwise a date tile, both 16:10. Therapeutic-area cards show up to three official packs from the range. Session and resource cards are layout samples until Jamjoom supplies covers. A missing official image is a labelled gap ("Data Required from Jamjoom"), never a stock or generated picture. Hover: lift and a slow image zoom. Restricted items carry a lock tag.

## Motion
Sections fade up once as they enter the view and their cards follow in a short stagger (`motion.js`, CSS only, nothing loops). Cross-page view transitions where the browser supports them. All of it is off under reduced motion and `?still=1`.

## Accounts and personalisation
Sign-in control at the end of the header. Guests see an invitation, not sample personalisation. Rules: only verified metadata is used; every suggested item carries a traceable reason with its basis (Your activity · Your choice · Documented link · Timing · Editorial); opening something is recorded as opening it and never read as clinical interest or prescribing intent; the activity switch is off until the doctor turns it on; never label anything "Recommended for you". Details in `ARCHITECTURE.md`.

## Details that carry information
The header shows the Jamjoom Pharma logo alone (no "HCP Portal" label). A row opens with something that shows its kind from facts it already has: a date block (news, live), a small player tile with the length (sessions, video), a sheet with its version (documents). A live session leads with a date ticket and a running countdown, not an empty picture. Topic pages open with `.topic-hero`: title beside an illustration from `topic_art.py` (drawn in code, labelled, replaced by Jamjoom's approved image). Pointer-led motion (mark and iris lean, the lead card is lit) runs only with a mouse and never under reduced motion.

## Arabic and RTL
Logical properties everywhere; one `dir` attribute mirrors the layout, and the choice is remembered across pages. Not mirrored: player timeline, media icons, approved figures, the logo. Numerals (provisional, for Jamjoom to confirm): Western digits in both languages.

## Accessibility (target WCAG 2.2 AA; not yet tested with assistive technology)
Colour never the only signal. Visible focus. Skip link. Presentation Mode: focus to Return, page inert, Escape/Return/Back leave, focus returns to opener. Speech never starts with sound unasked, always captioned, always pausable.

## Content
Nothing invented. Missing content is labelled "Data Required from Jamjoom" (or "supplied by Jamjoom" in a title). Approved text is quoted, not reworded; JAM's own sentences are about the portal. Every approved statement shows a numbered source. Leaving scientific content is announced before and after. Anything not built says so in a toast.

## Files
See `ARCHITECTURE.md` section 2 for every file and its job. Design sources: `tokens.css` (values) · `portal.css`, `site.css`, `account.css`, `jam.css` (components) · `jam_mark.py` · `topic_art.py` · `img/brand/`. Run `python build.py` after editing `build.py` or anything in `content/`.

## Client-demo round (8 December 2026)

- **JAM beside the page.** On a desktop JAM is a fixed column at the end side; the page gives it room. It has two modes in one place, Ask and Explain this page, and keeps its animated mark (Concept B) in the header. On a phone it is a sheet with the same two modes.
- **Hero.** A night field in the brand blue with one warm accent. Headline, a question box that goes to JAM, three example questions, four counts. Beside it, an SVG illustration: a JAM-inspired symbol (plate, two cut bars, concentric and tilted rings) joined by thin curves to three module cards, with small lights travelling along the curves. Variation A "Hub" centres the symbol with glass cards; variation B "Orbits" sets it low at the start side with light cards riding wide orbits. Only transform, opacity and offset-distance animate.
- **Sessions.** 16:9 photographic covers, a status or duration chip on the cover, two-line description, speaker with portrait, one meta row. One live session is featured in a dark "On air" block.
- **Save.** Round, top end corner of the cover on cards; labelled pill beside the title on detail pages; filled brand blue when saved.
- **Demo markers.** Small, grey, uppercase tags. Present wherever content is fictional, never a banner.
- **News.** A featured story, a grid, and a reader with a serif body, a side list and newer/older links, all on one page.
- **Sign in.** Two panes: a brand pane (official white logo, JAM's mark, one line) over a darkened image, and the form. Demo access is a collapsed section under the form.

## Round 3 (8 December 2026)

- **Hero.** Variation A "Hub" is final. No comparison switch.
- **Illustrations in place of missing images.** Line drawings in the brand blue on a pale field, 4:3 like a pack cover, one per pharmaceutical form (tablet, capsule, eye drops, tube, vial, bottle, sachet, and a neutral molecule where the name states no form). They show no pack, name or label and carry an "Illustration" tag, so they cannot be read as official packaging. News without a picture uses an abstract 16:9 cover in the night-blue of the hero.
- **JAM chat.** The header keeps one control, spoken replies. The input row is microphone, field, send.
