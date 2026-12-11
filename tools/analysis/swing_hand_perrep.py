# Per-swing hand read (A8): principal rotation axis tilt (x) in +/-0.75 s around each firmware rep; R < -0.12 < two-hand < 0.12 < L (back face).
# Usage: python3 tools/analysis/swing_hand_perrep.py <raw csv, one Nano session (no restart)> <harness dumprepsat csv> <sets>
import csv,sys,numpy as np
f,repf,sets=sys.argv[1],sys.argv[2],sys.argv[3].split(',')
rows=[r for r in csv.DictReader(open(f))]
reps=[int(l.split(',')[0]) for l in open(repf)]
for s in sets:
    w=[r for r in rows if r['set']==s and r['phase']=='work']
    t=np.array([int(r['ms']) for r in w]); g=np.array([[float(r[k]) for k in('gx','gy','gz')] for r in w])
    R=[m for m in reps if t[0]<=m<=t[-1]]
    out=[]
    for i,m in enumerate(R):
        sel=(t>=m-750)&(t<m+750); G=g[sel]
        u,sv,vt=np.linalg.svd(G,full_matrices=False); ax=vt[0]; ax=ax if ax[1]>0 else -ax
        out.append(ax[0])
    lab=''.join('L' if x>0.12 else 'R' if x<-0.12 else '2' for x in out)
    print(f"set {s:2s} {w[0]['set_description'].strip()[:16]:16s} n={len(R):2d} {lab}  tilt: "+' '.join(f'{x:+.2f}' for x in out))
