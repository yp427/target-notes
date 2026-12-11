# targetnote: handoff brief (formerly Target Notes, before that Chord Tones)

Single-file iPhone web app (dark UI) for drilling 3rds and 5ths inside CAGED shapes. Build: `python3 build.py` concatenates `src/0*.js` into `dist/bundle.js` and inlines everything into `dist/index.html`. build.py also copies sw.js into dist. Host dist/ on GitHub Pages (mic and storage need https; a local file:// copy falls back to self-grading). Tests are in `test/` (Playwright with /usr/bin/google-chrome, local server `python3 -m http.server 8765 --directory dist`).

## Design (locked)
- Splash (once per launch, black, logo + wordmark + "A practice tool for CAGED", 3 s), then the title screen: pick a pathway, Screen or Guitar (two large tiles). How-it-works strip sits at the bottom of each pathway's Practice page. Tapping the header logo returns to the title screen. Home, Open and Settings show only that pathway. Switch from the home header or Settings.
- Every step has a first-time-user instruction (`how` in 05_program.js), shown on the home card, the step sheet and as a help line in each prompt.
- Guitar pathway shows no fretboard: landing drills use a scrolling slash-chart staff (chord symbols above, coloured R/3/5 target badges on the landing beat, fixed green playhead) and the next loop is built at the start of the current one so upcoming chords are always visible. Play/sweep prompts show a one-bar staff card with the chord symbol and the asked degree; the answer note name appears after the prompt resolves. Every non-landing prompt also shows a small horizontal CAGED diagram of the current position under the shape name (shape colours C red, A blue, G teal, E green, D yellow; pairs blend; roots as rings; Settings > Shape diagram: Always, After answer, Off). Chord symbols are spelled with sharps in sharp keys.
- Sessions are counted in prompts (10/20/30/40/50, default 20) on both pathways. No minute-based sessions. Note-timing rules stay.
- Shapes in order: C, A, C+A; G, E, G+E; D, D+E. Blends use the union window. Keys avoid open strings. Hidden open-position mode in Settings > Advanced.
- Acoustic ceiling fret 12, electric 15. Major, minor or mix.
- Two separate tracks, evaluated separately.
  - Screen: seven untimed levels (roots, 3rds, 5ths, R then 3, R then 5, 3 then 5, R 3 5). Random shape and key per question, nothing marked, multi-note levels must be tapped in order.  Pass = one set at 90% tap accuracy and at least 10 questions. Passing unlocks the next level. Retake any time.
  - Play: play 3rd/5th/mix, sweeps, then landing over a backing track. Sessions of N prompts (landings count as prompts), single step, no review or jam segments. Mastery = 2 clean sessions in a row, 90% accuracy, under 2.0 s (+0.5 for play), 3+ keys; landings within 170 ms median. Mic pitch detection (YIN) or self-grade.
- Backing ladder: one chord, I-IV, ii-V-I, four-chord loops. Styles: jazz, lo-fi, R&B, funk. Tempo rises in 5 tiers per unit and rung. Optional anticipation landing on the swung "and" of 4.
- Logging with day/week/month summaries and rule-based interpretation. JSON/CSV export.

## Status
All stages built and tested headless (screen levels, ordering penalty, play drills, landing loops rungs 1-4, guided packets and mastery, pause/resume/restore/save/discard/replay, calibration flow, loudness). Not yet tested: band sound by ear, real guitar through the mic, speaker bleed, calibration values with a real mic.

## Open questions for the next session
1. Is 2 sessions at 90% the right play bar?
2. Which backing style needs the most work after listening?
3. Take recording next?

## Writing preferences for replies
Direct, concise. No "it's not X, it's Y", no em dashes, no rule of three, no filler or hedging, no appended follow-up questions.

## Modes (2026-12-11)
- "Free" is now called **Open** in the UI (spiral tab icon). Internal ids stay `free` so saved sessions and exports keep working.
- "Find, then play" was removed. A saved session of it resumes as a plain play prompt.
- Open mode Position list ends with **Mixed** (every shape and pair, random), for screen and guitar drills.
- Degrees to ask for includes an opt-in **7** (major 7th on major chords, flat 7th on minor). Off by default, never part of the learning pathway or mastery.
- Sweeps: one direction per prompt, each octave of the degree once, exact octaves always (right note in the wrong octave neither advances nor counts as an error). The first third of a session is low to high, the next third high to low, then mixed, with a banner at each switch. 14 s timeout per prompt. The mic clock is synced at the start of each sweep (before this, notes were ignored for as long as the page had been open before audio started).
- Play prompts and sweeps change key every prompt (no repeats of the same key in a row).
