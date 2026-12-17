"""Build only from the HUD PHA Contact Information PDFs listed at
https://www.hud.gov/contactus/public-housing-contacts . Download the reports,
use pdftotext -layout to create <state>.txt and pass the directory as argv[1].
Keep public switchboards, agency IDs and office cities only. Check changes
against the source reports before updating the checked date in the UI.
"""
import json, re, sys
from pathlib import Path

entries = {}
for path in sorted(Path(sys.argv[1]).glob('??.txt')):
    state = path.stem
    data = path.read_text().replace('\f','\n')
    rows = re.split(r'(?m)^\s*([A-Z]{2}\d{3})\s{2,}',data)
    items = []
    for code, body in zip(rows[1::2],rows[2::2]):
        name = re.split(r'\s{2,}',body.splitlines()[0])[0].strip()
        name = re.sub(r" [0-9]{2,} .*", "", name)
        m = re.search(r'(?m)^ *Phone: *\(([2-9]\d\d)\) *([2-9]\d\d)-(\d{4})(?: *x *(\d+))? {2,}([A-Za-z .\'\-ÁÉÍÓÚÑÜ]+?) *$',body)
        if not m or not name or not code.startswith({'GU':'GQ','PR':'RQ','VI':'VQ','MP':'TQ'}.get(state,state)) or 'Phone:' in name or '@' in name:
            continue
        area, prefix, line, ext, city = m.groups()
        if not city.strip() or len(set(area+prefix+line))<3 or prefix=='555':
            continue
        items.append([city.strip().upper(),name,code,f'{area}-{prefix}-{line}',ext or ''])
    entries[state] = sorted(items)
assert len(entries)==55 and all(entries.values()),[k for k,v in entries.items() if not v]
ids = [row[2] for rows in entries.values() for row in rows]
assert len(set(ids))==len(ids)
Path('lib/pha-contacts.json').write_text(json.dumps(entries,ensure_ascii=False,separators=(',',':'))+'\n')
print(len(ids),len(entries))
