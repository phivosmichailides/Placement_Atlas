"""Builds research/medicine-dentistry-expansion/spec/*.json.
Tables are lifted from the research documents so the JSON cannot drift from them by hand.
Run from the repository root: python3 <this file>"""
import json, re, sys, pathlib
ROOT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
R = ROOT / 'research/medicine-dentistry-expansion'
OUT = R / 'spec'
GENERATED = '2026-12-25'
LINK = re.compile(r'\[([^\]]+)\]\(([^)]+)\)')

def plain(cell):
    urls = [u for _, u in LINK.findall(cell)]
    text = LINK.sub(lambda m: m.group(1), cell).replace('**', '').replace('<br/>', ' ').strip()
    return text, urls

def tables(path):
    """Yield (heading_path, header, rows) for each markdown table in a document."""
    heads, block = [], []
    lines = (R / path).read_text().splitlines() + ['']
    for line in lines:
        m = re.match(r'^(#+) (.*)', line)
        if m:
            level = len(m.group(1)); heads = heads[:level - 1] + [m.group(2).strip()]
        if line.startswith('|'):
            block.append(line)
        elif block:
            cells = [[c.strip() for c in re.split(r'(?<!\\)\|', row.strip().strip('|'))] for row in block]
            header, body = cells[0], [c for c in cells[2:] if len(c) == len(cells[0])]
            yield ' > '.join(heads), header, body
            block = []

def lift(path, heading_ends, keys):
    for heading, header, rows in tables(path):
        if heading.endswith(heading_ends):
            out = []
            for row in rows:
                item, urls = {}, []
                for key, cell in zip(keys, row):
                    text, u = plain(cell); urls += u
                    if key: item[key] = text
                item['source_urls'] = sorted(set(urls))
                out.append(item)
            return out
    raise SystemExit(f'table not found: {path} / {heading_ends}')

def write(name, body, sources):
    doc = {'schemaVersion': 1, 'generated': GENERATED, 'derivedFrom': sources,
           'note': 'Lifted from the research documents named in derivedFrom. If the two disagree, the document is right and this file needs rebuilding.', **body}
    (OUT / name).write_text(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
    print('wrote', name)

# ---- medicine process map: the stage table in 02 -----------------------------------------
stage_rows = lift('02-medicine-pathway.md', 'Stage by stage', ['stage_and_date', 'applicant_decides', 'outcome_decided_by', 'applicant_knows'])
TIMELINE = {1: [], 2: ['med:ukfp:2027:date:applications'],
            3: ['med:ukfp:2027:date:preallocation-outcomes', 'med:ukfp:2027:date:preallocation-withdraw'],
            4: ['med:ukfp:2027:date:sfp1-withdraw', 'med:ukfp:2027:date:preallocation-withdraw'],
            5: ['med:ukfp:2027:date:school-preferences'], 6: ['med:ukfp:2027:date:school-allocation'],
            7: ['med:ukfp:2027:date:group-preferences'],
            8: ['med:ukfp:2027:date:group-results', 'med:ukfp:2027:date:programme-preferences', 'med:ukfp:2027:date:ni-programme-preferences'],
            9: ['med:ukfp:2027:date:programme-results'],
            10: ['med:ukfp:2027:date:references', 'med:ukfp:2027:date:shadowing', 'med:ukfp:2027:date:start']}
OPEN_TO_ACT = {5, 7, 8}          # stages where the applicant still has a ranking to make in 2027
stages = []
for row in stage_rows:
    m = re.match(r'(\d+)\. ([^.]+)\.\s*(.*)', row['stage_and_date'])
    n = int(m.group(1))
    stages.append({'order': n, 'id': f'med-stage-{n:02d}', 'title': m.group(2), 'dates_text': m.group(3),
                   'timeline_ids': TIMELINE[n], 'applicant_decides': row['applicant_decides'],
                   'outcome_decided_by': row['outcome_decided_by'], 'applicant_knows': row['applicant_knows'],
                   'ranking_stage_in_2027': n in OPEN_TO_ACT, 'source_urls': row['source_urls']})
write('process_map_medicine.json', {
    'profession': 'medicine', 'pathway': 'ukfp', 'cycle': '2027',
    'timeline_ids_refer_to': 'pathways/data/medicine.json > timeline[].id',
    'stages': stages,
    'branches': [
        {'id': 'ni-no-groups', 'text': 'Northern Ireland has no group stage. Programmes are ranked directly from 25 February to 31 March 2027.'},
        {'id': 'settled-early', 'text': 'Pre-allocation, Specialised Foundation Programme pathway 1 and local matching place an applicant in a school before the main match. A pre-allocated place for a non-priority applicant still depends on a vacancy.'},
        {'id': 'reserve', 'text': 'A non-priority applicant with no place available goes to a national reserve list. The 2027 process for it was not published when this was written.'}],
    'rules_that_must_not_be_shared_with_dentistry': [
        'An applicant who runs out of ranked programmes is given a vacant one at random. Leaving a programme unranked does not rule it out.'],
    'rule_ids_refer_to': 'pathways/data/medicine.json > rules[].id'},
    ['02-medicine-pathway.md#stage-by-stage', '02-medicine-pathway.md#the-route-on-one-page'])

# ---- dentistry process map: written from 03, sections "The map" to "Getting an actual practice"
def step(i, title, when, decides, notes, status='confirmed', tl=None):
    return {'id': i, 'title': title, 'when_text': when, 'date_status': status, 'timeline_ids': tl or [],
            'applicant_decides': decides, 'notes': notes}
write('process_map_dentistry.json', {
    'profession': 'dentistry', 'cycle': '2027',
    'timeline_ids_refer_to': 'pathways/data/dentistry.json > timeline[].id',
    'routes': [
        {'id': 'dft', 'name': 'Dental Foundation Training', 'nations': ['England', 'Wales', 'Northern Ireland'], 'steps': [
            step('dft-apply', 'Application', '23 July to 26 August 2026 (closed)', [], [], tl=['den:dft:2027:date:applications']),
            step('dft-sjt', 'Situational Judgement Test', '4 to 12 November 2026 (done)', [], ['The test is 100% of the national rank.'], tl=['den:dft:2027:date:sjt']),
            step('dft-rank', 'Rank schemes', '7 April 2027 (no opening time published) to 6 May 2027, 10:00 BST',
                 ['Which schemes go under "Preference" and which under "Not Wanted"', 'The order of the schemes under "Preference"', 'How many schemes to list'],
                 ['Applicants do not see their rank in this window.', 'A scheme under "Not Wanted" is not offered while it stays there.',
                  'Listing only a few schemes can leave an applicant with no offer. The official guide calls this "preferencing yourself out".',
                  'An applicant who saves no preferences is left out of the match.', 'The 2027 scheme list was not published when this was written.',
                  'Approved special circumstances give priority for a region, not a scheme. No way for couples to link applications was found.'],
                 'subject-to-change', ['den:dft:2027:date:preferencing']),
            step('dft-offer', 'First offers', '18 May 2027, no time of day given',
                 ['Accept, accept with upgrades, or reject, within 48 hours'],
                 ['Score and rank are revealed on offers day.', 'There is no option to hold. Silence counts as rejection, and rejection ends DFT offers for the round.',
                  'Someone without an offer stays on the reserve list, and declined places are re-offered in rank order.'],
                 'subject-to-change', ['den:dft:2027:date:offers']),
            step('dft-upgrade', 'Upgrades', 'Until 3 June 2027. Official pages disagree on the time: 14:00 and 16:00. Act on 14:00 BST',
                 ['Whether to stay in for upgrades or opt out', 'Which schemes to keep ranked above the offer'],
                 ['Upgrades are automatic and cannot be undone. The old scheme is lost at once.', 'Swaps between applicants are not allowed.'],
                 'subject-to-change', ['den:dft:2027:date:upgrades']),
            step('dft-practice', 'Practice allocated by the region', 'After details go to regions on 9 June 2027',
                 ['An order of practices, where the region asks for one'],
                 ['National recruitment allocates a scheme, not a practice.', 'The local process differs by region and the documents describing it may change for 2027.',
                  'Many practice lists go only to trainees already allocated to the scheme.'],
                 tl=['den:dft:2027:date:regions']),
            step('dft-start', 'Training starts', '1 September 2027', [], [], tl=['den:dft:2027:date:start'])]},
        {'id': 'wero', 'name': 'Welsh Enhanced Recruitment Offer, rural Wales', 'nations': ['Wales'], 'optional': True, 'steps': [
            step('wero-apply', 'Application', '2 to 26 February 2027', ['Whether to apply for a rural Welsh post, or a Welsh academic post in the same window'], []),
            step('wero-rank', 'Rank posts', '9 to 12 March 2027', ['An order of posts'], []),
            step('wero-interview', 'Online interview', '16 to 18 March 2027', [], []),
            step('wero-offer', 'Offers', '23 to 31 March 2027', ['Answer within 48 hours'], ['An applicant with no Welsh local place carries on to DFT scheme ranking.'])]},
        {'id': 'dvt', 'name': 'Scotland Dental Vocational Training', 'nations': ['Scotland'], 'all_dates_subject_to_change': True, 'steps': [
            step('dvt-apply', 'Application', '16 September to 9 October 2026 (closed)', [], [], 'subject-to-change', ['den:dvt:2027:date:sc-applications']),
            step('dvt-visits', 'Visits and trainer interviews', 'Rural practices from 21 May 2027, 10:00. All practices from 24 May, 10:00, to 7 June, 14:00 BST',
                 ['Which practices to visit, and when', 'Whether to accept a direct appointment if a trainer offers one'],
                 ['Accepting a direct appointment means the ranked list no longer counts.'], 'subject-to-change', ['den:dvt:2027:date:sc-rural', 'den:dvt:2027:date:sc-visits']),
            step('dvt-rank', 'Both sides rank', '28 May 2027, 10:00, to 7 June, 14:00 BST', ['Up to seven trainers, in order'],
                 ['Listing fewer than seven lowers the chance of a match.', 'If there is a tie, the trainer\'s order decides.'], 'subject-to-change', ['den:dvt:2027:date:sc-preferences']),
            step('dvt-result', 'Match result', '9 June 2027, 14:00 BST', ['Answer within 48 hours'],
                 ['Rejecting, or not answering, withdraws the application.'], 'subject-to-change', ['den:dvt:2027:date:sc-results']),
            step('dvt-clearing', 'Clearing', 'Opens 14 June 2027, 16:00', [], [], 'subject-to-change', ['den:dvt:2027:date:sc-clearing'])]}],
    'cross_route_rules': [
        {'id': 'dft-accept-withdraws-dvt', 'text': 'Accepting a DFT offer withdraws the Scottish application. DFT first offers (18 May) come before Scottish visits open (21 and 24 May).'}],
    'rules_that_must_not_be_shared_with_medicine': [
        'A scheme under "Not Wanted" is not offered while it stays there. This is the opposite of medicine, where an unranked programme can still be given at random.'],
    'rule_ids_refer_to': 'pathways/data/dentistry.json > rules[].id'},
    ['03-dentistry-pathway.md#the-map', '03-dentistry-pathway.md#route-1-dft-in-england-wales-and-northern-ireland',
     '03-dentistry-pathway.md#route-2-wero-in-rural-wales', '03-dentistry-pathway.md#route-3-scotland-a-two-way-match'])

# ---- features: the two assessment tables and the ranked list in 13, and the screen tables in 14
KEYS = ['idea', 'feasible_now', 'value_and_evidence', 'differentiated', 'size', 'main_risk', 'verdict']
def bucket(verdict):
    v = verdict.lower()
    for word, b in (('do not build', 'do_not_build'), ('first release', 'first_release'), ('next', 'next'), ('later', 'later')):
        if v.startswith(word): return b
    return 'see_verdict'
def assessed(prof, heading):
    rows = lift('13-feature-priorities.md', heading, KEYS)
    for i, r in enumerate(rows, 1):
        r['id'] = f"{prof[:3]}-idea-{i:02d}"; r['profession'] = prof; r['release'] = bucket(r['verdict'])
    return rows
ranked = []
text = (R / '13-feature-priorities.md').read_text()
section = text.split('## Ranked list', 1)[1].split('\n## ', 1)[0]
for m in re.finditer(r'^(\d+)\. \*\*(.+?)\*\*(.*)$', section, re.M):
    title, why = plain(m.group(2))[0].rstrip('.:'), plain(m.group(3))
    scope = re.search(r'\(([^)]*)\)\s*$', title)
    ranked.append({'rank': int(m.group(1)), 'title': re.sub(r'\s*\([^)]*\)\s*$', '', title), 'scope': scope.group(1) if scope else '',
                   'reason': why[0].strip(), 'source_urls': why[1]})
SCREEN = ['number', 'screen', 'what_it_does', 'size']
PREVIEW_SHOTS = {'medicine': {'Foundation schools': '03, 04', 'How allocation works': '07', 'Open my list': '09 (made-up file)',
                              'My programmes': '08 (made-up programmes)', 'Rank': '06'},
                 'dentistry': {'Schemes': '11, 12', 'Scotland planner': '14 (made-up trainers)'}}
def screens(prof, heading):
    rows = lift('14-first-release.md', heading, SCREEN)
    for r in rows:
        r['id'] = f"{prof[:3]}-screen-{int(r['number']):02d}"
        r['preview_screenshot'] = PREVIEW_SHOTS[prof].get(r['screen'], '')
        r['preview_status'] = 'A screen like this is in docs/expansion/screenshots' if r['preview_screenshot'] else 'Not confirmed against the preview in this pass'
    return rows
write('features.json', {
    'how_to_read': 'assessments are every idea considered, with its verdict. ranked_list is the build order. first_release_screens is what the first release should contain. The preview in /pathways/ already goes further than the first release in places, for example match scores and distances; student interviews decide whether those stay.',
    'assessments': assessed('medicine', 'Medicine (UKFP)') + assessed('dentistry', 'Dentistry (DFT and Scottish VT)'),
    'ranked_list': ranked,
    'first_release_screens': {'medicine': screens('medicine', 'Medicine: UKFP companion > Screens'), 'dentistry': screens('dentistry', 'Dentistry: DFT companion > Screens')},
    'stop_conditions': lift('14-first-release.md', 'Stop conditions', ['when', 'stop_or_shrink_if', 'then']),
    'success_measures': lift('14-first-release.md', 'Measuring success without tracking individuals', ['measure', 'how', 'target'])},
    ['13-feature-priorities.md', '14-first-release.md', 'docs/expansion/screenshots.md'])

# ---- launch calendar: the table in 17 -----------------------------------------------------
cal = lift('17-effort-estimate.md', 'Calendar, working back from official dates', ['date_text', 'official_event', 'must_be_ready'])
for c in cal:
    c['is_official_deadline'] = bool(c['official_event'])
    c['is_gate'] = 'Gate' in c['must_be_ready']
write('launch_calendar.json', {'time_zone_note': 'GMT applies until 28 March 2027, and BST after.', 'year': 2027, 'rows': cal},
      ['17-effort-estimate.md#calendar-working-back-from-official-dates'])

# ---- data coverage: the rating tables in 11 ----------------------------------------------
write('data_coverage.json', {
    'ratings': {'Known': 'Read on an official page or file', 'Partly known': 'Incomplete, provisional, old or contradictory', 'Unknown': 'Not found, not published, or on a site that was not opened'},
    'medicine_foundation': lift('11-coverage-and-limitations.md', 'Medicine: foundation programme, August 2027 starters', ['topic', 'England', 'Scotland', 'Wales', 'Northern Ireland']),
    'medicine_later': lift('11-coverage-and-limitations.md', 'Medicine: later stages', ['topic', 'rating', 'detail']),
    'dentistry_foundation': lift('11-coverage-and-limitations.md', 'Dentistry: foundation and vocational training, September 2027 starters', ['topic', 'England', 'Wales', 'Northern Ireland', 'Scotland']),
    'dentistry_later': lift('11-coverage-and-limitations.md', 'Dentistry: later stages', ['topic', 'rating', 'detail']),
    'row_level_registers': {'every dataset found': 'data/dataset_inventory.csv', 'who allows republishing': 'data/licensing_matrix.csv', 'every source, with access notes': 'data/source_register.csv'}},
    ['11-coverage-and-limitations.md'])

# ---- principles and the owner's feature list --------------------------------------------
write('principles.json', {
    'independence': [
        {'id': 'no-paid-ranking', 'rule': 'Payment, sponsorship or partnership never changes a score, an order, a filter default or which items are shown.', 'origin': 'Owner instruction, 25 December 2026'},
        {'id': 'label-paid', 'rule': 'Anything paid for is labelled as paid, in words, next to the item, and sits outside the ranked results.', 'origin': 'Owner instruction, 25 December 2026'},
        {'id': 'explain-scores', 'rule': 'Every score shows the factors and points behind it, and those factors come only from the applicant\'s own answers and published facts.', 'origin': '12-personalisation-models.md'},
        {'id': 'free-core', 'rule': 'Dates, rules, exploring, comparing and ranking stay free for applicants.', 'origin': 'Owner instruction, 25 December 2026; 01-executive-report.md'},
        {'id': 'test-it', 'rule': 'A test proves that the scoring code has no input for sponsor, partner or payment. Add one if a commercial feature is ever built.', 'origin': 'Recommendation from this pass'}],
    'safety': [
        {'id': 'separate-rules', 'rule': 'Medicine and dentistry never share the code or wording for leaving an option out. Unranked in medicine can still be allocated at random. Not Wanted in dentistry is not offered.', 'origin': '01-executive-report.md; 14-first-release.md rule 6'},
        {'id': 'no-odds', 'rule': 'No personal chance of allocation or of an offer. Past competition is shown as history with a warning.', 'origin': '13-feature-priorities.md'},
        {'id': 'no-ratings', 'rule': 'No reviews or ratings of practices, and no trainer or supervisor profiles.', 'origin': '13-feature-priorities.md'},
        {'id': 'no-people', 'rule': 'No named individuals or personal contact details in any published data file.', 'origin': 'Pull request 114'},
        {'id': 'say-unknown', 'rule': 'Where a site, a date or a list is not published, the product says "not known yet". It never fills the gap.', 'origin': '11-coverage-and-limitations.md'},
        {'id': 'official-first', 'rule': 'Every date and rule links to the official page, and applicants are told to check it before acting.', 'origin': '01-executive-report.md'}],
    'privacy': [
        {'id': 'on-device', 'rule': 'An applicant\'s Oriel export is read on their own device and is never uploaded.', 'origin': '16-licensing.md; 15-technical-feasibility.md'},
        {'id': 'no-tracking', 'rule': 'No advertising tags, session recording, user identifiers or content from files.', 'origin': '14-first-release.md, Measuring success'},
        {'id': 'aggregate-only', 'rule': 'Any insight shared with an institution is aggregated, has a minimum group size, and is collected only with the applicant\'s opt-in. Nothing of this kind is built yet.', 'origin': 'Owner instruction, 25 December 2026'}],
    'sources': [
        {'id': 'open-by-hand', 'rule': 'A site that asks AI agents not to fetch it is opened by a person only. Its programme data stays out of the tables.', 'origin': 'README.md, How it was checked'},
        {'id': 'ask-first', 'rule': 'A list is republished only after its owner has agreed in writing, unless its licence already allows it.', 'origin': '16-licensing.md'},
        {'id': 'nothing-sent', 'rule': 'No letter, email or post goes out without the owner\'s approval.', 'origin': 'Owner instruction, 25 December 2026'}]},
    ['Owner brief of 25 December 2026', '01-executive-report.md', '13-feature-priorities.md', '14-first-release.md', '16-licensing.md'])

M, D = 'med-idea-', 'den-idea-'
write('owner_feature_list.json', {
    'what_this_is': 'The functions named in the owner brief of 25 December 2026, each tied to the idea that assesses it in features.json. Where the two professions differ, both are given. "none" means the research did not assess it as its own idea.',
    'functions': [
        {'function': 'Interactive maps', 'medicine': [M+'02', M+'04'], 'dentistry': [D+'06'], 'note': 'Medicine: school areas now, placement sites once names are checked. Dentistry: a region map marked "area, not your practice".'},
        {'function': 'Region comparisons', 'medicine': [M+'02', M+'10'], 'dentistry': [D+'06', D+'10'], 'note': 'Pay is shown as a dated fact and is not ranked across nations.'},
        {'function': 'Programme exploration', 'medicine': [M+'12', M+'03'], 'dentistry': [D+'06'], 'note': 'Medicine depends on the applicant\'s own export. Dentistry explores schemes, not practices.'},
        {'function': 'Rotation comparisons', 'medicine': [M+'03', M+'05'], 'dentistry': [D+'03'], 'note': 'Does not apply to dentistry beyond one line in the scheme guide.'},
        {'function': 'Specialty exposure', 'medicine': [M+'05'], 'dentistry': [D+'05'], 'note': 'Medicine: months counted. Dentistry: do not build; offer questions to ask.'},
        {'function': 'Commuting intelligence', 'medicine': [M+'04'], 'dentistry': [D+'04'], 'note': 'Next for medicine, later for dentistry. Wrong travel times are worse than none.'},
        {'function': 'Cost-of-living comparisons', 'medicine': [M+'20'], 'dentistry': [D+'20'], 'note': 'Assessed in 22-cost-of-living.md. Show average rent for the area of each town as a dated fact, outside the score. No single cost score and no money-left-over figure. Tables: data/rent_by_school_town.csv, rent_by_school_summary.csv, rent_by_dental_region.csv.'},
        {'function': 'Preference quizzes', 'medicine': [M+'01', M+'15'], 'dentistry': [D+'01', D+'15'], 'note': 'A short set of questions that sets weights is "next". A career questionnaire is "do not build".'},
        {'function': 'Explainable recommendations', 'medicine': [M+'01'], 'dentistry': [D+'01'], 'note': 'Model and wording are in 12-personalisation-models.md.'},
        {'function': 'Personalised shortlists', 'medicine': [M+'12', M+'13'], 'dentistry': [D+'13'], 'note': 'Part of the ranking screens in the first release.'},
        {'function': 'Ranking workspaces', 'medicine': [M+'13', M+'16'], 'dentistry': [D+'13', D+'16'], 'note': 'Dentistry needs two columns, Preference and Not Wanted.'},
        {'function': 'Deadline tracking', 'medicine': [M+'14'], 'dentistry': [D+'14'], 'note': 'Calendar files first. Email reminders need a server.'},
        {'function': 'Exportable preferences', 'medicine': [M+'13'], 'dentistry': [D+'13'], 'note': 'A numbered list to type and tick off. No control of Oriel.'},
        {'function': 'Relocation planning', 'medicine': [M+'20'], 'dentistry': [D+'20'], 'note': 'Later. Link to official relocation rules now.'}]},
    ['Owner brief of 25 December 2026', 'spec/features.json', '22-cost-of-living.md'])
