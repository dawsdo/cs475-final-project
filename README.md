# Did the software job market break?

CS 475 final project: an interactive D3 graphic comparing job postings in 47 occupational sectors from February 2020 to November 2026, using Indeed Hiring Lab data.

## Run it locally

The page loads CSV files, so it has to be served over http. Opening the file directly (`file://`) is blocked by the browser.

- **VS Code:** right-click `index.html`, then choose **Open with Live Server**.
- **Any terminal:** run `python -m http.server 8000` in this folder, then open http://localhost:8000.

D3 v7 is included in `lib/`, so the page doesn't need an internet connection.

## Files

| File | What it is |
|---|---|
| `index.html` | Page structure: title, measure dropdown, both charts |
| `style.css` | Layout and colors (light and dark mode) |
| `main.js` | The D3 code: data loading, ranked bar chart, linked line chart, dropdown, tooltips, click-to-compare |
| `data/sectors.csv` | One row per sector: latest value, peak value, peak date, tech/other group |
| `data/series.csv` | Weekly index values for every sector, plus "All postings" |
| `wrangle.py` | Rebuilds the two CSVs from the raw files |
| `data_raw/` | Raw files, unmodified, from Indeed Hiring Lab |

## Data

Indeed Hiring Lab, *Job Postings Tracker*, https://github.com/hiring-lab/job_postings_tracker, licensed under CC BY 4.0. Files used:

- `US/job_postings_by_sector_US.csv`
- `US/aggregate_job_postings_US.csv`

Each value is an index: 100 is that series' level on Feb 1, 2020. The values are seasonally adjusted 7-day trailing averages.

Transformations, all done in `wrangle.py`:

1. Kept only "total postings" and dropped "new postings".
2. Cut every series at the same end date (Nov 13, 2026).
3. Computed each sector's peak and latest value from the daily data.
4. Sampled the time series weekly, every 7th day from Feb 1, 2020, plus the final day.
5. Grouped four sectors as "tech": Software Development, Data & Analytics, IT Infrastructure, Operations & Support, and IT Systems & Solutions.

To rebuild the data, run `pip install pandas`, then `python wrangle.py`.

## Deploy to GitHub Pages

Push this folder to a GitHub repo. Then go to **Settings → Pages → Deploy from branch → main / (root)**.
