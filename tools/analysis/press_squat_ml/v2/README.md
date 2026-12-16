# Press / squat model v2 (16 Dec 2026): retrained with Auto reps

- dumpauto.js: every hump in the 16 Dec Auto files; label.py: labels from James's set notes (cleans split each set; within a stretch the
  presses are the most-twisted humps; 8 close stretches settled by hand from the order, 2 left out). 254 humps, 92 presses.
- dumpall.js: features for the old Press-mode sets and the Auto humps, plus sinceBurst / toBurst (seconds since the last and to the next
  clean-sized burst, capped at 5). cv2.py: leave-one-session-out (Auto files split into halves as sessions) and the tuning grid.
- Chosen: logistic regression, 18 features, Auto reps weighted 0.3, no class weights, C = 1. Cross-validated: old pure presses lost 5
  (v1 6), old squats read as presses 3 (5), old mixed count error 2 (2), Auto labelled reps wrong 3/180 (7), Auto sets exact 13/21 (10).
- In the page: Auto presses 220/241 (219), Press mode 73/77 (72); squats 235/246 (236). The twist rule still decides reps within
  2.5 s after a clean (without it Auto presses 217).
- Not the model: most remaining Auto press errors happen before it (gates.js): fast presses twisting 83-102 deg about the handle fail
  the press gate (nx < 80), and extras 1-1.3 s after a clean. Changing those limits (nx 115, guard 1.3 s) gained nothing overall.
