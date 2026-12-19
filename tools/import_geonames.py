#!/usr/bin/env python3
"""Build the India search dataset from an original GeoNames cities15000 ZIP."""
import argparse, datetime, hashlib, json, zipfile
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('archive', type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
with zipfile.ZipFile(args.archive) as archive:
    rows = archive.read('cities15000.txt').decode('utf-8').splitlines()
places = []
for line in rows:
    fields = line.split('\t')
    if len(fields) < 19 or fields[8] != 'IN' or fields[6] != 'P':
        continue
    lat, lon = float(fields[4]), float(fields[5])
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValueError('Invalid coordinates for ' + fields[0])
    places.append(dict(id=fields[0], name=fields[2] or fields[1], latitude=lat,
                       longitude=lon, aliases=list(dict.fromkeys([fields[1]] + fields[3].split(','))),
                       population=int(fields[14]), modifiedAt=fields[18]))
places.sort(key=lambda place: (-place['population'], place['id']))
if len(places) < 500:
    raise ValueError('Unexpectedly small India dataset')
(root / 'data/india-places.json').write_text(json.dumps(places, ensure_ascii=False, separators=(',', ':')) + '\n')
metadata = dict(source='GeoNames cities15000', url='https://download.geonames.org/export/dump/cities15000.zip',
                attribution='GeoNames — https://www.geonames.org/', license='CC BY 4.0',
                licenseUrl='https://creativecommons.org/licenses/by/4.0/',
                importedAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                sha256=hashlib.sha256(args.archive.read_bytes()).hexdigest(), records=len(places),
                transformations='India populated places only; ASCII display names; alternate names retained; sorted by population. City centres, not street addresses or transit stops.')
(root / 'data/india-places.metadata.json').write_text(json.dumps(metadata, indent=2) + '\n')
print(f'Imported {len(places)} India places')
