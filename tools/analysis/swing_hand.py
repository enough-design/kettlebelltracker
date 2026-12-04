# A8 (4 Dec): does a one-hand swing show the hand? Per swing window (between |a| peaks): principal rotation axis and corr(gy, gx).
# Usage: python3 tools/analysis/swing_hand.py data/raw/<file> 3,4,9,10,11,12
import csv,collections,sys,numpy as np
from scipy.signal import find_peaks
f=sys.argv[1]; sets=sys.argv[2].split(',')
S=collections.OrderedDict()
for r in csv.DictReader(open(f)):
    if r['phase']!='work': continue
    S.setdefault(r['set'],[]).append(r)
for s in sets:
    rows=S[s]; t=np.array([float(r['ms']) for r in rows])/1000
    a=np.array([[float(r[k]) for k in ('ax','ay','az')] for r in rows])/1000
    g=np.array([[float(r[k]) for k in ('gx','gy','gz')] for r in rows])
    dt=np.median(np.diff(t))
    am=np.linalg.norm(a,axis=1)
    # swing = between successive |a| maxima at bottom (>1.5g)
    pk,_=find_peaks(am,height=1.5,distance=int(0.6/dt))
    res=[]
    for i in range(len(pk)-1):
        w=slice(pk[i],pk[i+1]); G=g[w]
        if len(G)<20 or len(G)>200: continue
        # principal rotation axis
        u,sv,vt=np.linalg.svd(G-0,full_matrices=False); ax=vt[0]
        if ax[1]<0: ax=-ax
        # correlation of gz with gy, gx with gy
        cz=np.corrcoef(G[:,1],G[:,2])[0,1]; cx=np.corrcoef(G[:,1],G[:,0])[0,1]
        # correlation gz with gx
        czx=np.corrcoef(G[:,0],G[:,2])[0,1]
        res.append([*ax,cx,cz,czx])
    r=np.array(res)
    sg=lambda c: ''.join('+' if v>0 else '-' for v in c)
    print(f"set {s:2s} {rows[0]['set_description'].strip()[:22]:22s} n={len(r):2d} axis x/y/z {r[:,0].mean():5.2f} {r[:,1].mean():5.2f} {r[:,2].mean():5.2f}  corr(gy,gx) {np.median(r[:,3]):5.2f} corr(gy,gz) {np.median(r[:,4]):5.2f} corr(gx,gz) {np.median(r[:,5]):5.2f}  gx~gy per swing {sg(r[:,3])} minabs {np.min(np.abs(r[:,3])):.2f} axis-x min/max {r[:,0].min():.2f} {r[:,0].max():.2f}")
