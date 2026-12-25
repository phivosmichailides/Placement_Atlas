"""Builds data/rent_by_school_town.csv, data/rent_by_school_summary.csv and data/rent_by_dental_region.csv.

Inputs:
  1. The ONS Price Index of Private Rents workbook (Open Government Licence v3.0), downloaded by hand from
     https://www.ons.gov.uk/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics
  2. pathways/data/medicine.json and dentistry.json, for the towns each foundation school lists and the dental regions.
  3. postcodes.io, asked once for the council area at each town's position (Great Britain only is kept).

Run from the repository root:  python3 research/medicine-dentistry-expansion/spec/build_rent_tables.py <workbook.xlsx>
Needs openpyxl. Nothing here is a forecast, and a council average is not the rent of a new let."""
import csv, datetime, json, pathlib, sys, urllib.request
import openpyxl

ROOT = pathlib.Path('.').resolve()
DATA = ROOT / 'research/medicine-dentistry-expansion/data'
SOURCE = 'ONS Price Index of Private Rents, published 16 December 2026'

# A Scottish council is matched only where the rental area's own name contains it. Moray and East Renfrewshire are left out.
SCOT = {'Aberdeen City': 'Aberdeen and Shire', 'Aberdeenshire': 'Aberdeen and Shire', 'Argyll and Bute': 'Argyll and Bute',
        'North Ayrshire': 'Ayrshires', 'East Ayrshire': 'Ayrshires', 'South Ayrshire': 'Ayrshires',
        'Dumfries and Galloway': 'Dumfries and Galloway', 'Dundee City': 'Dundee and Angus', 'Angus': 'Dundee and Angus',
        'East Dunbartonshire': 'East Dunbartonshire', 'Fife': 'Fife', 'Falkirk': 'Forth Valley', 'Stirling': 'Forth Valley',
        'Clackmannanshire': 'Forth Valley', 'Glasgow City': 'Greater Glasgow', 'Highland': 'Highland and Islands',
        'Orkney Islands': 'Highland and Islands', 'Shetland Islands': 'Highland and Islands', 'Na h-Eileanan Siar': 'Highland and Islands',
        'City of Edinburgh': 'Lothian', 'East Lothian': 'Lothian', 'Midlothian': 'Lothian', 'North Lanarkshire': 'North Lanarkshire',
        'Perth and Kinross': 'Perth and Kinross', 'Renfrewshire': 'Renfrewshire/Inverclyde', 'Inverclyde': 'Renfrewshire/Inverclyde',
        'Scottish Borders': 'Scottish Borders', 'South Lanarkshire': 'South Lanarkshire', 'West Dunbartonshire': 'West Dunbartonshire',
        'West Lothian': 'West Lothian'}
# Dental regions that share a name with an ONS region or country. The other two sit inside larger ONS regions and are left out.
DENTAL = {'East Midlands': 'East Midlands', 'East of England': 'East of England', 'London': 'London', 'North East': 'North East',
          'North West': 'North West', 'South West': 'South West', 'West Midlands': 'West Midlands',
          'Yorkshire and the Humber': 'Yorkshire and The Humber', 'Wales': 'Wales', 'Northern Ireland': 'Northern Ireland'}

def read_rents(path):
    rows = openpyxl.load_workbook(path, read_only=True)['Table 1'].iter_rows(values_only=True)
    next(rows); next(rows); head = list(next(rows))
    latest = {}                                   # area name -> newest row that has a price
    for r in rows:
        d = dict(zip(head, r))
        if isinstance(d['Rental price'], (int, float)) and (d['Area name'] not in latest or d['Time period'] > latest[d['Area name']]['Time period']):
            latest[d['Area name']] = d
    return latest, {d['Area code']: d for d in latest.values() if d['Area code'] != '[z]'}

def figures(d):
    n = lambda v: int(v) if isinstance(v, (int, float)) else ''
    c = d['Annual change']
    return {'rent_area_code': '' if d['Area code'] == '[z]' else d['Area code'], 'rent_area': d['Area name'], 'period': d['Time period'].strftime('%Y-%m'),
            'rent_all': n(d['Rental price']), 'rent_one_bed': n(d['Rental price one bed']), 'rent_two_bed': n(d['Rental price two bed']),
            'annual_change_pct': f'{c:.1f}' if isinstance(c, (int, float)) else ''}

def councils(points):
    out = {}
    for i in range(0, len(points), 90):
        chunk = points[i:i + 90]
        body = json.dumps({'geolocations': [{'longitude': p[3], 'latitude': p[2], 'limit': 1, 'radius': 2000, 'widesearch': True} for p in chunk]}).encode()
        req = urllib.request.Request('https://api.postcodes.io/postcodes', body, {'Content-Type': 'application/json', 'User-Agent': 'research-client'})
        for p, r in zip(chunk, json.load(urllib.request.urlopen(req, timeout=60))['result']):
            hit = (r.get('result') or [None])[0]
            out[p[:2]] = (hit['admin_district'], hit['codes']['admin_district']) if hit else None
    return out

def save(name, rows):
    with open(DATA / name, 'w', newline='') as h:
        w = csv.DictWriter(h, list(rows[0].keys()), lineterminator='\n'); w.writeheader(); w.writerows(rows)
    print('wrote', name, len(rows))

by_name, by_code = read_rents(sys.argv[1])
med = json.loads((ROOT / 'pathways/data/medicine.json').read_text())
den = json.loads((ROOT / 'pathways/data/dentistry.json').read_text())
EMPTY = {'rent_area_code': '', 'rent_area': '', 'period': '', 'rent_all': '', 'rent_one_bed': '', 'rent_two_bed': '', 'annual_change_pct': ''}
# Northern Ireland positions are not sent: its postcode data may not be republished without a further licence.
found = councils([(s['key'], t['name'], t['lat'], t['lng']) for s in med['schools'] if s['nation'] != 'Northern Ireland' for t in s['towns'] if 'lat' in t])

towns = []
for s in med['schools']:
    for t in s['towns']:
        row = {'school_key': s['key'], 'school': s['name'], 'nation': s['nation'], 'town': t['name'], 'rent_area_type': '', 'match': '', **EMPTY}
        hit, council = None, found.get((s['key'], t['name']))
        if 'lat' not in t:
            row['match'] = 'no position for this town'
        elif s['nation'] == 'Northern Ireland':
            hit = by_name.get('Belfast BRMA') if t['name'] == 'Belfast' else None
            row['match'] = 'by name' if hit else 'not matched: no public lookup from town to rental area was used'
            if hit: row['rent_area_type'] = 'broad rental market area'
        elif s['nation'] == 'Scotland':
            hit = by_name.get(SCOT.get(council[0])) if council else None
            row['match'] = 'approximate: council area matched to a rental area by name' if hit else f'not matched: {council[0] if council else "no council found"} is not named in any rental area'
            if hit: row['rent_area_type'] = 'broad rental market area'
        else:
            hit = by_code.get(council[1]) if council else None
            row['match'] = 'council area of the town centre' if hit else f'not matched: no rent row for {council[0] if council else "this position"}'
            if hit: row['rent_area_type'] = 'council area'
        if hit: row.update(figures(hit))
        row['source'] = SOURCE if hit else ''
        towns.append(row)
save('rent_by_school_town.csv', towns)

summary = []
for s in med['schools']:
    mine = [t for t in towns if t['school_key'] == s['key']]
    v = sorted((t['rent_one_bed'], t['town']) for t in mine if t['rent_one_bed'] != '')
    summary.append({'school_key': s['key'], 'school': s['name'], 'nation': s['nation'], 'towns_listed': len(mine), 'towns_with_rent': len(v),
                    'one_bed_lowest': v[0][0] if v else '', 'one_bed_lowest_town': v[0][1] if v else '',
                    'one_bed_highest': v[-1][0] if v else '', 'one_bed_highest_town': v[-1][1] if v else '',
                    'periods': ' and '.join(sorted({t['period'] for t in mine if t['period']})), 'source': SOURCE if v else ''})
save('rent_by_school_summary.csv', summary)

regions = []
for region in sorted({s['region'] for s in den['schemes']}):
    hit = by_name.get(DENTAL.get(region))
    regions.append({'dental_region': region, 'schemes_in_preview': sum(1 for s in den['schemes'] if s['region'] == region),
                    'match': 'region or country of the same name' if hit else 'not matched: this dental region is part of a larger ONS region',
                    **(figures(hit) if hit else EMPTY), 'source': SOURCE if hit else ''})
save('rent_by_dental_region.csv', regions)
