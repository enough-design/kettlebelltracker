import json,numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
d=json.load(open('feats.json'))
F=['twist','twMax','gMean','gx','gy','gz','ctxTop','ctxBot','dwellTop','dwellBot','avUp','avDn','durUp','durDn','rise','fall']
files=sorted(set(e['f'] for e in d))
for f in files:
    tr=[(r,1 if e['kind']=='P' else 0) for e in d if e['f']!=f and e['kind'] in 'PS' for r in e['reps']]
    m=make_pipeline(StandardScaler(),LogisticRegression(class_weight='balanced',max_iter=2000)).fit(np.array([[r[k] for k in F] for r,_ in tr]),[y for _,y in tr])
    for e in d:
        if e['f']!=f or e['kind'] not in 'PS': continue
        for r in e['reps']:
            p=m.predict_proba(np.array([[r[k] for k in F]]))[0,1]
            if (p>=0.5)!=(e['kind']=='P'): print(e['kind'],f[7:40],'set',e['s'],f"t{r['t']:.1f} p={p:.2f} twist {r['twist']:.0f}/{r['twMax']:.0f} gMean {r['gMean']:.0f} ctxTop {r['ctxTop']:.2f} toEnd {r['toEnd']:.1f} idx {r['idx']}/{r['nReps']} cur={'S' if r['cur'] else 'P'}")
# coefficients on all data
X=np.array([[r[k] for k in F] for e in d if e['kind'] in 'PS' for r in e['reps']]); y=[1 if e['kind']=='P' else 0 for e in d if e['kind'] in 'PS' for r in e['reps']]
m=make_pipeline(StandardScaler(),LogisticRegression(class_weight='balanced',max_iter=2000)).fit(X,y)
print(sorted(zip(np.round(m[-1].coef_[0],2),F),key=lambda x:-abs(x[0])))
