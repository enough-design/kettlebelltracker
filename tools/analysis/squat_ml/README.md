# Learned squat check for Auto (16 Dec 2026): tried, not shipped

dump.js: every dip of the height trace (prominence 0.12) in Squat-mode, Press-mode, all earlier Auto sets and the three 16 Dec Auto
files, with about 30 features (depth over 1-3 s windows, width, turn rate, twist about the vertical, vertical acceleration at the
bottom, time to / since the last clean-sized burst and press, the rack before / after as the slowest point between the last event and
the dip, neighbouring dips) and the current rule decision. Needs an analysis copy of the page exporting vertAcc (and squatCands for
parity.js). label.py: squats from the set notes (per stretch between cleans, deepest dips, at least 1.2 / 2.0 s apart; the dip down to
the hang in the 1.5 s before a clean is never the squat). cv.py: leave-one-session-out, per-dip models and the hybrid (rules, with the
model adding a squat at p >= hi and dropping one at p <= lo).

Results (3582 dips, 409 squats). Per-dip model alone: far worse than the rules outside the 16 Dec cycles. Hybrid, boosted trees,
hi 0.9 / lo 0.05: 16 Dec Auto sets exact 17 -> 19 of 29 (squats off 34 -> 22); earlier Auto 122/122; press-only 42/43; 15 Dec mixed
Press-mode 25 -> 27/27; Squat-mode sets counted by Auto 36 -> 35/36. In the page (trained on all, so optimistic) Auto squats exact
237/254 vs 239 for the rules alone. Not shipped: the gain is small and moves with the settings.

Why it struggles: in the clean / press / squat cycles each squat often shows as two dips 1-2 s apart (a pause or bounce at the
bottom); the shallower half is labelled not-a-squat and looks almost the same, so the model is unsure of both (real squats score
0.64-0.87 in sample). Ideas: more Auto cycle sessions; treat a squat as an event (merge dips first, then classify); the barometer
(height above / below the rack).
