"""Dentistry facts read from official pages by a person, with the extract that must still be there. UK local time."""
DFT = ["England", "Wales", "Northern Ireland"]
SC = ["Scotland"]
NOTES = {"upgrades": "Official pages disagree: one says 2pm, another 4pm. Work to 2pm."}
# id, title, start, end, pathway, stage, status, nations, source, evidence
TIMELINE = [
    ("applications", "DFT applications", "2026-07-23T10:00", "2026-08-26T10:00", "dft", "applied", "confirmed", DFT, "dft-timeline", "Applications close Date: 26 August 2026 Time: 10am"),
    ("sjt", "Situational Judgement Test", "2026-11-04", "2026-11-12", "dft", "applied", "confirmed", DFT, "dft-timeline", "Date: 4 November to 12 November 2026"),
    ("preferencing", "Rank DFT schemes", "2027-04-07", "2027-05-06T10:00", "dft", "applied", "subject-to-change", DFT, "dft-timeline", "Preferencing closes Date: 6 May 2027 (subject to change) Time: 10am"),
    ("offers", "First DFT offers", "2027-05-18", None, "dft", "offered", "subject-to-change", DFT, "dft-timeline", "Initial offers Date: 18 May 2027 (subject to change)"),
    ("finals", "Dental school results", "2027-06-02T12:00", None, "dft", "offered", "confirmed", DFT, "dft-timeline", "Dental school exam results Date: 2 June 2027 Time: 12pm"),
    # The timeline page says 4pm and the ranking page says 2pm. The earlier one is safer to show.
    ("upgrades", "Upgrades end", None, "2027-06-03T14:00", "dft", "offered", "subject-to-change", DFT, "dft-ranking", "upgrade deadline of 2pm, Thursday 3 June 2027"),
    ("regions", "Your details go to the region. Practice allocation starts after this, and each region runs its own", "2027-06-09", None, "dft", "scheme", "confirmed", DFT, "dft-timeline", "Transfer of information (TOI) to regions Date: 9 June 2027"),
    ("start", "DFT posts start", "2027-09-01", None, "dft", "practice", "confirmed", DFT, "dft-timeline", "Post commences Date: 1 September 2027"),
    ("sc-applications", "Scottish DVT applications", "2026-09-16T12:00", "2026-10-09T12:00", "dvt", "applied", "subject-to-change", SC, "scot-dvt", "Friday, 9th October 2026 at 12pm Oriel closes for DVT applications"),
    ("sc-outcomes", "Application outcomes, by", None, "2026-12-01", "dvt", "applied", "subject-to-change", SC, "scot-dvt", "By Tuesday, 1st December 2026 Application Outcomes released via Oriel"),
    ("sc-rural", "Visits open, rural practices only", "2027-05-21T10:00", None, "dvt", "visits", "subject-to-change", SC, "scot-dvt", "Friday, 21st May 2027 at 10am Visitation is open to rural practices only from this date"),
    ("sc-visits", "Visits open, all practices", "2027-05-24T10:00", "2027-06-07T14:00", "dvt", "visits", "subject-to-change", SC, "scot-dvt", "Monday, 24th May 2027 at 10am Visitation commences for all other practices"),
    ("sc-preferences", "Rank up to seven trainers", "2027-05-28T10:00", "2027-06-07T14:00", "dvt", "visits", "subject-to-change", SC, "scot-dvt", "Friday, 28th May 2027 at 10am Candidate preferencing window opens"),
    ("sc-results", "Matching results. You have 48 hours to answer", "2027-06-09T14:00", None, "dvt", "matched", "subject-to-change", SC, "scot-dvt", "Wednesday, 9th June 2027 at 2pm Matching results released to candidates on Oriel"),
    ("sc-clearing", "Clearing opens", "2027-06-14T16:00", None, "dvt", "matched", "subject-to-change", SC, "scot-dvt", "Monday, 14th June 2027 by 4pm Clearing Opens"),
    ("sc-start", "Scottish posts start", "2027-09-01", None, "dvt", "practice", "subject-to-change", SC, "scot-dvt", "Wednesday, 1st September 2027 Training posts commence"),
]
PATHWAYS = [
    {"id": "dft", "name": "Dental Foundation Training", "short": "DFT", "nations": DFT, "length": "12 months",
     "how": "You rank schemes. One national rank, based only on the SJT, decides who gets which scheme. The practice comes later.", "src": "dft-ranking"},
    {"id": "jdfct", "name": "Joint Dental Foundation and Core Training", "short": "JDFCT", "nations": DFT, "length": "24 months",
     "how": "A two-year post that joins foundation and core training. You apply through the same vacancy and rank it with the other schemes.", "src": "dft-preferencing"},
    {"id": "longitudinal", "name": "Longitudinal and early years posts", "short": "Longitudinal", "nations": DFT, "length": "24 months",
     "how": "Two-year posts that some regions list as separate schemes. Read the region's description before ranking one.", "src": "dft-popularity-page"},
    {"id": "dvt", "name": "Dental Vocational Training, Scotland", "short": "DVT", "nations": SC, "length": "12 months",
     "how": "You visit practices, then rank up to seven trainers. Trainers rank applicants too, and the two lists are matched.", "src": "scot-dvt-handbook"},
]
RULES = [
    ("scheme-not-practice", "dft", "A DFT offer is for a scheme, not a practice. The region allocates the practice afterwards.", "dft-preferencing", "scheme"),
    ("not-wanted", "dft", "Rank a scheme only if you would accept it. Anything you mark Not Wanted will not be offered, and if everything you ranked is gone you may get no offer.", "dft-preferencing", "Not Wanted"),
    ("sjt", "dft", "Your national rank comes from the SJT alone.", "dft-ranking", "SJT"),
    ("seven", "dvt", "You can rank up to seven trainers. Listing fewer lowers the chance of a match.", "scot-dvt-handbook", "You can include up to seven trainers on your preference list"),
    ("trainer-led", "dvt", "First choices that match each other are placed first, then first with second, and so on. If there is a tie, the trainer's order decides.", "scot-dvt-handbook", "please note the process is led by the trainer’s higher choice"),
    ("direct", "dvt", "Trainers can offer a direct appointment during the visit window. If you accept one, your ranked list no longer counts.", "scot-dvt-handbook", "preference list will be disregarded"),
    ("no-answer", "dvt", "You have 48 hours to answer a match. Rejecting it, or not answering, withdraws your application.", "scot-dvt-handbook", "If you reject your offer, your application will be also considered withdrawn"),
]
