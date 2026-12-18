"""Run with the PLACES JSON path and the prefix of 4 Census incorporated place pages.
2025 CDC PLACES https://data.cdc.gov/resource/vgc8-iyc4.json
Use $select=stateabbr,placefips,placename,locationname,totalpopulation followed by
the ordered metric fields below, $order=placefips, $limit=50000.
2020 https://tigerweb.geo.census.gov/arcgis/rest/services/Census2020/Places_CouSub_ConCity_SubMCD/MapServer/4/query
where=1=1 outFields=GEOID,NAME,POP100 orderByFields=GEOID returnGeometry=false
resultRecordCount=5000 resultOffset=0,5000,10000,15000 f=json
"""
import json, sys, pathlib, re, base64, gzip
places=json.loads(pathlib.Path(sys.argv[1]).read_bytes())
cities={r['attributes']['GEOID']:r['attributes'] for i in range(4) for r in json.loads(pathlib.Path(sys.argv[2]+str(i)).read_bytes())['features']}
assert len(cities)==19734 and len(places)==29923
groups=[[] for _ in range(17)]
seen=set()
for r in places:
    f=r['placefips']
    assert re.fullmatch('[0-9]{7}',f) and f not in seen
    seen.add(f)
    pop=int(r['totalpopulation'])
    if not pop: continue
    if f in cities and pop!=cities[f]['POP100']: continue
    item=[f,r['stateabbr'],r['locationname'],pop,int(f in cities)]
    for var in ['access2','diabetes','colon_screen','lacktrpt','foodinsecu','housinsecu','shututility']:
        est=r.get(var+'_adjprev')
        ci=r.get(var+'_adj95ci')
        if est is None or ci is None:
            item.append(None)
            continue
        a,b=map(float,ci.strip('() ').split(','))
        assert 0<=a<=float(est)<=b<=100
        item.append([float(est),a,b])
    groups[int(f)%len(groups)].append(item)
for i,records in enumerate(groups):
    encoded=base64.b64encode(gzip.compress(json.dumps(records,separators=(',',':')).encode(),mtime=0)).decode()
    pathlib.Path(f'lib/peer-data/group-{i}.json').write_text(json.dumps([encoded])+'\n')
print(sum(map(len,groups)),sum(x[4] for g in groups for x in g))
