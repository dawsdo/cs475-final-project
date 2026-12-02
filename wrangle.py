"""
wrangle.py - turns Indeed Hiring Lab's raw job-postings files into the two
small CSVs the D3 page loads.

Source (CC BY 4.0): Indeed Hiring Lab, Job Postings Tracker
https://github.com/hiring-lab/job_postings_tracker
  US/job_postings_by_sector_US.csv   (daily index by occupational sector)
  US/aggregate_job_postings_US.csv   (daily index for all US postings)

Every value is an index: 100 = that series' level on Feb 1, 2020
(7-day trailing average, seasonally adjusted by Indeed).

Run:  python wrangle.py   (expects the raw files in ../data_raw/ or ./data_raw/)
"""
from pathlib import Path
import pandas as pd

HERE = Path(__file__).parent
RAW = next(p for p in [HERE / "data_raw", HERE.parent / "data_raw"] if p.exists())
OUT = HERE / "data"
OUT.mkdir(exist_ok=True)

# Sectors grouped as "tech" in the graphic. Every other sector is "other".
TECH = {
    "Software Development",
    "Data & Analytics",
    "IT Infrastructure, Operations & Support",
    "IT Systems & Solutions",
}

# 1. Sector file: keep only "total postings" (drop "new postings", which
#    counts only ads posted in the last 7 days and is much noisier).
sec = pd.read_csv(RAW / "job_postings_by_sector_US.csv", parse_dates=["date"])
sec = sec[sec["variable"] == "total postings"]
sec = sec.rename(columns={"display_name": "sector", "indeed_job_postings_index": "value"})
sec = sec[["date", "sector", "value"]].dropna()

# 2. All-postings baseline: seasonally adjusted total postings.
agg = pd.read_csv(RAW / "aggregate_job_postings_US.csv", parse_dates=["date"])
agg = agg[agg["variable"] == "total postings"]
agg = agg.rename(columns={"indeed_job_postings_index_SA": "value"})[["date", "value"]].dropna()

# Use one shared end date so every series stops at the same day.
end = min(sec["date"].max(), agg["date"].max())
sec, agg = sec[sec["date"] <= end], agg[agg["date"] <= end]

# 3. Per-sector summary, computed from the DAILY data so the peak is exact.
rows = []
for name, g in sec.groupby("sector"):
    g = g.sort_values("date")
    peak = g.loc[g["value"].idxmax()]
    rows.append({
        "sector": name,
        "group": "tech" if name in TECH else "other",
        "latest": round(g["value"].iloc[-1], 2),
        "peak": round(peak["value"], 2),
        "peakDate": peak["date"].date().isoformat(),
    })
summary = pd.DataFrame(rows).sort_values("sector")
summary.to_csv(OUT / "sectors.csv", index=False)

# 4. Time series, sampled WEEKLY (every 7th day from Feb 1, 2020, plus the
#    final day) to cut ~117k daily rows to ~17k. Each value is already a 7-day
#    average, so weekly sampling loses almost nothing visible at this width.
def weekly(df):
    keep = ((df["date"] - pd.Timestamp("2020-02-01")).dt.days % 7 == 0) | (df["date"] == end)
    return df[keep]

series = weekly(sec).copy()
national = weekly(agg).copy()
national["sector"] = "All postings"
series = pd.concat([series, national[["date", "sector", "value"]]])
series["date"] = series["date"].dt.date.astype(str)
series["value"] = series["value"].round(2)
series.sort_values(["sector", "date"]).to_csv(OUT / "series.csv", index=False)

print(f"End date: {end.date()}")
print(f"{len(summary)} sectors -> data/sectors.csv")
print(f"{len(series):,} weekly rows -> data/series.csv")
print(summary.assign(vsPeak=lambda d: (d.latest / d.peak - 1).round(3))
      .sort_values("latest").head(8).to_string(index=False))
