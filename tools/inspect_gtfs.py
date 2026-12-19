#!/usr/bin/env python3
"""Inspect a local GTFS ZIP without extracting it. Not a full GTFS validator."""
import argparse, csv, datetime, hashlib, io, json, zipfile
from pathlib import Path

def inspect(path):
    report={'file':str(path),'sha256':hashlib.file_digest(path.open('rb'),'sha256').hexdigest(),'tables':{},'issues':[], 'calendar_end_dates':[], 'ready_for_production':False}
    with zipfile.ZipFile(path) as archive:
        names={}
        for info in archive.infolist():
            if info.is_dir():continue
            name=Path(info.filename).name
            if name in names:raise ValueError('Duplicate table name: '+name)
            if info.file_size>512*1024*1024:raise ValueError('Table exceeds 512 MiB inspection limit: '+name)
            names[name]=info
        required={'agency.txt','stops.txt','routes.txt','trips.txt','stop_times.txt'}
        for name in sorted(required-set(names)):report['issues'].append('Missing table: '+name)
        if not {'calendar.txt','calendar_dates.txt'}&names.keys():report['issues'].append('Missing both calendar.txt and calendar_dates.txt')
        for name in sorted(names):
            if not name.endswith('.txt'):continue
            with archive.open(names[name]) as raw:
                reader=csv.DictReader(io.TextIOWrapper(raw,encoding='utf-8-sig',newline=''))
                count=0;invalid=0;dates=[]
                for row in reader:
                    count+=1
                    if name=='stops.txt' and row.get('location_type','') in ('','0','1'):
                        try:
                            lat=float(row['stop_lat']);lon=float(row['stop_lon'])
                            if not (-90<=lat<=90 and -180<=lon<=180):invalid+=1
                        except (KeyError,TypeError,ValueError):invalid+=1
                    date=row.get('end_date') if name=='calendar.txt' else row.get('date') if name=='calendar_dates.txt' and row.get('exception_type')=='1' else None
                    if date:
                        try:dates.append(datetime.datetime.strptime(date,'%Y%m%d').date())
                        except ValueError:report['issues'].append('Invalid service date in '+name)
                report['tables'][name]={'rows':count,'columns':reader.fieldnames}
                if invalid:report['issues'].append(f'{invalid} invalid/missing stop coordinates')
                if dates:report['calendar_end_dates'].append(max(dates).isoformat())
        latest=max(report['calendar_end_dates'],default=None)
        if not latest:report['issues'].append('No parseable service end date; inspect calendar manually')
        elif latest<datetime.date.today().isoformat():report['issues'].append('All observed service date ranges have ended')
    report['note']='Inventory only. Check references, active service dates, licence, operator permission and full GTFS validation before import. Nothing is published by this command.'
    return report

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('zip',type=Path);parser.add_argument('--output',type=Path);args=parser.parse_args()
    try:
        result=json.dumps(inspect(args.zip),indent=2)
        if args.output:args.output.write_text(result+'\n')
        print(result)
    except (OSError,ValueError,zipfile.BadZipFile,csv.Error) as error:parser.exit(1,f'Cannot inspect feed: {error}\n')
