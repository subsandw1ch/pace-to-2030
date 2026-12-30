"""Turn the SDSN Sustainable Development Report workbook into the site's data files.
Usage: python3 prep.py SDR2025-data.xlsx site/data
Works on any edition with the same sheet layout; the edition year is read from the file."""
import pandas as pd,numpy as np,json,sys,re
f,out=sys.argv[1:3]
x=pd.ExcelFile(f); sheet=[s for s in x.sheet_names if re.match(r'SDR\d{4} Data',s)][0]; ED=int(sheet[3:7])
b=x.parse('Backdated SDG Index'); d=x.parse(sheet); c=x.parse('Codebook')
Y0,Y1=int(b.year.min()),int(b.year.max()); G=[f'goal{i}' for i in range(1,18)]; COL=['sdgi_s']+G
num=lambda v,n=1: None if pd.isna(v) else round(float(v),n)
D=d.set_index('Country Code ISO3'); rk=f'{ED} SDG Index Rank'
arrow={'↑':'up','➚':'some','→':'flat','↓':'down'}
rows=[]
for i,g in b.groupby('id'):
    g=g.set_index('year').reindex(range(Y0,Y1+1)); r=D.loc[i] if i in D.index else None
    agg=str(i).startswith('_')
    if r is None: continue
    o=dict(i=i,n=str(g.Country.dropna().iloc[0]),agg=agg,
      r=None if agg or pd.isna(r['Regions used for the SDR']) else r['Regions used for the SDR'],
      p=num(r['Population in 2024'],0),k=num(r[rk],0),
      d=[None if pd.isna(r[f'Goal {q} Dash']) else str(r[f'Goal {q} Dash']) for q in range(1,18)],
      t=[arrow.get(str(r[f'Goal {q} Trend']).strip()) for q in range(1,18)],
      h=[[num(v) for v in g[k]] for k in COL])
    rows.append(o)
dump=lambda n,L: open(f'{out}/{n}.json','w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':'),allow_nan=False) for r in L)+'\n]\n')
dump('scores',rows)
# indicators
ind=[];cols=list(d.columns)
for _,r in c.iterrows():
    code=r.IndCode; y=f'Year: {code}'
    if y not in cols: print('skip',code);continue
    ind.append(dict(c=code,g=int(r.SDG),n=str(r.Indicator).strip(),s=str(r.Source).strip(),o=num(r['Optimum (= 100)'],3) if not isinstance(r['Optimum (= 100)'],str) else None,
      l=num(r['Lower Bound (=0)'],3) if not isinstance(r['Lower Bound (=0)'],str) else None,_v=cols[cols.index(y)-1]))
vals=[]
for i,r in D.iterrows():
    if str(i).startswith('_'): continue
    m={}
    for q in ind:
        k=q['c']; v=r[q['_v']]
        if pd.isna(v): continue
        ns=r.get(f'Normalized Score: {k}')
        if ns is None or pd.isna(ns): continue
        yr=r[f'Year: {k}']; im=r.get(f'Imputation: {k}')
        m[k]=[num(v,3),None if pd.isna(yr) else int(yr),num(ns),0 if im is None or pd.isna(im) else 1]
    vals.append(dict(i=i,v=m))
for q in ind:q.pop('_v')
dump('indicators',ind);dump('values',vals)
# backtest: 10-year trend, damped by half
ids=[r['i'] for r in rows if r['k']]; H=2030-Y1;N=10;DAMP=.5
xs=np.arange(N)-(N-1)/2; e={k:[] for k in COL}; e0={k:[] for k in COL};full={k:[] for k in COL}; cover={}
for k in COL:
    M=b[b.id.isin(ids)].pivot(index='id',columns='year',values=k).dropna()
    for o in range(Y0+N-1,Y1-H+1):
        s=(M[[o-N+1+j for j in range(N)]].values*xs).sum(1)/(xs**2).sum()
        t=M[o+H]
        for L,q in((e,DAMP),(e0,0),(full,1)): L[k]+=list((np.clip(M[o]+s*H*q,0,100)-t).abs())
al=lambda L:round(float(np.mean([v for k in G for v in L[k]])),2)
meta=dict(edition=ED,y0=Y0,y1=Y1,n=N,damp=DAMP,p80=[round(float(np.quantile(e[k],.8)),1) for k in COL],
  goals=dict(ours=al(e),flat=al(e0),full=al(full)),index=dict(ours=round(float(np.mean(e['sdgi_s'])),2),flat=round(float(np.mean(e0['sdgi_s'])),2),full=round(float(np.mean(full['sdgi_s'])),2)),
  tests=sum(len(e[k]) for k in G),origins=[Y0+N-1,Y1-H])
dump('meta',[meta]);print(meta)
print(len(rows),len(ids),len(ind),sum(len(v['v']) for v in vals))
def proj(h):
    a=np.array(h[-N:],float); s=(a*xs).sum()/(xs**2).sum(); return min(100,max(0,h[-1]+s*H*DAMP))
R=[r for r in rows if r['k']]
for fin in(80,85,90,95):
    now=pr=tot=0
    for r in R:
        for h in r['h'][1:]:
            if None in h[-N:]: continue
            tot+=1;now+=h[-1]>=fin;pr+=proj(h)>=fin
    print(fin,now,pr,tot)
w=[r for r in rows if r['i']=='_World'][0]
for j,h in enumerate(w['h']): print(j,h[15],h[-1],round(proj(h),1),end=' | ')
