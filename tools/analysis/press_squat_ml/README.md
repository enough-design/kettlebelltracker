# Press vs racked squat: features and a small model (15 Dec 2026)

1. Make the analysis copy of the page with a switch for the squat rule (from the repo root):
   python3 - <<'X'
   s=open('index.html').read()
   s=s.replace("function squatLike(s, z, k) { const w","function squatLike(s, z, k) { if (window.__noSquat) return false; const w")
   s=s.replace("const OHP = { finalReps,","const OHP = { squatLike, finalReps,")
   open('_ana.html','w').write(s)
   X
2. node tools/analysis/press_squat_ml/dump.js  (writes /tmp/ml/feats.json: every Press-mode rep candidate with the squat rule off;
   pure press sets P, pure squat sets S, mixed sets M with their press count)
3. cd /tmp/ml && python3 cv.py   (leave-one-session-out; logistic regression and boosted trees on feature groups)
   python3 err.py                (the reps it gets wrong, and the weights)

Result 15 Dec (399 press reps, 136 squat reps, 12 mixed sets): current twist rule: presses lost 4, squats counted 10, mixed-set count
error 7. Logistic regression on 16 features: 6, 5, 2 (the 2 = end-of-set extras in 15 Dec 14:29 sets 8 and 9, not squats).
Strongest features: gyro activity about the board's y and z axes during the rep, twist about the vertical, mean turn rate.
Gyro-fused height relative to the rack (zero velocity at turning points, chained over the set) drifts by metres: not usable.
