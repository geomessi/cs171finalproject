# The Case of the Shrinking Hour

A scrollytelling detective story about where young Americans' social time went. In 2003–04, 20–24-year-olds spent about 61 minutes a day socializing; by 2024–25 it was 35. The site works the case exhibit by exhibit, using the BLS American Time Use Survey.

**Live site:** https://cs171finalproject.pages.dev

CS171, Fall 2026 · Georgia Messinger, Chloe Nelson-Arzuaga, Mariah Crawford

## The story

| Section | What it shows |
| --- | --- |
| Opener | A day of 1,440 minutes; the socializing slice goes missing |
| Your guess | Readers guess today's socializing minutes, then see the answer |
| Exhibit A | Socializing by age, 2003–2025: 20–24 fell the most |
| Exhibit B · Suspects | A day can't grow, so who took the minutes? Work, TV, sleep, chores, games and the phone each get checked |
| Exhibit C | Time with friends fell; the chairs and lines show who else lost time |
| Exhibit D | The scale: time alone now outweighs time with others |
| The answer · Verdict | The people we live with kept their seats; the ones we have to plan for lost theirs |
| Case file | Explore any group and day type yourself |
| Methods and notes | Sources, definitions and limits |

## Run it locally

No build step. The page loads `data/atus.json` with `fetch`, so serve it rather than opening the file directly:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Project structure

```
index.html          The story page
js/main.js          Shared runtime: loads data, tracks scroll steps (story.chapter)
js/world.js         Three.js background: the 3D day clock
js/clock.js         Opener and verdict
js/ch-*.js          One script per chapter (guess, drop, moved, friends, lines, who, file)
js/balance.js       Exhibit D scale
css/                base.css plus one stylesheet per chapter
data/atus.json      Minutes per day, 2003–2025
scripts/fetch_atus.py   Rebuilds atus.json from BLS
styleguide/         Colors, type and chart rules (see STYLEGUIDE.md)
prototype-a/, prototype-b/, prototypes/   Earlier milestone prototypes (frozen)
```

Built with plain HTML/CSS/JS, [D3 v7](https://d3js.org) and [three.js](https://threejs.org) (r149), both from a CDN.

## Data

Source: [BLS American Time Use Survey](https://www.bls.gov/tus/), published annual estimates, 2003–2025.

- No estimates exist for 2020 (collection paused). Those values are `null`, and every chart marks the gap.
- Two-year labels (2003–04, 2024–25) are means of the two annual estimates.
- "Who with" data starts in 2010, counts waking time, and its categories overlap. By person (friends, coworkers, family) it is published only for all ages 15+.
- The survey has no phone or social media category.

Full definitions are in the Methods and notes section at the end of the site.

### Refreshing the data

```bash
BLS_CONTACT=you@college.harvard.edu python3 scripts/fetch_atus.py
```

BLS blocks anonymous scripts, so the request carries a contact email. To add series, edit the code lists at the top of the script; [tu.txt](https://download.bls.gov/pub/time.series/tu/tu.txt) explains the codes.

## Deployment

Cloudflare Pages serves the repo root as is. A push to `main` updates the live site; every other branch and pull request gets a preview URL (`https://<branch>.cs171finalproject.pages.dev`).

## Contributing

1. `git pull origin main` before you start.
2. Work on a branch, e.g. `git checkout -b chloe/heatmap`.
3. Push and open a pull request; Cloudflare comments a preview link.
4. Merge once the team has looked.

## Credits

Data: U.S. Bureau of Labor Statistics. Charts: D3. 3D scene: three.js. AI tools assisted implementation; the team reviewed the data and is responsible for the interpretations.
