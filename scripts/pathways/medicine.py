"""Build the medicine releases: the UKFP 2027 overview, and the Severn 2027/28 post list."""
import collections, json, re
import geo
from common import HERE, RAW, SOURCES, Review, load_lock, page_lines, page_text, postcode, raw_path, slug, source_entries, squash
from facts_medicine import RULES, SCHOOLS, SEVERN_RULES, TIMELINE
from specialties import LABEL, classify, compact

CYCLE = "2027"
PREFIX = f"med:ukfp:{CYCLE}"


def require(source_id, evidence):
    if squash(evidence).lower() not in page_text(source_id).lower():
        raise SystemExit(f"{source_id}: the page no longer says “{evidence}”. Read the page again before publishing this fact.")


def answer(lines, question, count=1):
    for i, line in enumerate(lines):
        if line.lower().startswith(question.lower()):
            return lines[i + 1:i + 1 + count]
    return []


def tri(text):
    first = text.lower()
    if re.match(r"yes\b", first) or "does have" in first:
        return "yes"
    if re.match(r"no\b|not currently", first) or "are not offered" in first or "unable to" in first:
        return "no"
    return "see-page"


def ratios(review):
    lines, year, school, out = page_lines("ukfp-ratios"), None, None, collections.defaultdict(dict)
    names = {v[1].lower(): k for k, v in SCHOOLS.items()}
    aliases = {"kent, surrey and sussex": "kent-surrey-and-sussex", "leicestershire, northamptonshire and rutland": "leicestershire-northamptonshire-and-rutland",
               "oxford": "oxford-thames-valley", "thames valley (oxford)": "oxford-thames-valley", "yorkshire and the humber": "yorkshire-and-humber",
               "yorkshire & humber": "yorkshire-and-humber", "wales cymru": "wales", "east anglia": "east-of-england"}
    for line in lines:
        if (m := re.fullmatch(r"UKFP (20\d\d)", line)):
            year = m.group(1)
        elif line.lower() in names or line.lower() in aliases:
            school = names.get(line.lower()) or aliases[line.lower()]
        elif year and school and (m := re.match(r"Number of programmes: ([\d,]+)", line)):
            out[school].setdefault(year, {})["programmes"] = int(m.group(1).replace(",", ""))
        elif year and school and (m := re.match(r"First choice preference(?: \(all applicants\))?: ([\d,]+)", line)):
            out[school][year]["firstChoices"] = int(m.group(1).replace(",", ""))
        elif year and school and (m := re.match(r"First preference ratio(?: \(all applicants\))?: ([\d.]+)", line)):
            row = out[school][year]
            row["ratio"] = float(m.group(1))
            if abs(row["firstChoices"] / row["programmes"] - row["ratio"]) > 0.0151:
                review.add("conflict", f"{school} {year}", f"Published ratio {row['ratio']} does not match {row['firstChoices']} ÷ {row['programmes']}.", "ukfp-ratios")
        # From 2026 some applicants wait on a reserve list. "Primary" leaves them out, so it is the one to set beside earlier years.
        elif year and school and (m := re.match(r"First choice preference \(primary allocation only\): ([\d,]+)", line)):
            out[school][year]["primary"] = {"firstChoices": int(m.group(1).replace(",", ""))}
        elif year and school and (m := re.match(r"First preference ratio \(primary allocation only\): ([\d.]+)", line)):
            row = out[school][year]
            row["primary"]["ratio"] = float(m.group(1))
            if abs(row["primary"]["firstChoices"] / row["programmes"] - row["primary"]["ratio"]) > 0.0151:
                review.add("conflict", f"{school} {year}", f"Published primary ratio {row['primary']['ratio']} does not match {row['primary']['firstChoices']} ÷ {row['programmes']}.", "ukfp-ratios")
        elif re.match(r"(Number|First)", line) is None and year and len(line) < 60 and not line.startswith("UKFP"):
            if school and line[0].isupper() and ":" not in line and line.lower() not in names:
                review.add("unmatched-name", line, "Heading in the ratio page that does not match a foundation school we hold.", "ukfp-ratios")
    return out


def national():
    review, sources, schools, sites = Review(), {"ukfp-timeline", "ukfp-ratios"}, [], []
    timeline = []
    for id_, title, start, end, stage, nations, evidence in TIMELINE:
        require("ukfp-timeline", evidence)
        timeline.append({"id": f"{PREFIX}:date:{id_}", "title": title, "start": start, "end": end, "stage": stage, "appliesTo": nations, "status": "confirmed", "src": "ukfp-timeline"})
    rules = []
    for id_, text, source, evidence in RULES:
        require(source, evidence); sources.add(source); rules.append({"id": id_, "text": text, "src": source})
    history = ratios(review)
    for key, (name, _, nation, stay, stay_evidence, links, link_evidence) in SCHOOLS.items():
        source = f"ukfp-school-{key}"
        sources.add(source); require(source, stay_evidence); require(source, link_evidence)
        lines = page_lines(source)
        area = []
        for line in answer(lines, "Geography", 8):
            if line.startswith("This geographical list"):
                break
            area.append(line)
        towns = []
        for line in area:
            line = re.sub(r"^[A-Z][A-Za-z ]+( [Rr]egion| Coast| Yorkshire):", "", line) if ":" in line else line
            towns += [t.strip(" .") for t in re.split(r"[,;]|(?<!St)\. ", re.sub(r"\(.*?\)", "", line)) if t.strip(" .")]
        if key == "peninsula":
            towns = ["Barnstaple", "Exeter", "Plymouth", "Torquay", "Truro"]
        towns = [t for t in towns if len(t) < 32]
        found = geo.northern_ireland(towns) if nation == "Northern Ireland" else geo.places(towns)
        for town in towns:
            if town not in found:
                review.add("not-mapped", f"{name}: {town}", "Named on the official page as an area, or not matched to one town. Listed but not drawn on the map.", source)
        medical = answer(lines, "Linked Medical Schools", 1)
        medical = [m.strip(" .") for m in re.split(r",(?! School of Medicine)", medical[0]) if m.strip(" .")] if medical else []
        years = history.get(key, {})
        if len(years) != 3:
            review.add("incomplete", name, f"First-preference figures found for {sorted(years)} only.", "ukfp-ratios")
        schools.append({
            "id": f"{PREFIX}:{key}", "key": key, "name": name, "nation": nation,
            "stages": ["programme"] if nation == "Northern Ireland" else ["group", "programme"],
            "towns": [{"name": t, **found.get(t, {})} for t in towns], "medicalSchools": medical,
            "bothYearsKnown": tri((answer(lines, "Will applicants be informed") or [""])[0]) if key != "northern-ireland" else "yes",
            "sameLocation": stay, "linksKeptTo": links,
            "f2Abroad": tri((answer(lines, "Does the foundation school allow F2") or [""])[0]),
            "priorityProgrammes": tri((answer(lines, "Does the foundation school offer FPP") or [""])[0]),
            "firstPreferences": {y: years[y] for y in sorted(years)}, "url": SOURCES[source]["url"], "src": source,
        })
    return {
        "schemaVersion": 1,
        "release": {"id": "med-ukfp-2027-schools", "profession": "medicine", "pathway": "ukfp", "cycle": CYCLE, "title": "UK Foundation Programme 2027: schools and dates",
                    "dataStatus": "confirmed", "scope": "All 18 foundation schools. No group or programme lists."},
        "sources": source_entries(sources), "timeline": timeline, "rules": rules, "schools": schools, "groups": [], "programmes": [], "sites": sites,
    }, review.items


# Hospitals whose address is on the Severn trusts page. key, name, trust, postcode, patterns (spaces removed)
SEVERN_SITES = [
    ("bri", "Bristol Royal Infirmary", "BS2 8AE", ["bristolroyalinfirmary"]),
    ("southmead", "Southmead Hospital", "BS10 5NB", ["southmeadhospital"]),
    ("weston", "Weston General Hospital", "BS23 4TQ", ["westongeneralhospital"]),
    ("cheltenham", "Cheltenham General Hospital", "GL53 7AN", []),
    ("gloucester", "Gloucestershire Royal Hospital", "GL1 3NN", []),
    ("gwh", "Great Western Hospital", "SN3 6BB", []),
    ("ruh", "Royal United Hospital", "BA1 3NG", ["hillviewlodge/royalunited"]),
    ("mph", "Musgrove Park Hospital", "TA1 5DA", ["musgroveparkhospital"]),
    ("ydh", "Yeovil District Hospital", "BA21 4AT", ["yeovildistricthospital"]),
]
# Named in the post list, but the pages we hold do not give an address, so they are shown without a map point.
SEVERN_UNMAPPED = [
    ("st-michaels", "St Michael's Hospital, Bristol", ["stmichael'shospital"]),
    ("childrens", "Bristol Royal Hospital for Children", ["bristolroyalhospitalforchildren"]),
    ("bhoc", "Bristol Haematology and Oncology Centre", ["haematologyandoncologycentre"]),
    ("callington", "Callington Road Hospital", ["callingtonroadhospital"]),
    ("blackberry", "Blackberry Hill Hospital", ["blackberryhillhospital"]),
    ("hillview", "Hillview Lodge", ["hillviewlodge"]),
    ("sandalwood", "Sandalwood Court", ["sandalwoodcourt"]),
    ("green-lane", "Green Lane Hospital, Devizes", ["greenlanehospital"]),
    ("victoria", "Victoria Centre", ["victoriacentre"]),
    ("wellsprings", "Wellsprings Hospital, Taunton", ["wellspringshospital"]),
    ("summerlands", "Summerlands Hospital", ["summerlandshospital"]),
    ("rydon", "Rydon House", ["rydonhouse"]),
    ("petherton", "Petherton Resource Centre", ["pethertonresourcecentre"]),
    ("hope-house", "Hope House", ["hopehouse"]),
    ("central-health", "Central Health Clinic", ["centralhealthclinic"]),
    ("st-margarets", "St Margaret's Hospice", ["stmargaret'ssomersethospice"]),
    ("canynge", "Canynge Hall, University of Bristol", ["canyngehall"]),
]
# employer pattern, name, main site when the list names none (None = the trust has more than one)
SEVERN_EMPLOYERS = [
    ("gloucestershire", "Gloucestershire Hospitals NHS Foundation Trust", None),
    ("bristolandweston", "University Hospitals Bristol and Weston NHS Foundation Trust", None),
    ("northbristol", "North Bristol NHS Trust", "southmead"),
    ("greatwestern", "Great Western Hospitals NHS Foundation Trust", "gwh"),
    ("(taunton)", "Somerset NHS Foundation Trust (Taunton)", "mph"),
    ("(yeovil)", "Somerset NHS Foundation Trust (Yeovil)", "ydh"),
    ("hospitalsbath", "Royal United Hospitals Bath NHS Foundation Trust", "ruh"),
]
OFF_SITE = {"general-practice", "psychiatry", "sexual-health", "palliative", "academic"}
LETTERED = re.compile(r"(?:\b\w ){4,}")


def severn_rows():
    """The table in the PDF, cached against the file it came from."""
    lock, cache = load_lock()["severn-posts"]["sha256"], RAW / "severn-posts.rows.json"
    if cache.exists():
        saved = json.loads(cache.read_text("utf-8"))
        if saved["sha256"] == lock:
            return saved["rows"]
    import pdfplumber
    rows = []
    with pdfplumber.open(raw_path("severn-posts")) as pdf:
        for page in pdf.pages:
            for table in page.extract_tables():
                rows += table
    cache.write_text(json.dumps({"sha256": lock, "rows": rows}), "utf-8")
    return rows


def severn(rows=None):
    review, lock = Review(), load_lock()["severn-posts"]["sha256"]
    overrides = json.loads((HERE / "severn_overrides.json").read_text("utf-8"))
    cells = overrides["cells"] if overrides["sha256"] == lock else {}
    if not cells:
        review.add("recheck", "Severn post list", "The PDF has changed since its unreadable cells were read by eye. Check them again.", "severn-posts")
    trusts = page_text("severn-trusts")
    codes = {s[2] for s in SEVERN_SITES}
    for code in codes:
        if code not in trusts:
            raise SystemExit(f"severn-trusts no longer lists {code}")
    points = geo.postcodes(codes)
    sites = [{"id": f"med:site:{k}", "name": n, "postcode": p, **(points[p] or {}), "precision": "postcode", "src": "severn-trusts"} for k, n, p, _ in SEVERN_SITES]
    sites += [{"id": f"med:site:{k}", "name": n, "precision": "unmapped", "src": "severn-posts"} for k, n, _ in SEVERN_UNMAPPED]
    patterns = [(p, k) for k, _, _, ps in SEVERN_SITES for p in ps] + [(p, k) for k, _, ps in SEVERN_UNMAPPED for p in ps]
    school, programmes, seen = f"{PREFIX}:severn", [], {}
    group_ids = {"Severn - North": "north", "Severn - South": "south", "FPP": "fpp", "SFP": "sfp"}

    def employer(cell, code, year):
        joined = compact(cell)
        for pattern, name, main in SEVERN_EMPLOYERS:
            if pattern in joined:
                return name, main
        review.add("unreadable", f"{code} F{year} employer", f"Could not read “{squash(cell)}”.", "severn-posts")
        return None, None

    for row in rows or severn_rows():
        if len(row) < 11 or not re.search(r"SEV/", compact(row[2] or "").upper()):
            continue
        code = re.sub(r"\s+", "", row[2])
        fix = cells.get(code, {})
        group = next((g for name, g in group_ids.items() if compact(name) in compact(row[1])), None) or ("sfp" if "sfp" in compact(row[1]) else None)
        if group is None:
            review.add("unmatched-name", code, f"Group “{squash(row[1])}” is not one we know.", "severn-posts")
        if code in seen:
            review.add("duplicate", code, "The same code appears twice. The first row was kept.", "severn-posts")
            continue
        posts = []
        for year, employer_at, slots in ((1, 3, (4, 5, 6)), (2, 7, (8, 9, 10, 11, 12, 13))):
            raw_employer = fix.get(f"f{year}e", row[employer_at])
            employer_name, main = employer(raw_employer, code, year)
            for order, index in enumerate(slots, 1):
                text = fix.get(f"f{year}p{order}", row[index] if index < len(row) else None)
                if not text:
                    if order <= 3:
                        review.add("unreadable", f"{code} F{year} placement {order}", "The cell is empty in the published table. Shown as not published.", "severn-posts")
                        posts.append({"year": year, "order": order, "specialty": None, "title": None, "employer": employer_name, "siteId": None, "siteBasis": "unknown"})
                    continue
                key, also = classify(text, [p for p, _ in patterns])
                joined = compact(text).replace("’", "'")
                stated = next((k for p, k in patterns if p in joined), None)
                if key is None:
                    review.add("unmatched-name", f"{code} F{year} placement {order}", f"“{squash(text)}” is not a specialty we recognise.", "severn-posts")
                shown = squash(text)
                if LETTERED.search(shown):
                    shown = LABEL[key][0] if key else re.sub(r"\s", "", shown)
                site = stated or (main if key not in OFF_SITE else None)
                posts.append({"year": year, "order": order, "specialty": key, **({"also": also} if also else {}), "title": shown, "employer": employer_name,
                              "siteId": f"med:site:{site}" if site else None, "siteBasis": "stated" if stated else "employer" if site else "unknown"})
        seen[code] = True
        programmes.append({"id": f"{school}:{code}", "code": code, "schoolId": school, "groupId": f"{school}:{group}", "kind": {"sfp": "Specialised", "fpp": "Priority"}.get(group, "Standard"),
                           "posts": posts, "src": "severn-posts"})
    counts = collections.Counter(p["groupId"].rsplit(":", 1)[1] for p in programmes)
    require("severn-two-year", "The “Severn – North” group contains 204 programmes")
    require("severn-two-year", "The “Severn – South” group contains 188 programmes")
    require("severn-two-year", "The programmes are split between the North (199) and South (168) groups")
    review.add("conflict", "Severn group sizes", f"The page gives 204 North and 188 South in one place, and 199 and 168 in another. The post list itself has {counts['north']} and {counts['south']}, which is what we show.", "severn-two-year")
    rules = []
    for id_, text, source, evidence in SEVERN_RULES:
        require(source, evidence); rules.append({"id": id_, "text": text, "src": source})
    names = {"north": "Severn North", "south": "Severn South", "sfp": "Specialised Foundation Programme", "fpp": "Foundation Priority Programmes"}
    areas = {"north": "Gloucestershire and Swindon, with some of Bath, Bristol and Weston-super-Mare", "south": "Taunton and Yeovil, with some of Bath, Bristol and Weston-super-Mare", "sfp": "", "fpp": ""}
    return {
        "schemaVersion": 1,
        "release": {"id": "med-ukfp-2027-severn", "profession": "medicine", "pathway": "ukfp", "cycle": CYCLE, "title": "Severn post list, F1 2027 to F2 2028",
                    "dataStatus": "provisional", "scope": "Every programme on the list dated 7 December 2026. The school says it is indicative and may change.", "published": "2026-12-07"},
        "sources": source_entries({"severn-posts", "severn-trusts", "severn-two-year"}), "timeline": [], "rules": rules, "schools": [],
        "groups": [{"id": f"{school}:{g}", "schoolId": school, "name": names[g], "area": areas[g], "programmeCount": counts[g], "src": "severn-two-year"} for g in ("north", "south", "sfp", "fpp")],
        "sites": sites, "programmes": programmes,
    }, review.items
