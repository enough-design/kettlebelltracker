import json,numpy as np,collections
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
lab=json.load(open('/tmp/sq/lab.json'))
# neighbour features within the set
by=collections.defaultdict(list)
for x in lab: by[(x['f'],x['s'])].append(x)
for k,xs in by.items():
    xs.sort(key=lambda x:x['t'])
    for x in xs:
        nb=[o for o in xs if o is not x and abs(o['t']-x['t'])<2.2]
        x['nNear']=len(nb); x['deeperNear']=1 if any(o['d3']>x['d3'] for o in nb) else 0
        x['nearDiff']=max([o['d3']-x['d3'] for o in nb],default=-1)
F=['d1','d2','d3','dL1','dR1','dL2','dR2','dL3','dR3','width','gMean','gMax','gMean5','avUp','avDn','twist','sinceBurst','toBurst','sincePress','toPress','belowPressB','belowPressA','nNear','deeperNear','nearDiff','rackB','rackA','rackMin','rackMax','lowerNear']
def ses(x):
    f=x['f']
    if 'auto-test_2026-12-16' in f: return f+('#a' if x['s']<=6 else '#b')
    if x['kind']=='autoold': return f
    return f
sessions=sorted(set(ses(x) for x in lab))
truth=collections.Counter(); 
for x in lab: truth[(x['f'],x['s'])]+=x['y']
kinds={(x['f'],x['s']):x['kind'] for x in lab}
def run(mk,F,thr=0.5):
    p={}
    for s in sessions:
        tr=[x for x in lab if ses(x)!=s]; te=[x for x in lab if ses(x)==s]
        m=mk().fit(np.array([[x[k] for k in F] for x in tr]),[x['y'] for x in tr])
        for x,v in zip(te,m.predict_proba(np.array([[x[k] for k in F] for x in te]))[:,1]): p[id(x)]=v
    cnt=collections.Counter(); wrong=0
    for k,xs in by.items():
        pos=sorted([x for x in xs if p[id(x)]>=thr],key=lambda x:-p[id(x)]); kept=[]
        for x in pos:
            if all(abs(x['t']-o['t'])>=1.0 for o in kept): kept.append(x)
        cnt[k]=len(kept)
    res=collections.defaultdict(lambda:[0,0,0])
    for k in by:
        r=res[kinds[k]]; r[0]+=1; r[1]+= cnt[k]==truth[k]; r[2]+=abs(cnt[k]-truth[k])
    fp=sum(1 for x in lab if x['y']==0 and p[id(x)]>=thr); fn=sum(1 for x in lab if x['y']==1 and p[id(x)]<thr)
    return res,fp,fn
for name,mk in [][:0] and [('logistic',lambda: make_pipeline(StandardScaler(),LogisticRegression(max_iter=3000,class_weight='balanced'))),
                ('boosted',lambda: GradientBoostingClassifier(n_estimators=200,max_depth=3,learning_rate=0.1))]:
    res,fp,fn=run(mk,F)
    print(name,'dip errors: false squats',fp,'missed',fn,'|',' '.join(f"{k}: exact {v[1]}/{v[0]} (count err {v[2]})" for k,v in sorted(res.items())))
print('--- hybrid: rules, model overrules when sure')
def hybrid(mk,F,hi,lo):
    p={}
    for s in sessions:
        tr=[x for x in lab if ses(x)!=s]; te=[x for x in lab if ses(x)==s]
        m=mk().fit(np.array([[x[k] for k in F] for x in tr]),[x['y'] for x in tr])
        for x,v in zip(te,m.predict_proba(np.array([[x[k] for k in F] for x in te]))[:,1]): p[id(x)]=v
    res=collections.defaultdict(lambda:[0,0,0]); 
    for k,xs in by.items():
        dec=[x for x in xs if (x['rule'] and p[id(x)]>lo) or (not x['rule'] and p[id(x)]>=hi)]
        dec.sort(key=lambda x:-p[id(x)]); kept=[]
        for x in dec:
            if all(abs(x['t']-o['t'])>=1.0 for o in kept): kept.append(x)
        c=len(kept); r=res[kinds[k]]; r[0]+=1; r[1]+= c==truth[k]; r[2]+=abs(c-truth[k])
    return res
base=collections.defaultdict(lambda:[0,0,0])
for k,xs in by.items():
    c=sum(x['rule'] for x in xs); r=base[kinds[k]]; r[0]+=1; r[1]+=c==truth[k]; r[2]+=abs(c-truth[k])
print('RULES ONLY:',' '.join(f"{k}: exact {v[1]}/{v[0]} (err {v[2]})" for k,v in sorted(base.items())))
mkb=lambda: GradientBoostingClassifier(n_estimators=200,max_depth=3,learning_rate=0.1)
for hi in (0.8,0.9):
    for lo in (0.05,0.2):
        res=hybrid(mkb,F,hi,lo); print(f'hybrid hi{hi} lo{lo}:',' '.join(f"{k}: exact {v[1]}/{v[0]} (err {v[2]})" for k,v in sorted(res.items())))
