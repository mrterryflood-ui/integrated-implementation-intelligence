"""Build the public domain allowlist. Pass CISA dotgov-data current-full.csv on stdin.
https://github.com/cisagov/dotgov-data/blob/main/current-full.csv
No email addresses or personal contacts retained. Run from apps/dis-platform.
"""
import csv, json, sys, re
states = json.load(open('lib/pha-states.json'))
directory = {code: {'state': [], 'cities': {}} for code in states}
federal = []
for row in csv.DictReader(sys.stdin):
    host, kind, code = row['Domain name'].lower(), row['Domain type'], row['State']
    if kind.startswith("Federal") and re.fullmatch("[a-z0-9-]+[.]gov", host):
        federal.append(host)
    if code not in directory or not re.fullmatch('[a-z0-9-]+[.]gov', host):
        continue
    group = directory[code]
    if kind == 'State or territory':
        group['state'].append(host)
    if kind == 'City':
        city = row['City'].strip()
        if not re.fullmatch("[A-Za-z .'-]{2,55}", city) or city.lower() not in row['Organization name'].lower():
            continue
        group['cities'].setdefault(city, []).append(host)
assert len(directory) >= 55 and sum(map(lambda g:len(g['cities']),directory.values()))>4000
with open('lib/government-directory.json','w') as out:
    json.dump(directory,out,sort_keys=True,separators=(',',':'))
with open('lib/federal-domains.json','w') as out:
    json.dump(sorted(federal),out,separators=(',',':'))
with open('lib/municipalities.json','w') as out:
    json.dump({k:sorted(v["cities"]) for k,v in directory.items()},out,separators=(',',':'))
