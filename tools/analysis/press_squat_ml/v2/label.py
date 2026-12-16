import json
A='kb_raw_12kg-auto-test_2026-12-16-10-24-35.csv'; B='kb_raw_12kg-auto-test_2026-12-16-11-08-39.csv'
def rep(seq,n): return [list(seq) for _ in range(n)]
SEG={ # list of segments after each clean, each a list of 'S'/'P'
 (A,1):[['S','P']], (A,2):[['S','S','P','P'],[],['S','S','P','P'],[],[]], (A,3):[['S','S','P','P'],[],['S','S','P','P'],[],[]],
 (A,4):[[]]*5+[['S']*5+['P']*5], (A,5):[[]]*5+[['S']*6+['P']*6], (A,6):rep('SP',5), (A,7):rep('SP',5), (A,8):[['S']*5+['P']*5], (A,9):[list('SSPP'*3)],
 (B,1):[['S']*10],(B,2):[['S']*10],(B,3):[['P']*10],(B,4):[['P']*10],(B,5):rep('SP',5),(B,6):rep('SP',5),(B,7):[[]]*9+[['S']*5+['P']*5],(B,8):[[]]*9+[['S']*5+['P']*5],
 (B,10):rep('PS',4),(B,11):rep('PS',4),(B,12):rep('PS',4),(B,13):rep('PS',5)}
d=json.load(open('/tmp/ml2/auto_humps.json'))
OVR={('10-24-35',3,2):[47.8,53.8],('10-24-35',6,2):[42.2],('10-24-35',6,3):[53.6],('10-24-35',7,0):[17.5],('11-08-39',5,0):'skip',('11-08-39',6,1):[29.5],('11-08-39',7,9):'skip',('11-08-39',8,9):[55.2,58.7,63.2,66.8,71.2]}
lab=[];flags=[]
for e in d:
    key=(e['f'],e['s'])
    if key not in SEG: continue
    seg=SEG[key]; cl=e['cl']
    if len(cl)!=len(seg): flags.append(f"{key[0][-12:-4]} set {e['s']}: cleans {len(cl)} vs notes {len(seg)}"); continue
    for i,c in enumerate(cl):
        t1=cl[i+1] if i+1<len(cl) else e['end']+1
        cand=[h for h in e['H'] if c+0.9<h['t']<t1-0.2]   # skip the clean's own top
        k=seg[i].count('P')
        ov=OVR.get((key[0][-12:-4],e['s'],i))
        if ov=='skip': continue
        srt=sorted(cand,key=lambda h:-h['twist'])
        P=set(id(h) for h in srt[:k]) if ov is None else set(id(h) for h in cand if any(abs(h['t']-t)<0.15 for t in ov))
        if ov is not None: srt=[]
        if k and len(srt)>k and srt[k-1]['twist']-srt[k]['twist']<15: flags.append(f"{key[0][-12:-4]} set {e['s']} seg {i}: P min twist {srt[k-1]['twist']:.0f} vs next {srt[k]['twist']:.0f}")
        if k>len(srt): flags.append(f"{key[0][-12:-4]} set {e['s']} seg {i}: {k} presses but {len(srt)} humps")
        for h in cand: lab.append({**h,'f':e['f'],'s':e['s'],'seg':i,'y':1 if id(h) in P else 0,'afterC':h['t']-c,'beforeC':(t1-h['t']) if i+1<len(cl) else 99})
print('labelled humps',len(lab),'presses',sum(x['y'] for x in lab))
print('\n'.join(flags))
json.dump(lab,open('/tmp/ml2/auto_lab.json','w'))
# how does the current page do on these labels?
cur_wrong=[x for x in lab if x['press']!=bool(x['y'])]
print('current page: presses missed',sum(1 for x in cur_wrong if x['y']),' non-presses counted',sum(1 for x in cur_wrong if not x['y']))
