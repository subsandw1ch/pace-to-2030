# Pace to 2030

The UN set 17 goals for 2030. This site shows which countries are on pace to meet them.

- A 3D globe where countries rise with their score
- Pick a country and its 17 goals stand up around it, with forecasts to 2030
- A what-if slider, country comparison and flat map
- An idea finder that ranks countries by need
- An AI analyst that answers from the data, shows its rows and checks its own figures

## Finding

Of 2,765 country-and-goal pairs, 451 score 90 or higher today. Current trends bring that to 472 by 2030.

## How the forecast works

It takes each score's trend over the latest 10 years and carries half of it forward. On 27,650 past cases it missed by 3.15 points per goal on average, against 3.36 for assuming no change. The half was chosen using the same test, so future error may be higher.

## Put it online

Import this repository in Vercel and deploy. No build step is needed.

To switch on the AI, add an environment variable in Vercel called `ANTHROPIC_API_KEY`, then redeploy. Never put the key in a file here. Set a monthly spend limit in the Claude Console too. `CLAUDE_MODEL` is optional and defaults to `claude-haiku-5-5`.

## Layout

- `public/`: the site, its data and images
- `api/`: two small server functions that call Claude
- `lib/`: data lookups and request limits
- `scripts/prepare_data.py`: turns the source workbook into the score files

## Sources

- Scores: [Sustainable Development Report 2025](https://dashboards.sdgindex.org/), Sachs and others, SDSN and Dublin University Press. This is an independent report, not official UN statistics.
- Map shapes: Natural Earth. Borders imply no position on disputed areas.
- Earth, cloud and city-light pictures: NASA imagery, as packaged with [three-globe](https://github.com/vasturiano/three-globe)
- 3D: [three.js](https://threejs.org) (MIT licence)
