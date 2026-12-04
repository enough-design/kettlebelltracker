"""Per-rep vertical travel from rest to rest (zero-velocity updates): splits each set at moments the bell is still, integrates the vertical
acceleration between them with zero speed at both ends, and reports how far the bell went up and down from where it started.
Run: python3 -I tools/analysis/rep_travel.py <raw csv> <set> [<set> ...]"""
import csv, math, sys
FS = 50
def load(path, s):
    R = [r for r in csv.DictReader(open(path)) if r['set'] == str(s) and r['phase'] == 'work']
    t0 = float(R[0]['t_epoch_ms'])
    t = [(float(r['t_epoch_ms']) - t0) / 1000 for r in R]
    a = [[float(r['ax']) / 1000, float(r['ay']) / 1000, float(r['az']) / 1000] for r in R]
    g = [math.hypot(float(r['gx']), float(r['gy']), float(r['gz'])) for r in R]
    return t, a, g
def segments(t, a, g, gyro_still=30, acc_still=0.08, min_len=0.12):
    still = [g[i] < gyro_still and abs(math.hypot(*a[i]) - 1) < acc_still for i in range(len(t))]
    runs, i = [], 0
    while i < len(t):
        if still[i]:
            j = i
            while j < len(t) and still[j]: j += 1
            if t[j - 1] - t[i] >= min_len: runs.append((i, j - 1))
            i = j
        else: i += 1
    return runs
def travel(t, a, i0, i1, grav):
    # vertical acceleration along the gravity direction measured during the rest before; integrate twice, remove linear speed drift
    m = math.hypot(*grav); u = [c / m for c in grav]
    av = [((a[i][0] * u[0] + a[i][1] * u[1] + a[i][2] * u[2]) - m) * 9.81 for i in range(i0, i1 + 1)]
    v = [0.0]
    for k in range(1, len(av)): v.append(v[-1] + (av[k] + av[k - 1]) / 2 / FS)
    n = len(v) - 1; v = [v[k] - v[n] * k / max(1, n) for k in range(len(v))]   # zero speed at both ends
    z = [0.0]
    for k in range(1, len(v)): z.append(z[-1] + (v[k] + v[k - 1]) / 2 / FS)
    return max(z), min(z), z[-1]
if __name__ == '__main__':
    path = sys.argv[1]
    for s in sys.argv[2:]:
        t, a, g = load(path, s)
        runs = segments(t, a, g)
        out = []
        for (p0, p1), (q0, q1) in zip(runs, runs[1:]):
            dur = t[q0] - t[p1]
            if dur < 0.6 or dur > 8: continue
            grav = [sum(a[i][c] for i in range(p0, p1 + 1)) / (p1 - p0 + 1) for c in range(3)]
            up, down, end = travel(t, a, p1, q0, grav)
            if up - down < 0.08: continue
            out.append('%.1f-%.1fs up%+3.0f down%+3.0f end%+3.0f cm' % (t[p1], t[q0], up * 100, down * 100, end * 100))
        print('set', s, '|', len(out), 'moves');
        for o in out: print('    ', o)
