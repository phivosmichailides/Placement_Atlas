"""Fictional data for trying the tools. Every name says so, every record says so, and it is never mixed with real options."""
import random

SPECIALTIES = [("general-surgery", "General surgery"), ("acute-medicine", "Acute internal medicine"), ("emergency-medicine", "Emergency medicine"), ("geriatrics", "Geriatric medicine"),
               ("paediatrics", "Paediatrics"), ("obstetrics", "Obstetrics and gynaecology"), ("general-practice", "General practice"), ("psychiatry", "Psychiatry"),
               ("cardiology", "Cardiology"), ("respiratory", "Respiratory medicine"), ("orthopaedics", "Trauma and orthopaedics"), ("intensive-care", "Intensive care medicine")]


def release(id_, profession, pathway, title):
    return {"id": id_, "profession": profession, "pathway": pathway, "cycle": "sample", "title": title, "dataStatus": "fictional",
            "scope": "Made-up options for trying the tools. None of these places or programmes exist."}


SOURCE = {"sample": {"title": "Fictional sample made for Placement Atlas", "publisher": "Placement Atlas", "url": None, "cycle": "sample", "licence": "own-work", "retrieved": None, "sha256": None}}


def medicine():
    rng, school = random.Random(2027), "med:sample:school"
    names = [("a", "Sample Hospital A", 52.60, -1.90), ("b", "Sample Hospital B", 52.75, -1.55), ("c", "Sample Hospital C", 52.48, -1.35), ("d", "Sample Hospital D", 52.88, -1.80)]
    sites = [{"id": f"med:sample:site:{k}", "name": n, "lat": la, "lng": lo, "precision": "fictional", "src": "sample"} for k, n, la, lo in names]
    groups = [{"id": f"{school}:{g}", "schoolId": school, "name": n, "area": "Fictional", "programmeCount": 20, "src": "sample"} for g, n in (("one", "Sample Group One"), ("two", "Sample Group Two"))]
    programmes = []
    for g, group in enumerate(groups):
        pool = sites[g * 2:g * 2 + 2]
        for n in range(1, 21):
            first, second = pool[n % 2], pool[0] if n % 3 else pool[1]
            picks = rng.sample(SPECIALTIES, 6)
            posts = []
            for i, (key, label) in enumerate(picks):
                site = first if i < 3 else second
                away = key == "general-practice"
                posts.append({"year": 1 if i < 3 else 2, "order": i % 3 + 1, "specialty": key, "title": label, "employer": "Sample NHS Trust",
                              "siteId": None if away else site["id"], "siteBasis": "unknown" if away else "stated"})
            code = f"SAMPLE/{'AB'[g]}/{n:03d}"
            programmes.append({"id": f"{school}:{code}", "code": code, "schoolId": school, "groupId": group["id"], "kind": "Standard", "posts": posts, "src": "sample"})
    return {"schemaVersion": 1, "release": release("med-sample", "medicine", "ukfp", "Fictional sample programmes"), "sources": SOURCE, "timeline": [], "rules": [],
            "schools": [{"id": school, "key": "sample", "name": "Sample Foundation School", "nation": "Fictional", "stages": ["group", "programme"], "towns": [], "medicalSchools": [], "bothYearsKnown": "yes",
                         "sameLocation": "varies", "linksKeptTo": "group", "f2Abroad": "no", "priorityProgrammes": "no", "firstPreferences": {}, "url": None, "src": "sample"}],
            "groups": groups, "programmes": programmes, "sites": sites}


def dentistry():
    rng, practices, links = random.Random(2028), [], []
    scheme = {"id": "den:sample:scheme", "name": "Sample Scheme", "region": "Fictional", "regionKey": "sample", "kind": "standard", "kindLabel": "12-month scheme", "pathway": "dft", "months": 12, "history": {}, "inLatest": True, "src": "sample"}
    facilities, topics = ["digital-xray", "scanner", "rotary-endo", "opg", "cbct"], ["implants", "orthodontics", "sedation", "oral-surgery", "endodontics", "paediatric"]
    for n in range(1, 13):
        pid = f"den:practice:sample-{n:02d}"
        practices.append({"id": pid, "name": f"Sample Practice {n}", "facilities": sorted(rng.sample(facilities, rng.randint(0, 4))), "topics": sorted(rng.sample(topics, rng.randint(0, 3))),
                          **({"surgeries": rng.randint(2, 9)} if n % 4 else {}), "lat": round(52.4 + rng.random() * 0.6, 4), "lng": round(-2.0 + rng.random() * 0.9, 4), "precision": "fictional", "src": "sample"})
        links.append({"schemeId": scheme["id"], "practiceId": pid, "cycle": "sample", "status": "separate" if n == 12 else "general", "note": "Linked to a two-year JDFCT post" if n == 12 else None, "posts": 1, "src": "sample"})
    return {"schemaVersion": 1, "release": release("den-sample", "dentistry", "dft", "Fictional sample practices"), "sources": SOURCE, "timeline": [], "rules": [], "pathways": [], "schemes": [scheme],
            "practices": practices, "schemePractices": links}
