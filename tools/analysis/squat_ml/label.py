import json
A='kb_raw_12kg-auto-test_2026-12-16-10-24-35.csv'; B='kb_raw_12kg-auto-test_2026-12-16-11-08-39.csv'; C='kb_raw_12kg-auto-test_2026-12-16-11-39-58.csv'
SEG={(A,1):[1],(A,2):[2,0,2,0,0],(A,3):[2,0,2,0,0],(A,4):[0]*5+[5],(A,5):[0]*5+[6],(A,6):[1]*5,(A,7):[1]*5,(A,8):[5],(A,9):[6],
 (B,1):[10],(B,2):[10],(B,3):[0],(B,4):[0],(B,5):[1]*5,(B,6):[1]*5,(B,7):[0]*9+[5],(B,8):[0]*9+[5],(B,10):[1]*4,(B,11):[1]*4,(B,12):[1]*4,(B,13):[1]*5,
 (C,1):[1]*10,(C,2):[1]*8,(C,3):[1]*7,(C,4):[1]*5,(C,5):[10],(C,6):[10],(C,7):[0],(C,9):[0]}
d=json.load(open('/tmp/sq/cands.json')); out=[]; flags=[]; skipped=0
for e in d:
    if e['kind']=='auto':
        seg=SEG[(e['f'],e['s'])]
        if len(e['cl'])!=len(seg): flags.append(f"{e['f'][-12:-4]} s{e['s']}: cleans {len(e['cl'])} vs {len(seg)} (skipped)"); skipped+=1; continue
        bounds=[(c, e['cl'][i+1] if i+1<len(e['cl']) else e['end']+1, seg[i]) for i,c in enumerate(e['cl'])]
    else:
        if not e['cl']: bounds=[(-1e9,e['end']+1,e['n'])]
        else: bounds=[(e['cl'][0],e['end']+1,e['n'])]
    pre=[x for x in e['dips'] if e['cl'] and x['t']<e['cl'][0]]
    for x in pre: out.append({**x,'f':e['f'],'s':e['s'],'kind':e['kind'],'y':0})
    for (a,b,m) in bounds:
        cand=[x for x in e['dips'] if a<=x['t']<b]
        # the bell going down to the hang just before a clean is not a squat (and the clean's own motion just after it)
        elig=[x for x in cand if not any(0<=c-x['t']<1.5 or 0<=x['t']-c<1.0 for c in e['cl'])]
        sep=1.2 if m>=5 else 2.0
        chosen=[]
        for x in sorted(elig,key=lambda x:-x['d3']):
            if len(chosen)>=m: break
            if all(abs(x['t']-c['t'])>=sep for c in chosen): chosen.append(x)
        if len(chosen)<m: flags.append(f"{e['f'][7:40]} s{e['s']} seg@{a:.0f}: {m} squats, only {len(chosen)} candidates")
        if m and chosen and min(c['d3'] for c in chosen)<0.4: flags.append(f"{e['f'][7:40]} s{e['s']} seg@{a:.0f}: shallow chosen {min(c['d3'] for c in chosen):.2f}")
        ids=set(id(c) for c in chosen)
        for x in cand: out.append({**x,'f':e['f'],'s':e['s'],'kind':e['kind'],'y':1 if id(x) in ids else 0})
print('dips',len(out),'squats',sum(x['y'] for x in out),'sets skipped',skipped)
print('\n'.join(flags[:40]),'\n...',len(flags),'flags')
json.dump(out,open('/tmp/sq/lab.json','w'))
