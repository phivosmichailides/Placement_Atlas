"""Facts read from official pages by a person, each with a short extract that must still be on the page.

build.py re-checks every `evidence` extract on every run. If one has gone, the build stops: the page has changed and
the fact has to be read again. Times are UK local time.
"""
T = "ukfp-timeline"
UK_ALL = ["England", "Scotland", "Wales", "Northern Ireland"]
TWO_STAGE = ["England", "Scotland", "Wales"]

# id, title, start, end, stage it belongs to, nations, evidence
TIMELINE = [
    ("applications", "Applications open and close", "2026-09-23", "2026-10-07T12:00", "applied", UK_ALL,
     "opens on 23 September and closes 07 October 2026 12:00 midday (BST)"),
    ("preallocation-outcomes", "Pre-allocation outcomes, week beginning", "2026-12-14", None, "applied", UK_ALL,
     "Week beginning 14 December 2026"),
    ("sfp1-withdraw", "Last chance to withdraw from an SFP pathway 1 offer", None, "2027-01-15T12:00", "applied", ["England"],
     "Deadline for applicants to withdraw from SFP pathway 1 offers"),
    ("preallocation-withdraw", "Last chance to withdraw from pre-allocation or a Local Matching Scheme", None, "2027-01-27T12:00", "applied", UK_ALL,
     "Deadline for applicants to withdraw from Local Matching Schemes"),
    ("school-preferences", "Foundation school preferences due", None, "2027-02-10T12:00", "applied", UK_ALL,
     "10 February 2027 (12:00 midday GMT) Deadline for applicants to finish preferencing Foundation Schools"),
    ("school-allocation", "Allocation to a foundation school", "2027-02-25", None, "applied", UK_ALL,
     "25 February 2027 Allocation to a Foundation School"),
    ("references", "Reference window", "2027-02-25", "2027-04-29T12:00", "school", UK_ALL,
     "Reference submission window opens in Oriel and closes on 29 April 2027"),
    ("group-preferences", "Rank your groups", "2027-02-25T12:00", "2027-03-10T12:00", "school", TWO_STAGE,
     "between 25 February (12:00 midday GMT)-10 March 2027 (12:00 midday GMT)"),
    ("ni-programme-preferences", "Rank your programmes (Northern Ireland)", "2027-02-25T12:00", "2027-03-31T12:00", "school", ["Northern Ireland"],
     "between 25 February (12:00 midday GMT) – 31 March 2027 (12:00 midday BST)"),
    ("group-results", "Group results", "2027-03-18T15:00", None, "school", TWO_STAGE,
     "Group match results released in Oriel to applicants"),
    ("programme-preferences", "Rank your programmes", "2027-03-18T15:00", "2027-03-31T12:00", "group", TWO_STAGE,
     "Deadline for all applicants in England, Scotland, Wales and Northern Ireland foundation schools to complete their programme preferencing"),
    ("programme-results", "Programme results", "2027-04-14", None, "group", UK_ALL,
     "14 April 2027 Programme match results released in Oriel"),
    ("shadowing", "Induction and shadowing (employers may start earlier)", "2027-07-28", "2027-08-03", "programme", UK_ALL,
     "28 July – 03 August 2027 Mandatory induction and shadowing period"),
    ("start", "Foundation Programme starts", "2027-08-04", None, "programme", UK_ALL,
     "Official 2027 Foundation Programme start date"),
]

# slug: (name, name used in the ratio tables, nation, stay in one place?, evidence, links kept to, evidence)
#   stay: yes / varies / no      links: programme / group / school / none
SCHOOLS = {
    "east-of-england": ("East of England", "East of England", "England", "varies", "Some stay in the same hospital and some change hospitals between F1 and F2", "group", "the link is preserved to group level"),
    "kent-surrey-and-sussex": ("Kent, Surrey and Sussex", "KSS", "England", "yes", "KSS programmes are in the same trust for the 2-year training programme", "group", "Links are honoured only up to the group-matching stage"),
    "leicestershire-northamptonshire-and-rutland": ("Leicestershire, Northamptonshire and Rutland", "LNR", "England", "varies", "some doctors will rotate between sites and/or Trusts between their F1 and F2 years", "none", "linked applications? No"),
    "london": ("London", "London", "England", "no", "for their 2-year training programme? No", "none", "linked applications? No"),
    "north-west-of-england": ("North West of England", "North West of England", "England", "yes", "for their 2-year training programme? Yes", "group", "Match to group only"),
    "northern": ("Northern", "Northern", "England", "yes", "allocated to one Local Education Provider for the duration of training", "school", "the link is broken once allocation to Foundation School is confirmed"),
    "northern-ireland": ("Northern Ireland", "Northern Ireland", "Northern Ireland", "varies", "a specific Trust area for F1 and a different Trust for F2", "school", "will honour linked application to a School level"),
    "oxford-thames-valley": ("Thames Valley (Oxford)", "Thames Valley Oxford", "England", "varies", "The majority spend F1 and F2 at different Trusts and sites", "none", "linked applications? No"),
    "peninsula": ("Peninsula", "Peninsula", "England", "varies", "very small number (13) 2-year programmes that have different F1 and F2 locations", "unknown", "Please see the website for current guidance"),
    "scotland": ("Scotland", "Scotland", "Scotland", "varies", "may require a foundation doctor to move hospital/location during their programme", "group", "Scotland we will link to group stage"),
    "severn": ("Severn", "Severn", "England", "yes", "all programmes will be 2 years in the same location", "group", "the link will be maintained only up to the Group-Matching stage"),
    "trent": ("Trent", "Trent", "England", "varies", "some doctors will rotate between sites and/or Trusts between their F1 and F2 years", "none", "linked applications? No"),
    "wales": ("Wales", "Wales", "Wales", "yes", "placements are arranged by regions based around a single hospital or group of nearby hospitals", "group", "we consider linked applications down to “group” level"),
    "wessex": ("Wessex", "Wessex", "England", "varies", "except for hospital trusts with more than one site and some community placements", "none", "linked applications? No."),
    "west-midlands-central": ("West Midlands Central", "West Midlands Central", "England", "varies", "some doctors will rotate between sites and/or Trusts between their F1 and F2 years", "none", "linked applications? No"),
    "west-midlands-north": ("West Midlands North", "West Midlands North", "England", "varies", "some doctors will rotate between sites and/or Trusts between their F1 and F2 years", "none", "linked applications? No"),
    "west-midlands-south": ("West Midlands South", "West Midlands South", "England", "varies", "some doctors will rotate between sites and/or Trusts between their F1 and F2 years", "none", "linked applications? No"),
    "yorkshire-and-humber": ("Yorkshire and Humber", "Yorkshire and Humber", "England", "varies", "23% of East Yorkshire programmes are in the same trust for FY1 & FY2", "group", "linked applications are matched to Group only"),
}

# Rules shown in the allocation guide. In our own words; evidence proves the page still supports them.
RULES = [
    ("same-rank", "Everyone gets one computer-generated rank. The same rank is used for school, group and programme, and you are not told it before you preference.",
     "ukfp-group-programme", "The same rank will be used at all stages"),
    ("two-pass", "Each stage runs twice through the list. The first pass only gives people their first choice. The second pass places everyone still waiting in the highest choice that has room.",
     "ukfp-group-programme", "two-pass system"),
    ("only-yours", "You can only rank programmes in the school and group you have been matched to.",
     "ukfp-group-programme", "only able to preference programmes in your allocated foundation school and/or matched group"),
    ("random-programme", "If none of the programmes you ranked has room, you are placed at random in one that is still empty, after everyone else has been matched.",
     "ukfp-programme-match", "the system will randomly allocate you to a vacant programme"),
    ("save", "Oriel does not save preferences for you. Press Save, use one tab, and do not use a phone.",
     "ukfp-group-programme", "The system will not autosave your preferences"),
    ("export", "Once programme preferencing opens, Oriel lets you download the programme list as a spreadsheet. You can load that file here.",
     "ukfp-group-programme", "This export will be in an Excel compatible file"),
]
SEVERN_RULES = [
    ("severn-rank-all", "In Severn you need to rank every programme in your group. If you rank nothing, you are placed at random.",
     "severn-two-year", "You are required to rank ALL PROGRAMMES in your Group"),
]
