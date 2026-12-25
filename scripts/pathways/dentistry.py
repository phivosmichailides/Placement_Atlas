"""Build the dentistry releases: pathways, schemes and dates (open licence), and South West practices (held)."""
import re, statistics
import geo
from common import POSTCODE, Review, page_lines, page_text, postcode, raw_path, slug, source_entries, squash
from facts_dentistry import NOTES, PATHWAYS, RULES, TIMELINE
from medicine import require

CYCLE = "2027"
YEARS = ("2023", "2024", "2025")
MIN_GROUP = 5  # below this, single accepted ranks could point at a person, so only the count is published

REGIONS = [
    ("wales", "Wales", "wales"), ("ni", "Northern Ireland", "northern ireland"), ("east-midlands", "East Midlands", "east midlands"),
    ("east-of-england", "East of England", "east of england"), ("north-east", "North East", "north east -"), ("north-east", "North East", "north east  -"),
    ("north-west", "North West", "north west -"), ("south-west", "South West", "south west"), ("thames-wessex", "Thames Valley and Wessex", "thames valley"),
    ("west-midlands", "West Midlands", "west midlands"), ("yorkshire-humber", "Yorkshire and the Humber", "yorkshire and"),
]
BASES = [  # base name -> region, for years that leave the region out
    (r"coventry", "west-midlands"), (r"^(north & central london|south london|north east london|north west london|south east london|south west london|london)", "london"),
    (r"^(kent|surrey|sussex|early years|kss)", "kss"),
]
NAMES = {**{k: n for k, n, _ in REGIONS}, "london": "London", "kss": "Kent, Surrey and Sussex"}
KINDS = {"standard": "12-month scheme", "jdfct": "Joint foundation and core, 24 months", "longitudinal": "Longitudinal, 24 months",
         "early-years": "Early years, 24 months", "gpt": "General professional training, 24 months", "run-through": "Run-through foundation and core, 24 months"}


def normalise(raw):
    """(region, base, kind) for a scheme name, so the same scheme can be followed from year to year."""
    text = squash(raw.replace("_x0013_", "-").replace("\xa0", " ")).replace("SchemeEarly", "Early")
    low = text.lower()
    kind = ("run-through" if "run through" in low else "jdfct" if re.search(r"jdfct|joint d|joint dft|\bdjt\b", low) else "longitudinal" if "longitudinal" in low
            else "early-years" if "early years" in low else "gpt" if "gpt" in low else "standard")
    base = re.sub(r"\([^)]*\)", " ", low)
    base = re.sub(r"^health education (& improvement )?", "", base)
    base = re.sub(r"^lakss - |^london and kss - |^london - |^kent, surrey and sussex - |thames valley, health education wessex|thames valley & wessex|yorkshire and (the )?humber(side)?", "", base)
    region = next((k for k, _, needle in REGIONS if needle in low), None)
    if re.search(r"(north|south|east|west|central) london", low):
        region = "london"
    if region is None and re.search(r"london", low):
        region = "london"
    if region != "london":
        base = re.sub(r"^(wales|northern ireland deanery|east midlands|east of england|north east|north west|south west|west midlands)\s*-?\s*", "", base.strip(" -"))
    base = re.sub(r"^(east midlands|east of england)\s*-\s*", "", base.strip(" -"))
    base = re.sub(r"\b(2[- ]year|24 months?|programme|joint|dental|foundation|core|training|jdfct|dft/dct|dft & dct|run through posts|longitudinal|early years|scheme|sceme|region)\b", " ", base)
    base = re.sub(r"yorkshire area (\d).*", r"yorkshire area \1", base)
    base = squash(re.sub(r"[-_]+", " ", base)).strip(" -/&")
    for pattern, key in BASES:
        if re.search(pattern, base) or (region is None and re.search(pattern, low)):
            region = key
    if region == "south-west":
        base = base.replace("cotswolds", "cotswold")
    if base in ("kss", "north west"):
        base = ""
    return region, base or "region", kind


def title(region, base, kind):
    words = {"and": "and", "the": "the", "on": "on", "&": "and", "of": "of"}
    name = " ".join(words.get(w, w.capitalize()) for w in base.split()) if base != "region" else NAMES[region]
    name = name.replace("Stoke on Trent", "Stoke-on-Trent")
    name = re.sub(r"/(\w)", lambda m: ", " + m.group(1).upper(), name)
    return name if name.lower() != "gpt" else "North East GPT"


def popularity(review):
    import openpyxl
    table = {}
    for year in YEARS:
        source = f"dft-popularity-{year}"
        sheet = openpyxl.load_workbook(raw_path(source), data_only=True, read_only=True).worksheets[0]
        rows = [r for r in sheet.iter_rows(min_row=2, values_only=True) if r and r[0] is not None]
        ranks = [r[0] for r in rows]
        if len(set(ranks)) != len(ranks):
            review.add("duplicate", f"Popularity {year}", f"{len(ranks) - len(set(ranks))} applicant ranks appear more than once. All rows were kept, as ties are possible.", source)
        for rank, name in ((r[0], r[1]) for r in rows):
            table.setdefault(normalise(name), {}).setdefault(year, []).append(int(rank))
    return table


def national():
    review, sources = Review(), {"dft-popularity-page", *(f"dft-popularity-{y}" for y in YEARS)}
    timeline, rules = [], []
    for id_, text, start, end, pathway, stage, status, nations, source, evidence in TIMELINE:
        require(source, evidence); sources.add(source)
        timeline.append({"id": f"den:{pathway}:{CYCLE}:date:{id_}", "title": text, "start": start, "end": end, "pathway": pathway, "stage": stage, "appliesTo": nations, "status": status, "src": source, **({"note": NOTES[id_]} if id_ in NOTES else {})})
    for id_, pathway, text, source, evidence in RULES:
        if source != "scot-dvt-handbook":
            require(source, evidence)
        sources.add(source); rules.append({"id": id_, "pathway": pathway, "text": text, "src": source})
    handbook = pdf_text("scot-dvt-handbook")
    for id_, _, _, source, evidence in RULES:
        if source == "scot-dvt-handbook" and squash(evidence).lower() not in handbook.lower():
            raise SystemExit(f"{source}: the handbook no longer says “{evidence}”.")
    schemes, gone = [], []
    for (region, base, kind), years in sorted(popularity(review).items(), key=lambda x: (str(x[0][0]), x[0][2] != "standard", x[0])):
        if region is None:
            review.add("unmatched-name", base, "Scheme name whose region could not be worked out.", "dft-popularity-page")
            continue
        name = title(region, base, kind)
        history = {}
        for year, ranks in sorted(years.items()):
            ranks.sort()
            history[year] = {"accepted": len(ranks), **({"median": round(statistics.median(ranks)), "last": ranks[-1]} if len(ranks) >= MIN_GROUP else {})}
        record = {"id": f"den:dft:{region}:{slug(base)}{'' if kind == 'standard' else ':' + kind}", "name": name, "region": NAMES[region], "regionKey": region, "kind": kind, "kindLabel": KINDS[kind],
                  "pathway": {"jdfct": "jdfct", "run-through": "jdfct", "standard": "dft"}.get(kind, "longitudinal"), "months": 12 if kind == "standard" else 24, "history": history, "inLatest": "2025" in years, "src": "dft-popularity-2025" if "2025" in years else f"dft-popularity-{max(years)}"}
        schemes.append(record)
        if not record["inLatest"]:
            gone.append(f"{NAMES[region]}: {name} ({', '.join(years)})")
    review.add("incomplete", "2027 schemes", "The official list of schemes and post numbers for September 2027 is not out. It is due by April 2027. Schemes shown are those that took trainees in 2025.", "dft-preferencing")
    review.add("structure-change", "Schemes not in the 2025 data", "Kept in the history, not offered for ranking: " + "; ".join(gone), "dft-popularity-page")
    review.add("structure-change", "2017 to 2020 popularity", "The regions were redrawn before 2023, so these years cannot be lined up with today's schemes. The workbook is kept but not shown.", "dft-popularity-page")
    return {
        "schemaVersion": 1,
        "release": {"id": "den-2027-schemes", "profession": "dentistry", "pathway": "dft", "cycle": CYCLE, "title": "Dental schemes, pathways and dates",
                    "dataStatus": "provisional", "scope": "Every scheme that took trainees in 2025, and the dates published for 2027. The 2027 scheme list was not out when we last checked, on 24 December 2026.", "schemesFrom": "2025"},
        "sources": source_entries(sources), "timeline": timeline, "rules": rules, "pathways": PATHWAYS, "schemes": schemes, "practices": [], "schemePractices": [],
    }, review.items


def pdf_text(source_id):
    import pdfplumber
    from common import RAW, load_lock
    cache, mark = RAW / f"{source_id}.txt", load_lock()[source_id]["sha256"]
    if cache.exists() and cache.read_text("utf-8").startswith(mark):
        return cache.read_text("utf-8")[len(mark):]
    with pdfplumber.open(raw_path(source_id)) as pdf:
        text = squash(" ".join(page.extract_text() or "" for page in pdf.pages))
    cache.write_text(mark + text, "utf-8")
    return text


# South West practice pages: one block per educational supervisor. Names of people, biographies and descriptions are
# deliberately not taken. What is kept: practice name, postcode, whether the post is in general preferencing, link.
SW_PAGES = {"bath-and-west": "bath-and-west", "bristol-and-south-cotswold": "bristol-and-south-cotswold", "devon-and-coastal": "devon-and-coastal",
            "dorset-and-wiltshire": "dorset-and-wiltshire", "somerset": "somerset", "west-devon-and-cornwall": "west-devon-and-cornwall"}
NAME_WORDS = re.compile(r"(?i)\b(dental|dentist|dentistry|surgery|clinic|genix|smile|treatment centre|mydentist|dartmoor)\b")
FACILITIES = [
    ("digital-xray", "Digital X-rays", r"digital (?:intra oral )?(?:radiograph|x-?ray)|digiti[sz]ed|radiographs are digit"),
    ("scanner", "Intraoral scanner", r"itero|intra-?oral scanner|digital scanner|trios|scanners"),
    ("rotary-endo", "Rotary endodontics", r"rotary endo|rotary and endodontic"),
    ("opg", "OPG", r"\bOPG\b|\bDPT\b"), ("cbct", "CBCT", r"\bCBCT\b"),
    ("computerised", "Fully computerised", r"computeri[sz]ed"), ("decon-room", "Decontamination room", r"decontamination|steriliz?s?ation room|\bLDU\b"),
]
TOPICS = [("implants", "Implants", r"implant"), ("orthodontics", "Orthodontics", r"orthodont|invisalign"), ("sedation", "Sedation", r"sedation"),
          ("oral-surgery", "Oral surgery", r"oral surgery"), ("endodontics", "Endodontics", r"endodontic"), ("paediatric", "Paediatric dentistry", r"paediatric dent|children's dent")]


def blocks(lines):
    """Split a page at each address, using the first line that ends in a postcode after a short run of address lines."""
    marks = [i for i, line in enumerate(lines) if POSTCODE.search(line) and len(line) < 110]
    for n, mark in enumerate(marks):
        yield lines[max(0, mark - 5):mark + 1], lines[mark + 1:(marks[n + 1] - 4) if n + 1 < len(marks) else len(lines)]


def practice_name(address):
    for line in address:
        if NAME_WORDS.search(line) and "@" not in line and "www" not in line and "http" not in line.lower() and len(line) < 70 and not line.endswith(".uk") and not re.search(r"(?i)\b(BDS|MSc|BChD|DDS)\b", line):
            return re.sub(r"^(\d+[A-Za-z]? |,)", "", re.split(r",|\d{1,3}[-–]\d{1,3} ", line)[0]).strip(" ,.")
    house = next((line for line in address if re.match(r"^[A-Z]\w+ House\b", line)), None)
    return house.split(",")[0] if house else None


def south_west():
    review, practices, links, codes = Review(), {}, [], []
    for key in SW_PAGES:
        source, lines = f"sw-practices-{key}", page_lines(f"sw-practices-{key}")
        for number, (address, body) in enumerate(blocks(lines), 1):
            code, text = postcode(address[-1]), " ".join(body)
            name = practice_name(address)
            twin = next((p for p in practices.values() if p["postcode"] == code), None)
            if twin and (not name or slug(name).replace("-", "")[:8] == slug(twin["name"]).replace("-", "")[:8]):
                if name != twin["name"]:
                    review.add("duplicate", f"{key}: {code}", f"“{name or 'No name'}” has the same postcode as {twin['name']}. Treated as one practice.", source)
                name = twin["name"]
            if not name:
                name = f"Practice at {code}"
                review.add("unmatched-name", f"{key}: {code}", "No practice name found near this address. Shown by postcode.", source)
            head = " ".join(body[:6]).lower()
            if "academic dft post" in head:
                status, why = "separate", "Academic post, recruited separately"
            elif "longitudinal" in head and "not available" in head:
                status, why = "separate", "Linked to a longitudinal post"
            elif "jdfct" in head:
                status, why = "separate", "Linked to a two-year JDFCT post"
            else:
                status, why = "general", None
            if any(line.lower() == "information to follow" for line in body[:3]):
                review.add("incomplete", f"{key}: {name}", "The page says information is to follow.", source)
            pid = f"den:practice:{slug(name)}:{slug(code)}"
            entry = practices.setdefault(pid, {"id": pid, "name": name, "postcode": code, "facilities": [], "topics": [], "src": source})
            for field, table in (("facilities", FACILITIES), ("topics", TOPICS)):
                entry[field] = sorted(set(entry[field]) | {k for k, _, pattern in table if re.search(pattern, text, 0 if k in ("opg", "cbct") else re.I)})
            surgeries = re.search(r"(?i)\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|\d{1,2})[- ](?:fully[- ]\w+,? |modern |dental |spacious |air[- ]conditioned |\w+ed )*surger", text)
            if surgeries and "surgeries" not in entry:
                word = surgeries.group(1).lower()
                entry["surgeries"] = int(word) if word.isdigit() else {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve".split())}.get(word, 15)
            codes.append(code)
            links.append({"schemeId": f"den:dft:south-west:{key}", "practiceId": pid, "cycle": "2026", "status": status, "note": why, "src": source})
    points = geo.postcodes(codes)
    for p in practices.values():
        found = points.get(p["postcode"])
        p.update({**(found or {}), "precision": "postcode" if found else "unmapped"})
        if not found:
            review.add("not-mapped", p["name"], f"Postcode {p['postcode']} was not found.", p["src"])
    review.add("incomplete", "South West practices", "This list is for September 2026 to August 2027. Practices for the 2027 intake are not published, and practices change every year.", "sw-dft-schemes")
    merged = {}
    for link in links:
        row = merged.setdefault((link["schemeId"], link["practiceId"], link["status"]), {**link, "posts": 0})
        row["posts"] += 1
    return {
        "schemaVersion": 1,
        "release": {"id": "den-sw-practices-2026", "profession": "dentistry", "pathway": "dft", "cycle": "2026", "title": "South West training practices, 2026 to 2027",
                    "dataStatus": "historical", "scope": "Practices listed for the year that began in September 2026, in six South West schemes. Not the 2027 list."},
        "sources": source_entries({"sw-dft-schemes", *(f"sw-practices-{k}" for k in SW_PAGES)}), "timeline": [], "rules": [], "pathways": [], "schemes": [],
        "facilityLabels": {k: n for k, n, _ in FACILITIES}, "topicLabels": {k: n for k, n, _ in TOPICS},
        "practices": sorted(practices.values(), key=lambda p: p["id"]), "schemePractices": list(merged.values()),
    }, review.items
