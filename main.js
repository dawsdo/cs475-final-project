// CS 475 Final Project - Did the software job market break?
// Bar chart of 47 job sectors + linked line chart.
// Same pattern as the Bike Share example: user acts -> state changes -> render() redraws.

const parseDate = d3.timeParse("%Y-%m-%d");
const formatDate = d3.timeFormat("%b %Y");
const SW = "Software Development";

// turns -18.3 into "-18%" and 34 into "+34%"
function pct(v) {
  return (v > 0 ? "+" : "") + Math.round(v) + "%";
}

// chart sizes
const barW = 560, barH = 600;
const barM = { top: 6, right: 40, bottom: 30, left: 270 };
const lineW = 620, lineH = 420;
const lineM = { top: 20, right: 130, bottom: 30, left: 50 };

// state
let measure = "now";   // "now" or "fromPeak"
let selected = null;   // the sector the user clicked

// load both files
Promise.all([
  d3.csv("data/sectors.csv", d => ({
    sector: d.sector,
    group: d.group,                              // "tech" or "other"
    now: +d.latest - 100,                         // % change since Feb 2020
    fromPeak: (+d.latest / +d.peak - 1) * 100,    // % change from its own peak
    peakDate: parseDate(d.peakDate)
  })),
  d3.csv("data/series.csv", d => ({
    date: parseDate(d.date),
    sector: d.sector,
    value: +d.value - 100                         // % change since Feb 2020
  }))
]).then(([sectors, series]) => {
  const bySector = d3.group(series, d => d.sector);
  draw(sectors, bySector);
});

function draw(sectors, bySector) {
  const all = bySector.get("All postings");
  const swData = bySector.get(SW);
  const tooltip = d3.select("#tooltip");

  // ---------- bar chart (drawn once) ----------
  const barSvg = d3.select("#bars").append("svg").attr("width", barW).attr("height", barH);

  const x = d3.scaleLinear().range([barM.left, barW - barM.right]);
  const y = d3.scaleBand().range([barM.top, barH - barM.bottom]).padding(0.18);

  const xAxis = barSvg.append("g").attr("class", "axis").attr("transform", `translate(0,${barH - barM.bottom})`);
  const yAxis = barSvg.append("g").attr("class", "y-labels").attr("transform", `translate(${barM.left - 36},0)`);
  const zeroLine = barSvg.append("line").attr("class", "zero-line")
    .attr("y1", barM.top).attr("y2", barH - barM.bottom);
  barSvg.append("text")
    .attr("x", barW - barM.right).attr("y", barH - 2)
    .attr("text-anchor", "end")
    .text("% change in job postings");
  // ---------- line chart (drawn once) ----------
  const lineSvg = d3.select("#line").append("svg").attr("width", lineW).attr("height", lineH);

  const lx = d3.scaleTime()
    .domain(d3.extent(all, d => d.date))
    .range([lineM.left, lineW - lineM.right]);

  // fixed y scale for every sector, so switching sectors is a fair comparison
  const ly = d3.scaleLinear()
    .domain(d3.extent(Array.from(bySector.values()).flat(), d => d.value)).nice()
    .range([lineH - lineM.bottom, lineM.top]);

  lineSvg.append("g").attr("class", "axis")
    .attr("transform", `translate(0,${lineH - lineM.bottom})`)
    .call(d3.axisBottom(lx).ticks(d3.timeYear.every(1)));
  lineSvg.append("g").attr("class", "axis")
    .attr("transform", `translate(${lineM.left},0)`)
    .call(d3.axisLeft(ly).ticks(6).tickFormat(pct));
  lineSvg.append("text")
    .attr("x", lineM.left).attr("y", lineM.top - 8)
    .text("% change since Feb 2020");

  // 0% line = the Feb 2020 level
  lineSvg.append("line").attr("class", "baseline")
    .attr("x1", lineM.left).attr("x2", lineW - lineM.right)
    .attr("y1", ly(0)).attr("y2", ly(0));
  lineSvg.append("text")
    .attr("x", lx(parseDate("2023-09-01"))).attr("y", ly(0) + 14)
    .text("Feb 2020 level");

  const line = d3.line().x(d => lx(d.date)).y(d => ly(d.value));

  // dashed gray = all job postings (the "average" to compare against)
  lineSvg.append("path").attr("class", "series all").attr("d", line(all));
  lineSvg.append("path").attr("class", "series sw").attr("d", line(swData));
  const selectedPath = lineSvg.append("path").attr("class", "series pick")
    .attr("opacity", 0).attr("d", line(all));

  // labels at the end of each line
  const lastAll = all[all.length - 1], lastSw = swData[swData.length - 1];
  lineSvg.append("text").attr("class", "end-label")
    .attr("x", lineW - lineM.right + 6).attr("y", ly(lastAll.value) + 4)
    .text("All jobs " + pct(lastAll.value));
  lineSvg.append("text").attr("class", "end-label")
    .attr("x", lineW - lineM.right + 6).attr("y", ly(lastSw.value) + 4)
    .text("Software " + pct(lastSw.value));

  // point out the software peak
  const swPeak = d3.greatest(swData, d => d.value);
  lineSvg.append("text").attr("class", "end-label").attr("text-anchor", "end")
    .attr("x", lx(swPeak.date) - 8).attr("y", ly(swPeak.value) + 4)
    .text("Software peak " + pct(swPeak.value));

  // ---------- events ----------
  d3.select("#measure").on("change", (event) => {
    measure = event.target.value;
    render();
  });

  // ---------- render: redraw everything that depends on state ----------
  function render() {
    // most negative at the top
    const sorted = [...sectors].sort((a, b) => a[measure] - b[measure]);

    d3.select("#bars-title").text(measure === "now"
      ? "Many job sectors are back above pre-pandemic levels. Tech isn't."
      : "Tech jobs fell further from their peak than most");

    // x always includes 0 so bar length matches the value
    x.domain([Math.min(0, d3.min(sectors, d => d[measure])), Math.max(0, d3.max(sectors, d => d[measure]))]).nice();
    y.domain(sorted.map(d => d.sector));

    const t = barSvg.transition().duration(750);
    xAxis.transition(t).call(d3.axisBottom(x).ticks(5).tickFormat(pct));
    yAxis.transition(t).call(d3.axisLeft(y).tickSize(0));
    zeroLine.transition(t).attr("x1", x(0)).attr("x2", x(0));

    // bold the tech sector names
    const groupOf = new Map(sectors.map(d => [d.sector, d.group]));
        yAxis.selectAll(".tick text")
      .style("font-weight", s => groupOf.get(s) === "tech" || s === selected ? 700 : 400)
      .style("fill", s => groupOf.get(s) === "tech" || s === selected ? "var(--text)" : "var(--text-2)");

    // bars, keyed by sector name so each bar slides to its new rank
    barSvg.selectAll(".bar")
      .data(sorted, d => d.sector)
      .join("rect")
      .attr("class", d => "bar " + d.group)
      .classed("picked", d => d.sector === selected)
      .attr("height", y.bandwidth())
      .on("mouseenter", (event, d) => {
        tooltip.style("opacity", 1).html(
          `<strong>${d.sector}</strong><br>
           ${pct(d.now)} since Feb 2020<br>
           ${pct(d.fromPeak)} from its peak (${formatDate(d.peakDate)})`);
      })
      .on("mousemove", (event) => {
        tooltip.style("left", event.pageX + 14 + "px").style("top", event.pageY - 28 + "px");
      })
      .on("mouseleave", () => tooltip.style("opacity", 0))
      .on("click", (event, d) => {
        selected = (selected === d.sector) ? null : d.sector;  // click again to clear
        render();
      })
      .transition(t)
      .attr("y", d => y(d.sector))
      .attr("x", d => Math.min(x(0), x(d[measure])))
      .attr("width", d => Math.abs(x(d[measure]) - x(0)));

    // value labels on the tech bars (and the clicked one)
    barSvg.selectAll(".bar-value")
      .data(sorted.filter(d => d.group === "tech" || d.sector === selected), d => d.sector)
      .join("text")
      .attr("class", "bar-value")
      .attr("dy", "0.32em")
      .text(d => pct(d[measure]))
      .attr("text-anchor", d => d[measure] < 0 ? "end" : "start")
      .transition(t)
      .attr("y", d => y(d.sector) + y.bandwidth() / 2)
      .attr("x", d => d[measure] < 0 ? x(d[measure]) - 4 : x(d[measure]) + 4);

    // linked line chart: the clicked sector shows in orange
    const show = selected && selected !== SW;
    d3.select("#line-title").text(show
      ? `${selected} (orange) vs. software (blue)`
      : "Software jobs' rise and fall relative to all jobs (gray)");
    selectedPath.transition().duration(500)
      .attr("opacity", show ? 1 : 0)
      .attr("d", line(show ? bySector.get(selected) : all));
  }

  render();
}
