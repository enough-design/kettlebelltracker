import json,numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
d=json.load(open('/tmp/ml2/all.json')); lab=json.load(open('/tmp/ml2/auto_lab.json'))
L={(x['f'],x['s'],round(x['t'],2)):x['y'] for x in lab}
F16=['twist','twMax','gMean','gx','gy','gz','ctxTop','ctxBot','dwellTop','dwellBot','avUp','avDn','durUp','durDn','rise','fall']
F18=F16+['sinceBurst','toBurst']
rows=[]  # (session, x-dict, y, kind, setkey, eligible)
for e in d:
    for r in e['reps']:
        if e['src']=='press':
            if e['kind'] in 'PS': rows.append((e['f'],r,1 if e['kind']=='P' else 0,'pure',(e['f'],e['s']),True))
            else: rows.append((e['f'],r,None,'mixed',(e['f'],e['s']),True))
        else:
            y=L.get((e['f'],e['s'],round(r['t'],2)))
            if r['feat']: rows.append((e['f']+'#'+str(e['s']<7 if '10-24' in e['f'] else e['s']<9),r,y,'auto',(e['f'],e['s']),r['press'] or r['squat']))
truthP={(e['f'],e['s']):e['truth'] for e in d if e['src']=='press' and e['kind']=='M'}
AT={}  # auto press truth per set
for x in lab: pass
import re
AUTO_TRUTH={'kb_raw_12kg-auto-test_2026-12-16-10-24-35.csv':{1:1,2:4,3:4,4:5,5:6,6:5,7:5,8:5,9:6},'kb_raw_12kg-auto-test_2026-12-16-11-08-39.csv':{1:0,2:0,3:10,4:10,5:5,6:5,7:5,8:5,10:4,11:4,12:4,13:5}}
sessions=sorted(set(r[0] for r in rows))
def evaluate(F,use_auto=True,C=1.0):
    pred={}
    for ses in sessions:
        tr=[r for r in rows if r[0]!=ses and r[2] is not None and (use_auto or r[3]!='auto')]
        X=np.array([[r[1][k] for k in F] for r in tr]); y=[r[2] for r in tr]
        m=make_pipeline(StandardScaler(),LogisticRegression(class_weight='balanced',max_iter=3000,C=C)).fit(X,y)
        te=[r for r in rows if r[0]==ses]
        if te:
            pp=m.predict_proba(np.array([[r[1][k] for k in F] for r in te]))[:,1]
            for r,v in zip(te,pp): pred[id(r[1])]=v
    return pred
def score(name,pr):
    pure=[r for r in rows if r[3]=='pure']; lostP=sum(1 for r in pure if r[2]==1 and pr(r)<0.5); keptS=sum(1 for r in pure if r[2]==0 and pr(r)>=0.5)
    mx={}
    for r in rows:
        if r[3]=='mixed': mx[r[4]]=mx.get(r[4],0)+(pr(r)>=0.5)
    merr=sum(abs(v-truthP[k]) for k,v in mx.items())
    al=[r for r in rows if r[3]=='auto' and r[2] is not None]; aerr=sum(1 for r in al if (pr(r)>=0.5)!=bool(r[2]))
    ac={}
    for r in rows:
        if r[3]=='auto' and r[5]: ac[r[4]]=ac.get(r[4],0)+(pr(r)>=0.5)
    aset=sum(abs(ac.get((f,s),0)-v) for f,sd in AUTO_TRUTH.items() for s,v in sd.items())
    aexact=sum(ac.get((f,s),0)==v for f,sd in AUTO_TRUTH.items() for s,v in sd.items())
    print(f"{name:34} pure: presses lost {lostP}, squats as press {keptS} | old mixed count err {merr} | Auto labelled reps wrong {aerr}/{len(al)} | Auto press count err {aset}, sets exact {aexact}/21")
score('current page (model 0.5)',lambda r:r[1]['p'])
for F,nm in ((F16,'16 feats'),(F18,'18 feats (+clean timing)')):
    for ua in (False,True):
        p=evaluate(F,ua); score(f"{nm}, {'with' if ua else 'without'} Auto reps",lambda r,p=p:p.get(id(r[1]),0.5))
print('--- tuning')
def evaluate_w(F,C,w_auto,cw):
    pred={}
    for ses in sessions:
        tr=[r for r in rows if r[0]!=ses and r[2] is not None]
        X=np.array([[r[1][k] for k in F] for r in tr]); y=[r[2] for r in tr]; sw=[w_auto if r[3]=='auto' else 1.0 for r in tr]
        m=make_pipeline(StandardScaler(),LogisticRegression(class_weight=cw,max_iter=3000,C=C)); m.fit(X,y,logisticregression__sample_weight=sw)
        te=[r for r in rows if r[0]==ses]
        if te:
            for r,v in zip(te,m.predict_proba(np.array([[r[1][k] for k in F] for r in te]))[:,1]): pred[id(r[1])]=v
    return pred
for C in (0.1,1,10):
  for wa in (0.3,1,3):
    for cw in ('balanced',None):
      p=evaluate_w(F18,C,wa,cw); score(f"18f C{C} wAuto{wa} {cw}",lambda r,p=p:p.get(id(r[1]),0.5))
