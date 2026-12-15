import json,numpy as np,sys
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
d=json.load(open('feats.json'))
SETS={
 'twist only':['twist','twMax'],
 'gyro+twist':['twist','twMax','gMean','gx','gy','gz'],
 'shape (no twist)':['gMean','gx','gy','gz','ctxTop','ctxBot','dwellTop','dwellBot','avUp','avDn','durUp','durDn','rise','fall'],
 'all':['twist','twMax','gMean','gx','gy','gz','ctxTop','ctxBot','dwellTop','dwellBot','avUp','avDn','durUp','durDn','rise','fall'],
}
def X(rs,F): return np.array([[r[f] for f in F] for r in rs])
files=sorted(set(e['f'] for e in d))
def run(F,mk):
    lostP=keptS=nP=nS=0; mixed=[]
    for f in files:
        tr=[r for e in d if e['f']!=f and e['kind'] in 'PS' for r in e['reps']]
        y=np.array([1 if e['kind']=='P' else 0 for e in d if e['f']!=f and e['kind'] in 'PS' for r in e['reps']])
        m=mk(); m.fit(X(tr,F),y)
        for e in d:
            if e['f']!=f or not e['reps']: continue
            pr=m.predict(X(e['reps'],F))
            if e['kind']=='P': lostP+=int((pr==0).sum()); nP+=len(pr)
            elif e['kind']=='S': keptS+=int((pr==1).sum()); nS+=len(pr)
            else: mixed.append((e['f'][7:30],e['s'],e['truth'],int(pr.sum()),sum(1-r['cur'] for r in e['reps']),len(e['reps'])))
    return lostP,nP,keptS,nS,mixed
models={'logistic':lambda: make_pipeline(StandardScaler(),LogisticRegression(class_weight='balanced',max_iter=2000,C=1.0)),
        'boosted':lambda: GradientBoostingClassifier(n_estimators=150,max_depth=2,learning_rate=0.1)}
# baseline current rule
lp=sum(r['cur'] for e in d if e['kind']=='P' for r in e['reps']); ks=sum(1-r['cur'] for e in d if e['kind']=='S' for r in e['reps'])
mixed_err=sum(abs(sum(1-r['cur'] for r in e['reps'])-e['truth']) for e in d if e['kind']=='M')
print(f"CURRENT RULE: presses lost {lp}, squats counted {ks}, mixed-set count error {mixed_err}")
for mn,mk in models.items():
  for sn,F in SETS.items():
    lostP,nP,keptS,nS,mixed=run(F,mk)
    err=sum(abs(m[3]-m[2]) for m in mixed)
    print(f"{mn:8} {sn:17}: presses lost {lostP}/{nP}, squats counted {keptS}/{nS}, mixed-set count error {err}  ", ' '.join(f"{m[2]}:{m[3]}" for m in mixed))
