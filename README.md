# Kettlebell tracker

Arduino Nano 33 BLE Sense Rev2 stuck on a kettlebell, streaming live over Bluetooth to a Web Bluetooth page.
Live page: https://enough-design.github.io/kettlebelltracker/ (Chrome on Android / macOS).

| Path | What |
|---|---|
| `index.html` | The dashboard page (served by GitHub Pages). Single self-contained file. |
| `firmware/kb_tracker/kb_tracker.ino` | Nano firmware (v2). Libraries: ArduinoBLE, Arduino_BMI270_BMM150. |
| `data/raw/` | Raw CSV exports from the page: swing runs (12 and 20 kg, incl. a half-swing set and floor bangs) and overhead press captures (7.5, 12, 20 kg). The two 10 Nov files are early hand-held tests: `..._firmware-v1` is the first single-sample format (ms, ax..gz only, about 27 Hz, device clock jumps back 35 s at row 129) and `..._hand-swings-in-air_about-11` is the first file with phases (about 28 Hz, before batching). |
| `data/replays/` | Rep packets as hex JSON (for page tests) and rep dumps from the firmware replay. |
| `tools/harness2.cpp`, `tools/stubs/` | Compiles the real sketch against stub Arduino headers and replays a raw CSV through it. |
| `tools/analysis/` | Python scripts (pandas / numpy / scipy) used for tuning. |
| `tools/tests/` | Playwright page tests (headless Chromium). `viztest.js` replays recorded swing sets through the swing-trace angle model; `viztest_page.js` checks the trace card shows for Swings only. `userviewtest.js` walks a whole workout through the user view (simulator for swings and cleans, replayed press and Auto captures). `cleanviztest.js` replays the clean recordings through the clean dial (card for Cleans only, one tone per live clean, needle in the rack at each count). `hrtest.js` checks the optional heart-rate strap with a fake strap (parser, connect / drop / reconnect, set figures, both CSVs, user view). `limbtest.js` checks left / right: the hand of every labelled clean (live and final, incl. a mid-set switch), press and Auto hands, the swap switch, clean and press power, the balance maths and the CSV columns. `swinghandtest.js` replays every swing set with a noted hand and face (41 sets, 15 Nov - 12 Dec, both faces, 12 and 20 kg) in Swings mode and Auto and checks the hand of every swing (R, L or 2H) and the face of every set. |

## Heart rate (optional)
Press **Connect HR** (diagnostics) or **Connect** on the Heart rate card (user view Home) to add a chest strap with the standard Bluetooth Heart Rate service, e.g. a Polar H10. Without a strap the page works as before. If the Polar app on your phone is holding the strap, close it or turn on the H10's two-connections setting.

- Readings (about 1 a second) are timed on the page clock, the same clock as the raw CSV's `t_epoch_ms`, reps and set / rest times. A dropped strap reconnects by itself every 3 s until Disconnect.
- **Baseline HR** (diagnostics, next to Connect HR; 12 Dec): with the strap connected and no set running, stand still and press it. It records up to 2 minutes (press again to stop early; starting a set also stops it). Those readings get phase `baseline` and a baseline number in the HR CSV, so each session has a resting reference. At the end the Heart rate card shows the average and range and a strap check: **good** (at least 90% of the expected beats arrived, at most 5% of beat-to-beat intervals off by more than 30% from the bpm, bpm not stuck for over 15 s), **fair** (80% and 15%) or **poor**, with the reason. A poor strap reading means the set HR figures will not be trustworthy either: wet the electrodes and wear the strap snug just under the chest muscle.
- **HR CSV** (`kb_hr_...csv`, Export HR CSV; the user view's Export downloads it with the reps CSV): one row per reading. `t_epoch_ms, time, bpm, rr_ms` (beat-to-beat intervals in ms that came with the reading, space-separated, may be empty), `contact` (1 / 0 no skin contact, bpm not trusted / empty if not reported), `phase` (idle, work, rest, or baseline), `set, movement, bell_kg, session_name, description`, `baseline` (baseline number, empty otherwise).
- **Reps CSV**, new columns at the end (empty without a strap): `hr_at_rep` (latest reading at or before the rep, at most 3 s old), `set_hr_avg`, `set_hr_peak` (while the set ran), `set_hr_end` (at the moment the set ended), `rest_hr_drop60` (end bpm minus bpm 60 s after the set ended; blank if the next set started within 60 s or there is no reading). No-contact readings are left out of all of these.

Replay a CSV through the firmware logic:
`g++ -std=c++17 -I tools/stubs -I firmware/kb_tracker tools/harness2.cpp -o harness2 && ./harness2 <modes, see harness2.cpp>`

Design notes and decisions live in the claude.ai Project "Kettlebell tracker" (`kettlebell-tracker-notes.md`).
Firmware has not yet been tested on hardware beyond the page's rep/raw packets; thresholds validated on 12 kg and 20 kg only.

## Swing hand (12 Dec)
Swings mode and Auto read the hand of every swing: R, L or 2H (two hands). A one-hand swing turns the bell about a tilted axis, leaning one way for each hand; a two-hand swing hardly leans. The Nano can be on either face for swings: the page reads the face from the swing itself (the spin about the handle just before the float has opposite signs on the two faces) and flips the reading to match, so there is nothing to set. Cleans, presses, squats and snatches need the back face, so an Auto set with any of them is taken as back face. In Swings mode each swing's hand is known about 0.75 s after it is counted; in Auto at Rest. The reps CSV has it in `hand_detected` (and `hand` unless a hand was picked in the user view), the set label shows R, L, 2H or R+L (a switch, at least 2 swings each side), and one-hand swings go into the left / right comparison when they have a power figure. "Swap left / right" swaps swing hands too.
Blind tests: 304 of 305 one-hand swings read the right hand, every two-hand swing read two-hand, every mid-set switch seen. Known gap: the firmware's sweep angle for one-hand swings (130-290 deg) is outside the 40-135 deg the swing power needs, so most one-hand swings have no power figure yet.


## Racked squat: full squats only (12 Dec)
A squat counts only when the bell goes down at least 52 cm below the rack and comes back up (the depth on both sides of the bottom, from the height trace). Rack adjustments measured 6-16 cm, half-depth squats 19-41 cm, knee bends 25-49 cm; full squats 58-85 cm. Half-depth squats and knee bends are not counted (James, 12 Dec). The count at Rest is right on all 26 labelled sets. The live count shows each squat about 1.2 s after its bottom; in a set with no full squat (adjusting, half squats) it can show 1 or 2 for a while, because the height trace from only a few seconds of data reads small moves as deep and the live count never steps back. Rest puts the right count up.
