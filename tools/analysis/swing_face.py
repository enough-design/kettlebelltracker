# Which face is the Nano on? (12 Dec) Front vs back = the Nano turned 180 deg about the bell's vertical axis, so the spin about the
# handle (gy) flips sign. Measured just before each firmware rep (the float at the front top): the bell is swinging up and forward,
# so the sign of gy there is the same on every swing for one face. Per set: median gy over -0.6..-0.2 s before each rep, and the
# share of reps with that sign.
# Usage: python3 tools/analysis/swing_face.py <raw csv> <harness dumprepsat csv>   (one Nano session, no restart)
import csv, sys, collections, numpy as np
f, repf = sys.argv[1], sys.argv[2]
reps = [int(l.split(',')[0]) for l in open(repf)]
S = collections.OrderedDict()
for r in csv.DictReader(open(f)):
    if r['phase'] == 'work': S.setdefault(r['set'], []).append(r)
out = []
for s, rows in S.items():
    t = np.array([int(r['ms']) for r in rows]); g = np.array([float(r['gy']) for r in rows])
    v = [g[(t >= m - 600) & (t < m - 200)].mean() for m in reps if t[0] + 600 <= m <= t[-1]]
    if not v: out.append(f"{s}:-"); continue
    v = np.array(v); out.append(f"{s}:{np.median(v):+4.0f} {(np.sign(v) == np.sign(np.median(v))).mean():.0%} {rows[0]['set_description'].strip()[:10]}")
print(f.split('_')[-1][:19], ' | '.join(out))
