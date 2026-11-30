# Data: The Case of the Shrinking Hour

All data comes from one source: the **American Time Use Survey (ATUS)**, run by the U.S. Bureau of
Labor Statistics (BLS). Each year a sample of Americans aged 15 and older records everything they
did on one day, and who they were with. BLS publishes the yearly averages as time series.

We use those **published annual averages**, not the individual survey responses (microdata).
ATUS data is published by a U.S. federal agency and is in the public domain.

- Raw files we downloaded from: https://download.bls.gov/pub/time.series/tu/
  (`tu.series` lists every series and its codes, `tu.data.1.AllData` holds every value in hours
  per day, `tu.txt` documents the layout)
- Published tables, readable in a browser: https://www.bls.gov/tus/tables.htm
- Survey documentation and microdata (not used): https://www.bls.gov/tus/

## Files

| File | What it is | Who uses it |
| --- | --- | --- |
| `atus.json` | Everything the site loads, in one compact file | The website (`js/main.js`) |
| `atus_activities.csv` | Table 1 below, flattened: one row per value | People: open in Google Sheets or Excel |
| `atus_who_with.csv` | Table 2 below, flattened: one row per value | People: open in Google Sheets or Excel |

The two CSVs hold exactly the same numbers as `atus.json`. They are generated from it by
`scripts/export_csv.py`. `atus.json` itself is built from the BLS files by `scripts/fetch_atus.py`.

**Years:** 2003–2025 (2010–2025 for who-with). **Units:** minutes per day, averaged over everyone in
the group, including people who did not do the activity that day. BLS publishes hours; our script
multiplies by 60 and rounds to one decimal.

**Blank / `null` values:** BLS published no estimate. All of 2020 is blank, because BLS paused
collection during the pandemic and published no comparable annual figure.

## Table 1: Activities (`atus_activities.csv`)

Average minutes per day spent on each activity, by age group and type of day. 7,636 rows.

| Field | Type | Meaning |
| --- | --- | --- |
| `age_code` | text | BLS age code (see codes below) |
| `age_group` | text | Readable age group |
| `day_code` | text | BLS day-type code |
| `day_type` | text | All days, nonholiday weekdays, or weekends and holidays |
| `activity_code` | text | BLS activity code |
| `activity` | text | Activity name (BLS category, lightly shortened) |
| `year` | integer | Survey year, 2003–2025 |
| `minutes_per_day` | number | Average minutes per day; blank if not published |

**Activity codes.** Every code except 600024, 600025 and 600058 together adds up to the full
24-hour day (those three are already inside 600023, leisure and sports).

| Code | Activity | Notes |
| --- | --- | --- |
| 600001 | Personal care, including sleep | |
| 600003 | Household activities (chores) | |
| 600007 | Caring for and helping household members | |
| 600010 | Caring for and helping nonhousehold members | |
| 600013 | Working and work-related activities | |
| 600016 | Educational activities | |
| 600018 | Purchasing goods and services | |
| 600022 | Eating and drinking | |
| 600023 | Leisure and sports (total) | Contains 600024, 600025 and 600058 |
| 600024 | **Socializing and communicating** | The story's main measure. Face-to-face; calls and texts are separate |
| 600025 | Watching TV | Part of 600023 |
| 600030 | Organizational, civic, and religious activities | |
| 600033 | Telephone calls, mail, and e-mail | |
| 600034 | Other activities, not elsewhere classified | |
| 600058 | Playing games and computer use for leisure | Part of 600023. Not published for 15–24 |

"Other leisure" on the site is computed, not stored: 600023 − 600024 − 600025.

## Table 2: Who with (`atus_who_with.csv`)

Average waking minutes per day spent in the company of each kind of person. 989 rows.

| Field | Type | Meaning |
| --- | --- | --- |
| `who_code` | text | BLS companion code (see codes below) |
| `who_with` | text | Readable companion |
| `age_code` | text | BLS age code |
| `age_group` | text | Readable age group |
| `day_code` | text | BLS day-type code |
| `day_type` | text | All days, nonholiday weekdays, or weekends and holidays |
| `year` | integer | Survey year, 2010–2025 (earlier years are blank) |
| `waking_minutes_per_day` | number | Average waking minutes per day with that companion |

**Companions overlap.** An hour with your spouse and a friend counts for both, so these rows must
not be added together. They are not a second 24-hour budget.

Names are BLS's own, from [`tu.who`](https://download.bls.gov/pub/time.series/tu/tu.who). The
site uses shorter labels, shown in the last column.

| Code | BLS name | Used on the site as |
| --- | --- | --- |
| 01 | Alone | "Alone": opening scene, the scale, case file |
| 02 | Others present (not alone) | "With others": opening scene, the scale, case file |
| 03 | Spouse only | "Spouse or partner": who-with lines, the answer |
| 24 | Family (living in HH) | "Family at home": the answer |
| 35 | Co-workers, colleagues, clients | "Coworkers": who-with lines, the answer |
| 36 | Own household child under age 18 | Not used |
| 40 | Household members | Not used |
| 41 | Nonhousehold members | Not used |
| 42 | Family (not living in household) | "Family elsewhere": the answer |
| 43 | Friends, neighbors, or acquaintances | "Friends": the empty chair, who-with lines, the answer |
| 44 | Other, nonhousehold members | Not used |
| 45 | Nonfamily (living in household) | Not used |
| 29 | WHO data not available | Not used (time where the survey has no companion record) |

By companion (friends, coworkers, family) BLS publishes these for all ages 15+ only. Alone (01) and
with others (02) are also published by age group.

## Codes shared by both tables

**Age groups**

| Code | Group | Notes |
| --- | --- | --- |
| 000 | All ages 15+ | |
| 103 | 15–24 | Activities only. No games, no who-with |
| 020 | 20–24 | **The age group the story follows** |
| 031 | 25–34 | |
| 038 | 35–44 | |
| 042 | 45–54 | |
| 049 | 55–64 | |
| 065 | 65+ | Activities only |
| 113 | 65–74 | Who-with only; stands in for 65+ |
| 078 | 75+ | Who-with only (alone / with others). Not used |
| 102 | 15–19 | Who-with only (alone / with others). Not used |

Names match BLS's [`tu.age`](https://download.bls.gov/pub/time.series/tu/tu.age) ("15 years and
over", "20 to 24 years", and so on).

**Day types:** `00` all days · `19` nonholiday weekdays · `16` weekends and holidays.

## How the site uses it

- Two-year labels like "2003–04" and "2024–25" are the plain average of the two yearly values.
- Each chart states its own age group. Activity charts use 20–24 from 2003; companion charts use
  all ages 15+ from 2010, because that is all BLS publishes.
- Changes show what moved together. The survey cannot say what caused what.
