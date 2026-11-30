"""Write data/atus.json out as two flat CSV tables anyone can open in a spreadsheet.

Usage:
    python3 scripts/export_csv.py

Output (one row per group x day type x activity or companion x year):
    data/atus_activities.csv
    data/atus_who_with.csv
Field descriptions: data/README.md. The site itself only reads data/atus.json.
"""
import csv, json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

# BLS names in https://download.bls.gov/pub/time.series/tu/tu.age
AGES = {"000": "All ages 15+", "102": "15-19", "103": "15-24", "020": "20-24", "031": "25-34", "038": "35-44",
        "042": "45-54", "049": "55-64", "065": "65+", "113": "65-74", "078": "75+"}
DAYS = {"00": "All days", "19": "Nonholiday weekdays", "16": "Weekends and holidays"}
ACTIVITIES = {
    "600001": "Personal care, including sleep", "600003": "Household activities",
    "600007": "Caring for and helping household members", "600010": "Caring for and helping nonhousehold members",
    "600013": "Working and work-related activities", "600016": "Educational activities",
    "600018": "Purchasing goods and services", "600022": "Eating and drinking",
    "600023": "Leisure and sports (total)", "600024": "Socializing and communicating",
    "600025": "Watching TV", "600030": "Organizational, civic, and religious activities",
    "600033": "Telephone calls, mail, and e-mail", "600034": "Other activities, not elsewhere classified",
    "600058": "Playing games and computer use for leisure",
}
# Exact BLS names, from https://download.bls.gov/pub/time.series/tu/tu.who
WHO = {"01": "Alone", "02": "Others present (not alone)", "03": "Spouse only", "24": "Family (living in HH)",
       "29": "WHO data not available", "35": "Co-workers, colleagues, clients",
       "36": "Own household child under age 18", "40": "Household members", "41": "Nonhousehold members",
       "42": "Family (not living in household)", "43": "Friends, neighbors, or acquaintances",
       "44": "Other, nonhousehold members", "45": "Nonfamily (living in household)"}
UNLABELED = "not used by the site; see BLS tu.who / tu.age for the label"

def main():
    d = json.loads((DATA / "atus.json").read_text())
    years = d["years"]

    with open(DATA / "atus_activities.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["age_code", "age_group", "day_code", "day_type", "activity_code", "activity", "year", "minutes_per_day"])
        for age, days in d["act"].items():
            for day, acts in days.items():
                for act, vals in acts.items():
                    for y, v in zip(years, vals):
                        w.writerow([age, AGES.get(age, UNLABELED), day, DAYS[day], act, ACTIVITIES[act], y, "" if v is None else v])

    with open(DATA / "atus_who_with.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["who_code", "who_with", "age_code", "age_group", "day_code", "day_type", "year", "waking_minutes_per_day"])
        for key, vals in d["who"].items():
            who, age, day = key.split("|")
            for y, v in zip(years, vals):
                w.writerow([who, WHO.get(who, UNLABELED), age, AGES.get(age, UNLABELED), day, DAYS[day], y, "" if v is None else v])

if __name__ == "__main__":
    main()
