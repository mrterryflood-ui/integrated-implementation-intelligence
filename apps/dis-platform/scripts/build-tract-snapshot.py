"""Run from apps/dis-platform with Python 3 and the original CDC/ATSDR US tract CSV.
https://svi.cdc.gov/Documents/Data/2022/csv/states/SVI_2022_US.csv
Keep the national source vintage and include paired margins. Never impute suppressed cells.
"""
import base64, csv, gzip, hashlib, json, pathlib, sys
source=pathlib.Path(sys.argv[1])
if hashlib.sha256(source.read_bytes()).hexdigest()!='58df3dca3d4194879ffbd4b5e753eae48676ef691da1fa669f5fc40c3f79bc6a':
    raise ValueError('Review changed source before regenerating')
groups=[{} for _ in range(19)]
fields=['NOVEH','POV150','UNEMP','UNINSUR','DISABL','CROWD']
with source.open(encoding='utf-8-sig',newline='') as f:
    for row in csv.DictReader(f):
        county,tract=row['STCNTY'],row['FIPS']
        assert len(tract)==11 and tract.startswith(county)
        area=groups[int(county)%len(groups)].setdefault(county,{})
        assert tract not in area
        values=[float(row[prefix+name]) for name in fields for prefix in ['EP_','MP_']]
        area[tract]=[v if v>=0 else None for v in values]
        rank=float(row['RPL_THEMES'])
        area[tract].append(rank if 0<=rank<=1 else None)
assert sum(len(area) for group in groups for area in group.values())==84120
for n,group in enumerate(groups):
    out=pathlib.Path('lib/tract-data')/f'part-{n}.json'
    packed={k:base64.b64encode(gzip.compress(json.dumps(v,separators=(',',':')).encode(),mtime=0)).decode() for k,v in group.items()}
    out.write_text(json.dumps(packed,separators=(',',':'))+'\n')
