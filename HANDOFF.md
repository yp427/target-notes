# Chord Tones: handoff brief

Single-file iPhone web app (dark UI) for drilling 3rds and 5ths inside CAGED shapes. Build: `python3 build.py` concatenates `src/0*.js` into `dist/bundle.js` and inlines everything into `dist/index.html`. Host index.html and sw.js on GitHub Pages (mic and storage need https). Tests are in `test/` (Playwright with /usr/bin/google-chrome, local server `python3 -m http.server 8765 --directory dist`).

## Design (locked)
- Shapes in order: C, A, C+A; G, E, G+E; D, D+E. Blends use the union window. Keys avoid open strings. Hidden open-position mode in Settings > Advanced.
- Acoustic ceiling fret 12, electric 15. Major, minor or mix.
- Two separate tracks, evaluated separately.
  - Screen: seven untimed levels (roots, 3rds, 5ths, R then 3, R then 5, 3 then 5, R 3 5). Random shape and key per question, nothing marked, multi-note levels must be tapped in order. 10/20/30/40/50 questions, default 20. Pass = one set at 90% tap accuracy and at least 10 questions. Passing unlocks the next level. Retake any time.
  - Play: play 3rd/5th/mix, sweeps, then landing over a backing track. Timed 5/10/15 min packets. Mastery = 2 clean sessions in a row, 90% accuracy, under 2.0 s (+0.5 for play), 3+ keys; landings within 170 ms median. Mic pitch detection (YIN) or self-grade.
- Backing ladder: one chord, I-IV, ii-V-I, four-chord loops. Styles: jazz, lo-fi, R&B, funk. Tempo rises in 5 tiers per unit and rung. Optional anticipation landing on the swung "and" of 4.
- Logging with day/week/month summaries and rule-based interpretation. JSON/CSV export.

## Status
All stages built and tested headless (screen levels, ordering penalty, play drills, landing loops rungs 1-4, guided packets and mastery, pause/resume/restore/save/discard/replay, calibration flow, loudness). Not yet tested: band sound by ear, real guitar through the mic, speaker bleed, calibration values with a real mic.

## Open questions for the next session
1. Is 2 sessions at 90% the right play bar?
2. Which backing style needs the most work after listening?
3. Take recording next?
4. Should play steps use question counts instead of timed packets?

## Writing preferences for replies
Direct, concise. No "it's not X, it's Y", no em dashes, no rule of three, no filler or hedging, no appended follow-up questions.
