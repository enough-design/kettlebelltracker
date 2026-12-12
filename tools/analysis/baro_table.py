# Barometer table test (firmware v5, 12 Dec): bell on the floor, lifted onto a ~60 cm table, back to the floor, repeated.
# For each set: finds the still stretches (gyro under 10 dps and |a| within 0.05 g of 1 g for 2 s or more), takes the mean pressure of
# each, and reports the step between neighbouring stretches as height (11.8 Pa per metre), plus the noise within still stretches
# and any slow drift (first vs last floor stretch). Also: for sets with swings, how far the pressure moves during the swings.
# Usage: python3 tools/analysis/baro_table.py data/raw/kb_raw_<...>.csv [table height cm, default 60]
import csv, sys, collections, numpy as np
f = sys.argv[1]; H_TABLE = float(sys.argv[2]) / 100 if len(sys.argv) > 2 else 0.60
PA_PER_M = 11.8
S = collections.OrderedDict()
for r in csv.DictReader(open(f)):
    if r['phase'] != 'work' or not r.get('pressure_pa'): continue
    S.setdefault(r['set'], []).append(r)
if not S: sys.exit('no pressure_pa values: is the Nano on firmware v5, and was the raw CSV exported from the new page?')
for s, rows in S.items():
    t = np.array([int(r['ms']) for r in rows]) / 1000; t -= t[0]
    p = np.array([float(r['pressure_pa']) for r in rows])
    g = np.linalg.norm([[float(r[k]) for k in ('gx', 'gy', 'gz')] for r in rows], axis=1)
    a = np.linalg.norm([[float(r[k]) for k in ('ax', 'ay', 'az')] for r in rows], axis=1) / 1000
    still = (g < 10) & (np.abs(a - 1) < 0.05)
    runs, i = [], 0
    while i < len(t):
        if still[i]:
            j = i
            while j + 1 < len(t) and still[j + 1]: j += 1
            if t[j] - t[i] >= 2.0: runs.append((i, j))
            i = j + 1
        else: i += 1
    print(f"set {s} ({rows[0]['set_description'].strip()[:40]}): {t[-1]:.0f} s, {len(runs)} still stretches of 2 s or more")
    lv = []
    for i, j in runs:
        seg = p[i + 25: j - 25] if j - i > 60 else p[i:j + 1]   # skip 0.25 s each end (settling)
        lv.append((t[i], t[j], seg.mean(), seg.std()))
    for k, (a0, a1, m, sd) in enumerate(lv):
        step = '' if k == 0 else f"  step {(lv[k-1][2] - m) / PA_PER_M * 100:+6.1f} cm"
        print(f"   {a0:6.1f}-{a1:6.1f} s  {m:10.2f} Pa  noise {sd:4.2f} Pa ({sd / PA_PER_M * 100:4.1f} cm){step}")
    if len(lv) >= 3:
        steps = np.array([(lv[k-1][2] - lv[k][2]) / PA_PER_M for k in range(1, len(lv))])
        big = np.abs(steps[np.abs(steps) > H_TABLE / 2])
        if len(big): print(f"   lifts/lowers: {len(big)}, size {big.mean() * 100:.1f} cm average (sd {big.std() * 100:.1f} cm), expected {H_TABLE * 100:.0f} cm")
        low = [m for (_, _, m, _) in lv]; print(f"   drift, first to last still stretch: {(low[0] - low[-1]) / PA_PER_M * 100:+.1f} cm equivalent over {lv[-1][0] - lv[0][0]:.0f} s")
    moving = ~still
    if moving.mean() > 0.6:   # mostly moving: e.g. a swing set
        print(f"   moving set: pressure range {p.max() - p.min():.1f} Pa ({(p.max() - p.min()) / PA_PER_M * 100:.0f} cm equivalent), sd {p.std():.2f} Pa")
