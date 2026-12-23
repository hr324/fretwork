# Fretwork

A small offline-first guitar practice toolkit. Version 0.4 includes relative pitch, chord recognition, triad and arpeggio fretboard drills.

## Quick start

**Prebuilt download:** unzip the release, keep its folders together, and double-click `Start Fretwork.cmd` on Windows. It uses Node.js (or Python 3 if Node.js is missing) to start a loopback-only web server. Then open **http://127.0.0.1:4173**. Keep the terminal open during practice. On macOS/Linux/WSL, run `node scripts/serve.mjs` from the extracted folder (or `python3 scripts/serve.py`).

**Source checkout:** install Node.js 22.12+ (Node 22 LTS or newer), then:

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:4173. After the build, practice works without internet access. The local server binds only to 127.0.0.1. Use the same URL and browser profile each time so you retain your history.

For development, run `npm run dev`. Run `npm test` to execute unit tests. For an optional browser smoke test, install Python Playwright (`python -m pip install playwright && python -m playwright install chromium`), start the compiled app in a separate terminal, and run `python tests/smoke.py`. Set `CHROMIUM_PATH` if using a system Chromium binary.

## Exercises

- **Intervals:** all 13 distances from unison to octave. Select any set of intervals; choose ascending, descending, together (harmonic), or mixed. Each question picks a random pitch and interval.
- **Chord qualities:** major, minor, diminished, augmented, major 7, minor 7, dominant 7, half-diminished 7, diminished 7. Play notes together or as ascending arpeggios, or mix both. Voicings are root-position and close-position.
- **Sound:** real [Salamander grand piano recordings](public/audio/piano/ATTRIBUTION.md) and [FreePats clean jazz electric guitar recordings](public/audio/guitar/ATTRIBUTION.md) are bundled locally. There is adjustable volume and unlimited replay.
- **Triad trainer:** random major/minor triads on selected adjacent string sets, optional inversion prompts, and a 30–240 BPM metronome with tap tempo, pause and volume. Advance manually (N) or automatically after a configurable number of beats. Your triad settings persist separately; the drill is self-assessed, with no microphone or automatic scoring.
- **Arpeggio trainer:** randomized roots, any of the nine chord qualities, and selectable low E, A and D root strings. Optionally specify ascending or descending (descending returns to the indicated root string). Manual advancement and no direction restriction are the defaults. Shares the triad trainer’s metronome and automatic beat-based advancement, with independently saved preferences. Choose your own fret and shape; practice is self-assessed.
- **Progress:** every submitted answer is saved automatically to browser local storage. See accuracy by interval or chord, confusion matrices and consecutive blocks of ten answers within sessions. Filter all statistics by the last 24 hours, 7 days, 30 days or all time and by actual playback mode. Export a JSON backup. Clearing browser/site data erases this history. The export is a readable backup; direct import is not yet implemented.

### Keyboard

| Key | Action |
| --- | --- |
| 1–9, 0 | Choose options 1–10 |
| R | Replay current sound |
| N | Next question after answering |

In both fretboard trainers, N advances immediately and Space toggles the metronome when focus is outside interactive controls. All controls also work with standard mouse and keyboard navigation. For exercises with more than ten answers, select the remaining options by clicking or tabbing to them.

## Design and extensibility

React and TypeScript with Vite, standard CSS and browser Web Audio. No backend database, runtime third-party services, accounts or tracking. All audio recordings are served locally. The source is separated into musical definitions and exercise generation, the sound engine, the history store, and UI features.

- `src/domain/music.ts`: interval/chord vocabulary and question generation.
- `src/domain/history.ts`: versioned local persistence and statistics.
- `src/domain/triads.ts` and `src/domain/arpeggios.ts`: drill-specific prompt generation and local settings.
- `src/domain/drill.ts`: shared timing, prompt progression and settings validation.
- `src/features/FretboardDrill.tsx`: shared fretboard drill UI, lifecycle and metronome controls.
- `src/audio/metronome.ts`: audio-clock click scheduling.
- `src/domain/analytics.ts`: time filters, confusion matrices and session trends.
- `src/audio/engine.ts`: scheduling, shared sample caching and cancellation.
- `src/audio/piano.ts`: recorded piano sample mapping.
- `src/audio/guitar.ts`: recorded electric guitar sample mapping.
- `src/audio/sampler.ts`: shared sample selection, loading and peak normalisation.
- `src/features/`: trainer, settings and history views.
- `src/App.tsx`: exercise lifecycle and navigation.
- `tests/`: music, audio and persistence regression tests.

Future features such as functional ear training and further fretboard drills can be added as independent feature modules.

## Notes

A harmonic unison is a single audible pitch. Both instruments layer real single-note recordings at a fixed velocity. The electric guitar uses a clean jazz tone and does not simulate a particular fretboard fingering or strumming pattern. The app focuses on pitch recognition rather than identifying voicings/inversions or functional harmony.

Local history is private and browser-specific; it never goes into the repository. Updating the build keeps the same storage key and schema.

## Updating an existing checkout

End your session, optionally export a history backup from Progress, stop the server, then run:

```sh
git pull
npm run build
```

Run `npm ci` too if dependencies change in a later update. Launch as usual. Keep using the same browser profile and exactly `http://127.0.0.1:4173`; other addresses/ports or private browsing use separate storage. Do not clear browser site data.
