// CS 475 Final Project - Did the software job market break?
// Bar chart of 47 job sectors + linked line chart.
// Same idea as the Bike Share example: clicks change state, then render() redraws.

const parseDate = d3.timeParse("%Y-%m-%d");
const formatDate = d3.timeFormat("%b %d, %Y");
const SW = "Software Development";

// turns -18.3 into "-18%" and 34 into "+34%"
function pct(v) {
  return (v > 0 ? "+" : "") + Math.round(v) + "%";
}

// chart sizes
const barW = 560, barH = 630;
const barM = { top: 6, right: 40, bottom: 30, left: 270 };
const lineW = 640, lineH = 430;
const lineM = { top: 34, right: 150, bottom: 28, left: 40 };

// state
let step = "now";    // "boom", "bust", or "now"
let picked = null;   // sector the user clicked

// what each step button shows
const steps = {
  boom: { title: "The boom: each sector's peak, compared with Feb 2020", axis: "Peak vs. Feb 2020" },
  bust: { title: "The bust: drop from each sector's own peak to today", axis: "Change from own peak" },
  now:  { title: "Today: postings compared with Feb 2020", axis: "Today vs. Feb 2020" }
};

// load both files, then draw
Promise.all([
  d3.csv("data/sectors.csv", d => ({
    sector: d.sector,
    group: d.group,
    latest: +d.latest,
    peak: +d.peak,
    peakDate: parseDate(d.peakDate),
    boom: +d.peak - 100,                  // peak vs Feb 2020
    bust: (+d.latest / +d.peak - 1) * 100, // today vs own peak
    now: +d.latest - 100                  // today vs Feb 2020
  })),
  d3.csv("data/series.csv", d => ({
    date: parseDate(d.date),
    sector: d.sector,
    value: +d.value
  }))
]).then(([sectors, series]) => {
  const bySector = d3.group(series, d => d.sector);
  draw(sectors, bySector);
});

function draw(sectors, bySector) {
  const all = bySector.get("All postings");
  const swData = bySector.get(SW);
  const sw = sectors.find(d => d.sector === SW);
  const tooltip = d3.select("#tooltip");
  d3.select("#end-date").text(formatDate(all[all.length - 1].date));

  // ---------- bar chart ----------
  const barSvg = d3.select("#bars").append("svg").attr("width", barW).attr("height", barH);

  const x = d3.scaleLinear().range([barM.left, barW - barM.right]);
  const y = d3.scaleBand().range([barM.top, barH - barM.bottom]).padding(0.18);

  const xAxis = barSvg.append("g").attr("class", "axis").attr("transform", `translate(0,${barH - barM.bottom})`);
  const yAxis = barSvg.append("g").attr("class", "y-labels").attr("transform", `translate(${barM.left - 36},0)`);
  const xLabel = barSvg.append("text").attr("x", barW - barM.right).attr("y", barH - 2).attr("text-anchor", "end");
  const zeroLine = barSvg.append("line").attr("class", "zero-line")
    .attr("y1", barM.top).attr("y2", barH - barM.bottom);

  // ---------- line chart ----------
  const lineSvg = d3.select("#line").append("svg").attr("width", lineW).attr("height", lineH);

  const lx = d3.scaleTime()
    .domain(d3.extent(all, d => d.date))
    .range([lineM.left, lineW - lineM.right]);

  // y scale stays the same for every sector so comparisons are fair
  const ly = d3.scaleLinear()
    .domain([0, d3.max(Array.from(bySector.values()), s => d3.max(s, d => d.value))]).nice()
    .range([lineH - lineM.bottom, lineM.top]);

  lineSvg.append("g").attr("class", "axis")
    .attr("transform", `translate(0,${lineH - lineM.bottom})`)
    .call(d3.axisBottom(lx).ticks(d3.timeYear.every(1)));
  lineSvg.append("g").attr("class", "axis")
    .attr("transform", `translate(${lineM.left},0)`)
    .call(d3.axisLeft(ly).ticks(5));

  // the 100 line = Feb 2020 level
  lineSvg.append("line").attr("class", "baseline")
    .attr("x1", lineM.left).attr("x2", lineW - lineM.right)
    .attr("y1", ly(100)).attr("y2", ly(100));

  // two context events
  const events = [
    { date: parseDate("2022-03-16"), label: "Fed starts raising rates", y: lineM.top - 16 },
    { date: parseDate("2022-11-30"), label: "ChatGPT released", y: lineM.top - 4 }
  ];
  events.forEach(e => {
    lineSvg.append("line").attr("class", "event-line")
      .attr("x1", lx(e.date)).attr("x2", lx(e.date))
      .attr("y1", e.y + 4).attr("y2", lineH - lineM.bottom);
    lineSvg.append("text").attr("class", "event-label")
      .attr("x", lx(e.date) + 3).attr("y", e.y).text(e.label);
  });

  const line = d3.line().x(d => lx(d.date)).y(d => ly(d.value));

  lineSvg.append("path").attr("class", "series all").attr("d", line(all));
  lineSvg.append("path").attr("class", "series sw").attr("d", line(swData));
  const pickPath = lineSvg.append("path").attr("class", "series pick").attr("opacity", 0).attr("d", line(all));

  // labels at the end of each line
  const lastAll = all[all.length - 1], lastSw = swData[swData.length - 1];
  lineSvg.append("text").attr("class", "end-label")
    .attr("x", lineW - lineM.right + 6).attr("y", ly(lastAll.value) + 4)
    .text("All postings " + Math.round(lastAll.value));
  lineSvg.append("text").attr("class", "end-label")
    .attr("x", lineW - lineM.right + 6).attr("y", ly(lastSw.value) + 4)
    .text("Software " + Math.round(lastSw.value));
  lineSvg.append("text")
    .attr("x", lx(parseDate("2023-09-01"))).attr("y", ly(100) + 13)
    .text("100 = Feb 2020 level");

  // mark the software peak
  lineSvg.append("circle").attr("class", "peak-dot").attr("r", 4)
    .attr("cx", lx(sw.peakDate)).attr("cy", ly(sw.peak));
  lineSvg.append("text").attr("class", "end-label").attr("text-anchor", "end")
    .attr("x", lx(sw.peakDate) - 8).attr("y", ly(sw.peak) + 4)
    .text("Software peak: " + Math.round(sw.peak));

  // hover over the line chart to see exact values
  const hoverLine = lineSvg.append("line").attr("class", "crosshair")
    .attr("y1", lineM.top).attr("y2", lineH - lineM.bottom).attr("opacity", 0);

  lineSvg.append("rect")
    .attr("x", lineM.left).attr("y", lineM.top)
    .attr("width", lineW - lineM.left - lineM.right)
    .attr("height", lineH - lineM.top - lineM.bottom)
    .attr("fill", "transparent")
    .on("mousemove", (event) => {
      const date = lx.invert(d3.pointer(event)[0]);
      const i = d3.bisector(d => d.date).center(all, date);
      hoverLine.attr("x1", lx(all[i].date)).attr("x2", lx(all[i].date)).attr("opacity", 1);

      let html = `<strong>${formatDate(all[i].date)}</strong><br>`;
      if (picked && picked !== SW) html += `${picked}: ${Math.round(bySector.get(picked)[i].value)}<br>`;
      html += `Software: ${Math.round(swData[i].value)}<br>All postings: ${Math.round(all[i].value)}`;

      tooltip.style("opacity", 1).html(html)
        .style("left", event.pageX + 14 + "px")
        .style("top", event.pageY - 20 + "px");
    })
    .on("mouseleave", () => {
      hoverLine.attr("opacity", 0);
      tooltip.style("opacity", 0);
    });

  // ---------- events ----------
  d3.selectAll(".steps button").on("click", (event) => {
    step = event.currentTarget.dataset.step;
    render();
  });

  function pickSector(d) {
    picked = (picked === d.sector) ? null : d.sector;
    render();
  }

  // ---------- render: redraw everything that depends on state ----------
  function render() {
    const key = step;

    // sort so the most extreme sectors are at the top
    const sorted = [...sectors].sort((a, b) => key === "boom" ? b[key] - a[key] : a[key] - b[key]);

    d3.selectAll(".steps button").attr("aria-pressed", function () { return this.dataset.step === step; });
    d3.select("#bars-title").text(steps[key].title);
    d3.select("#caption").html(caption(key, sorted));

    // x always includes 0 so bar length matches the value
    x.domain([Math.min(0, d3.min(sectors, d => d[key])), Math.max(0, d3.max(sectors, d => d[key]))]).nice();
    y.domain(sorted.map(d => d.sector));

    const t = barSvg.transition().duration(750);
    xAxis.transition(t).call(d3.axisBottom(x).ticks(5).tickFormat(pct));
    yAxis.transition(t).call(d3.axisLeft(y).tickSize(0));
    xLabel.text(steps[key].axis);
    zeroLine.transition(t).attr("x1", x(0)).attr("x2", x(0));

    // bold the tech sector names
    const groupOf = new Map(sectors.map(d => [d.sector, d.group]));
    yAxis.selectAll(".tick text")
      .style("font-weight", s => groupOf.get(s) === "tech" || s === picked ? 600 : 400);

    // bars - keyed by sector so each bar slides to its new spot
    barSvg.selectAll(".bar")
      .data(sorted, d => d.sector)
      .join("rect")
      .attr("class", d => "bar " + d.group)
      .classed("picked", d => d.sector === picked)
      .attr("height", y.bandwidth())
      .attr("tabindex", 0)
      .on("mouseenter", (event, d) => {
        tooltip.style("opacity", 1).html(
          `<strong>${d.sector}</strong><br>
           Today: ${Math.round(d.latest)} (${pct(d.now)} vs. Feb 2020)<br>
           Peak: ${Math.round(d.peak)} on ${formatDate(d.peakDate)}<br>
           ${pct(d.bust)} from its peak`);
      })
      .on("mousemove", (event) => {
        tooltip.style("left", event.pageX + 14 + "px").style("top", event.pageY - 28 + "px");
      })
      .on("mouseleave", () => tooltip.style("opacity", 0))
      .on("click", (event, d) => pickSector(d))
      .on("keydown", (event, d) => { if (event.key === "Enter") pickSector(d); })
      .transition(t)
      .attr("y", d => y(d.sector))
      .attr("x", d => Math.min(x(0), x(d[key])))
      .attr("width", d => Math.abs(x(d[key]) - x(0)));

    // value labels for the tech sectors only
    barSvg.selectAll(".bar-value")
      .data(sorted.filter(d => d.group === "tech" || d.sector === picked), d => d.sector)
      .join("text")
      .attr("class", "bar-value")
      .attr("dy", "0.32em")
      .text(d => pct(d[key]))
      .attr("text-anchor", d => d[key] < 0 ? "end" : "start")
      .transition(t)
      .attr("y", d => y(d.sector) + y.bandwidth() / 2)
      .attr("x", d => d[key] < 0 ? x(d[key]) - 4 : x(d[key]) + 4);

    // line chart: show the picked sector in orange
    const showPick = picked && picked !== SW;
    d3.select("#line-title").text(showPick
      ? `${picked} (orange) vs. software development`
      : "Software development vs. all postings, weekly");
    pickPath.transition().duration(500)
      .attr("opacity", showPick ? 1 : 0)
      .attr("d", line(showPick ? bySector.get(picked) : all));
  }

  // caption text for each step, using the real numbers
  function caption(key, sorted) {
    if (key === "boom") {
      const rank = sorted.findIndex(d => d.sector === SW) + 1;
      return `Software postings peaked at <b>${Math.round(sw.peak)}</b> on ${formatDate(sw.peakDate)}, ` +
        `${Math.round(sw.boom)}% above Feb 2020. That was #${rank} out of ${sectors.length} sectors.`;
    }
    if (key === "bust") {
      return `Since that peak, software postings have dropped <b>${Math.round(-sw.bust)}%</b>. ` +
        `Tech sectors had some of the biggest drops of any sector.`;
    }
    return `Today software postings are at <b>${Math.round(sw.latest)}</b>, ${pct(sw.now)} vs. Feb 2020, ` +
      `while all job postings are at ${Math.round(all[all.length - 1].value)}. ` +
      `Click <i>The boom</i> and <i>The bust</i> to see how it got here.`;
  }

  render();
}