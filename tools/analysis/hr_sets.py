# Heart rate per set from a kb_hr CSV (12 Dec): data quality, then per set start / avg / peak / end bpm, when the peak came
# relative to the set end, and the fall 60 s after the set (if the rest was that long).
# Usage: python3 tools/analysis/hr_sets.py data/raw/kb_hr_<...>.csv data/raw/kb_raw_<...>.csv
import csv, sys, collections, numpy as np
H = [r for r in csv.DictReader(open(sys.argv[1]))]
R = [r for r in csv.DictReader(open(sys.argv[2]))]
t = np.array([int(r['t_epoch_ms']) for r in H]) / 1000; bpm = np.array([int(r['bpm']) if r['bpm'] else 0 for r in H])
ok = bpm > 0
nrr = sum(1 for r in H if r['rr_ms'].strip()); rr = [int(x) for r in H for x in r['rr_ms'].split()]
gaps = np.diff(t)
print(f"readings {len(H)} over {(t[-1]-t[0])/60:.1f} min, valid {ok.sum()}, contact column {collections.Counter(r['contact'] for r in H)}")
print(f"gap between readings: median {np.median(gaps):.2f} s, max {gaps.max():.1f} s, gaps >3 s: {(gaps>3).sum()}; readings with RR {nrr}, RR count {len(rr)}")
if rr:
    rr = np.array(rr); print(f"RR {rr.min()}..{rr.max()} ms; RR-implied bpm median {60000/np.median(rr):.0f}; RR <300 or >1500 ms: {((rr<300)|(rr>1500)).sum()}")
# set windows from the raw CSV
W = collections.OrderedDict()
for r in R:
    if r['phase'] == 'work': W.setdefault(r['set'], [int(r['t_epoch_ms'])/1000, 0, r['set_description'].strip()])[1] = int(r['t_epoch_ms'])/1000
sets = list(W.items())
print(f"{'set':>3} {'notes':24s} {'dur':>4} {'start':>5} {'avg':>4} {'peak':>4} {'pk vs end':>9} {'end':>4} {'+30s':>4} {'+60s':>4} {'drop60':>6} {'rest':>5}")
for i, (s, (t0, t1, d)) in enumerate(sets):
    at = lambda x: (bpm[ok][t[ok] <= x][-1] if (t[ok] <= x).any() else None)
    inw = ok & (t >= t0) & (t <= t1)
    nxt = sets[i+1][1][0] if i + 1 < len(sets) else t[-1]
    win = ok & (t >= t0) & (t <= min(nxt, t1 + 90))
    kpk = np.argmax(np.where(win, bpm, 0))
    e, a30, a60 = at(t1), (at(t1+30) if t1+30 <= nxt else None), (at(t1+60) if t1+60 <= nxt else None)
    f = lambda v: '-' if v is None else str(v)
    print(f"{s:>3} {d[:24]:24s} {t1-t0:4.0f} {f(at(t0)):>5} {bpm[inw].mean():4.0f} {bpm[kpk]:4d} {t[kpk]-t1:+8.0f}s {f(e):>4} {f(a30):>4} {f(a60):>4} {f(None if a60 is None else e-a60):>6} {nxt-t1:5.0f}")
