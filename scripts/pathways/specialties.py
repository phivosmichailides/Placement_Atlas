"""One vocabulary for the many ways placement lists spell a specialty. Patterns are matched with spaces removed, because
some official PDFs letter-space their text. The published wording is always kept next to the normalised name."""
import re

# key, label, area, patterns
SPECIALTIES = [
    ("academic", "Academic", "Academic and education", ["academic"]),
    ("medical-education", "Medical education", "Academic and education", ["medicaleducation"]),
    ("acute-medicine", "Acute internal medicine", "Acute and emergency", ["acuteinternalmedicine", "acutemedicine", "amuwithsomegim"]),
    ("emergency-medicine", "Emergency medicine", "Acute and emergency", ["emergencymedicine", "accidentandemergency", "accident&emergency", "emergencydepartment"]),
    ("intensive-care", "Intensive care medicine", "Acute and emergency", ["intensivecaremedicine", "intensivecare", "criticalcare"]),
    ("anaesthetics", "Anaesthetics", "Acute and emergency", ["anaesthetics", "anaesthesia"]),
    ("cardiology", "Cardiology", "Medicine", ["cardiology", "cardiogeriatrics"]),
    ("respiratory", "Respiratory medicine", "Medicine", ["respiratorymedicine", "respiratory"]),
    ("gastroenterology", "Gastroenterology", "Medicine", ["gastroenterology"]),
    ("hepatology", "Hepatology", "Medicine", ["hepatology"]),
    ("endocrinology", "Endocrinology and diabetes", "Medicine", ["endocrinology", "endocrine"]),
    ("geriatrics", "Geriatric medicine", "Medicine", ["geriatricmedicine", "geriatrics", "orthogeriatrics", "careoftheelderly", "elderlycare", "elderlymedicine", "careofolderpeople", "medicineforolderpeople"]),
    ("stroke", "Stroke medicine", "Medicine", ["strokemedicine", "stroke"]),
    ("renal", "Renal medicine", "Medicine", ["renalmedicine"]),
    ("rheumatology", "Rheumatology", "Medicine", ["rheumatology"]),
    ("neurology", "Neurology", "Medicine", ["neurology"]),
    ("haematology", "Haematology", "Medicine", ["haematology"]),
    ("oncology", "Oncology", "Medicine", ["clinicaloncology", "medicaloncology", "oncology"]),
    ("infectious-diseases", "Infectious diseases", "Medicine", ["infectiousdiseases"]),
    ("palliative", "Palliative medicine", "Medicine", ["palliativemedicine", "palliativecare"]),
    ("dermatology", "Dermatology", "Medicine", ["dermatology"]),
    ("microbiology", "Medical microbiology", "Medicine", ["medicalmicrobiology"]),
    ("general-medicine", "General internal medicine", "Medicine", ["generalinternalmedicine", "general(internal)medicine", "generalmedicine"]),
    ("colorectal", "Colorectal surgery", "Surgery", ["colorectalsurgery", "colorectal"]),
    ("upper-gi", "Upper GI surgery", "Surgery", ["uppergisurgery"]),
    ("hepatobiliary", "Hepatobiliary surgery", "Surgery", ["hepatobiliarysurgery"]),
    ("vascular", "Vascular surgery", "Surgery", ["vascularsurgery"]),
    ("urology", "Urology", "Surgery", ["urology"]),
    ("breast", "Breast surgery", "Surgery", ["breastsurgery"]),
    ("transplant", "Transplant surgery", "Surgery", ["transplantsurgery"]),
    ("neurosurgery", "Neurosurgery", "Surgery", ["neurosurgery"]),
    ("ent", "Otolaryngology (ENT)", "Surgery", ["otolaryngology", "otolarangology"]),
    ("ophthalmology", "Ophthalmology", "Surgery", ["ophthalmology"]),
    ("paediatric-surgery", "Paediatric surgery", "Women and children", ["paediatricsurgery"]),
    ("orthopaedics", "Trauma and orthopaedics", "Surgery", ["traumaandorthopaedic", "trauma&orthopaedic", "orthopaedics"]),
    ("general-surgery", "General surgery", "Surgery", ["generalsurgery", "gisurgery", "gensurg"]),
    ("obstetrics", "Obstetrics and gynaecology", "Women and children", ["obstetrics", "obs&gyn", "obsandgyn", "gynaecology"]),
    ("paediatrics", "Paediatrics", "Women and children", ["paediatrics", "communitychildhealth", "neonatology", "neonatalmedicine", "neonates"]),
    ("general-practice", "General practice", "Community and mental health", ["generalpractice"]),
    ("psychiatry", "Psychiatry", "Community and mental health", ["psychiatry", "mentalhealth"]),
    ("sexual-health", "Sexual and reproductive health", "Community and mental health", ["sexualandreproductivehealth", "sexualhealth", "genitourinarymedicine"]),
    ("public-health", "Public health", "Community and mental health", ["publichealth"]),
    ("rehabilitation", "Rehabilitation medicine", "Medicine", ["rehabilitationmedicine", "neurorehabilitation"]),
    ("cardiothoracic", "Cardiothoracic surgery", "Surgery", ["cardiothoracicsurgery", "cardiothoracics", "cardiacsurgery", "thoracicsurgery"]),
    ("plastics", "Plastic surgery", "Surgery", ["plasticsurgery"]),
    ("maxillofacial", "Oral and maxillofacial surgery", "Surgery", ["maxillofacial"]),
    ("radiology", "Radiology", "Diagnostics", ["clinicalradiology", "radiology"]),
    ("histopathology", "Histopathology", "Diagnostics", ["histopathology"]),
]
# Short forms, matched only as whole words and only when nothing above matched, so "GP" is found and "group" is not.
SHORT = {"nephrology": "renal", "gp": "general-practice", "ed": "emergency-medicine", "a&e": "emergency-medicine", "itu": "intensive-care", "icu": "intensive-care", "amu": "acute-medicine",
         "t&o": "orthopaedics", "ortho": "orthopaedics", "o&g": "obstetrics", "ent": "ent", "gum": "sexual-health", "coe": "geriatrics", "cote": "geriatrics", "paeds": "paediatrics",
         "camhs": "psychiatry", "resp": "respiratory", "gastro": "gastroenterology", "endo": "endocrinology", "haem": "haematology", "gim": "general-medicine", "omfs": "maxillofacial"}
LABEL = {key: (label, area) for key, label, area, _ in SPECIALTIES}


def short_form(text):
    words = re.split(r"[^a-z0-9&]+", re.sub(r"\s*&\s*", "&", (text or "").lower()))
    keys = list(dict.fromkeys(SHORT[w] for w in words if w in SHORT))
    return (keys[0], keys[1:]) if keys else (None, [])


def compact(text):
    return re.sub(r"\s+", "", text or "").lower()


def classify(text, places=()):
    """The specialty named first, plus any others named in the same cell. ("general-surgery", ["urology"])

    `places` are hospital names to ignore, so "Haematology and Oncology Centre" is not read as a specialty."""
    joined, hits = compact(text).replace("’", "'"), []
    for place in places:
        joined = joined.replace(place, "|")
    for key, _, _, patterns in SPECIALTIES:
        positions = [(joined.find(p), -len(p)) for p in patterns if p in joined]
        if positions:
            hits.append((*min(positions), key))
    # Drop a hit that lies inside a longer one that starts at or before it, e.g. "generalsurgery" vs "gisurgery".
    kept = []
    for start, length, key in sorted(hits):
        if any(s <= start and start - length <= s - l for s, l, _ in kept):
            continue
        kept.append((start, length, key))
    names = [key for _, _, key in kept]
    return (names[0], names[1:]) if names else short_form(text)
