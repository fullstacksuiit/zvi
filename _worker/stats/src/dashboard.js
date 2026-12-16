// The page itself. It keeps no key: it asks this Worker's /api/summary, which Cloudflare Access protects.
// Inside this template the page's own script must not use backticks or a dollar-brace pair.
export const DASHBOARD = String.raw`<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Visitors · Zain Ventures</title>
<style>
  :root {
    --page: #ffffff; --card: #f5f5f7; --ink: #1d1d1f; --grey: #6e6e73; --hair: #e3e3e8;
    --bar: #1a7548; --up: #1a7548; --down: #b3261e;
    --font: -apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, "Segoe UI", Roboto, sans-serif;
    color-scheme: light dark;
  }
  @media (prefers-color-scheme: dark) {
    :root { --page: #000000; --card: #1d1d1f; --ink: #f5f5f7; --grey: #a1a1a6; --hair: #333336; --bar: #3fb27f; --up: #3fb27f; --down: #ff6961; }
  }
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; background: var(--page); color: var(--ink); font: 17px/1.47 var(--font); letter-spacing: -.011em; -webkit-font-smoothing: antialiased; }
  h1, h2, p { margin: 0; }
  .wrap { max-width: 900px; margin: 0 auto; padding: 40px 20px 64px; }
  header { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 16px; }
  .eyebrow { font-size: 14px; color: var(--grey); }
  h1 { font-size: 40px; font-weight: 600; letter-spacing: -.035em; line-height: 1.1; }
  .range { display: inline-flex; padding: 3px; border-radius: 999px; background: var(--card); }
  .range button { min-width: 56px; min-height: 34px; border: 0; border-radius: 999px; background: none; color: var(--grey); font: 500 14px var(--font); cursor: pointer; }
  .range button[aria-pressed="true"] { background: var(--page); color: var(--ink); box-shadow: 0 1px 4px rgba(0,0,0,.12); }
  .card { margin-top: 16px; padding: 24px; border-radius: 24px; background: var(--card); }
  .hero { margin-top: 28px; }
  .hero b { display: block; font-size: 64px; font-weight: 600; letter-spacing: -.045em; line-height: 1; }
  .hero p { margin-top: 10px; color: var(--grey); }
  .delta { font-weight: 500; }
  .delta.up { color: var(--up); } .delta.down { color: var(--down); }
  .tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
  .tiles .card { margin-top: 16px; }
  .tile span { display: block; font-size: 14px; color: var(--grey); }
  .tile b { display: block; margin-top: 6px; font-size: 28px; font-weight: 600; letter-spacing: -.03em; }
  .tile small { display: block; font-size: 13px; color: var(--grey); }
  h2 { font-size: 17px; font-weight: 600; letter-spacing: -.015em; }
  .chart { position: relative; margin-top: 16px; height: 220px; }
  .chart svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .chart text { fill: var(--grey); font: 12px var(--font); font-variant-numeric: tabular-nums; }
  .grid { stroke: var(--hair); stroke-width: 1; shape-rendering: crispEdges; }
  .bars path { fill: var(--bar); transition: opacity .15s; }
  .bars.hovering path { opacity: .35; } .bars.hovering path.on { opacity: 1; }
  .tip { position: absolute; top: 0; padding: 8px 10px; border-radius: 10px; background: var(--page); box-shadow: 0 4px 16px rgba(0,0,0,.14); font-size: 13px; line-height: 1.35; white-space: nowrap; pointer-events: none; transform: translateX(-50%); }
  .tip b { display: block; font-size: 15px; }
  details { margin-top: 14px; font-size: 14px; color: var(--grey); }
  summary { cursor: pointer; }
  table { margin-top: 10px; border-collapse: collapse; font-variant-numeric: tabular-nums; color: var(--ink); }
  td, th { padding: 4px 24px 4px 0; text-align: left; font-weight: 400; border-bottom: 1px solid var(--hair); }
  .lists { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .lists .card { margin-top: 16px; }
  ol { list-style: none; margin: 14px 0 0; padding: 0; }
  li { margin-top: 12px; }
  li div { display: flex; justify-content: space-between; gap: 12px; font-size: 15px; }
  li span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  li span:last-child { font-variant-numeric: tabular-nums; color: var(--grey); }
  .track { height: 4px; margin-top: 6px; border-radius: 2px; background: var(--hair); }
  .track i { display: block; height: 100%; border-radius: 2px; background: var(--bar); }
  .empty { margin-top: 14px; font-size: 15px; color: var(--grey); }
  .note { margin-top: 28px; font-size: 13px; color: var(--grey); }
  .loading main { opacity: .4; transition: opacity .2s; }
  @media (max-width: 640px) {
    .lists { grid-template-columns: minmax(0, 1fr); gap: 0; }
    .tiles { gap: 10px; }
    .tiles .card { padding: 16px; border-radius: 20px; }
    .tile b { font-size: 24px; }
    .hero b { font-size: 56px; }
  }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div><p class="eyebrow">zainventures.in · home page</p><h1>Visitors</h1></div>
    <div class="range" role="group" aria-label="Period">
      <button type="button" data-days="7">7 days</button><button type="button" data-days="30">30 days</button><button type="button" data-days="90">90 days</button>
    </div>
  </header>
  <main>
    <section class="card hero" aria-live="polite"><b id="total">–</b><p><span id="total-label"></span> <span id="delta" class="delta"></span></p></section>
    <div class="tiles">
      <section class="card tile"><span>Today</span><b id="today">–</b></section>
      <section class="card tile"><span>Average</span><b id="average">–</b><small>a day</small></section>
      <section class="card tile"><span>Best day</span><b id="best">–</b><small id="best-day"></small></section>
    </div>
    <section class="card">
      <h2>Visitors per day</h2>
      <div class="chart" id="chart"></div>
      <details><summary>Show the numbers</summary><table><thead><tr><th>Day</th><th>Visitors</th></tr></thead><tbody id="table"></tbody></table></details>
    </section>
    <div class="lists">
      <section class="card"><h2>Where they came from</h2><ol id="sources"></ol></section>
      <section class="card"><h2>Devices</h2><ol id="systems"></ol></section>
      <section class="card"><h2>Browsers</h2><ol id="browsers"></ol></section>
      <section class="card"><h2>Countries</h2><ol id="countries"></ol></section>
    </div>
    <p class="note">A visitor is one person on one device within a few hours, counted without cookies. Data from GoatCounter.</p>
  </main>
</div>
<script>
(function () {
  var number = new Intl.NumberFormat("en-IN");
  var SVG = "http://www.w3.org/2000/svg";
  var current = null;
  var days = Number(new URLSearchParams(location.search).get("days")) || 7;

  function $(id) { return document.getElementById(id); }
  function dayLabel(day, withWeekday) {
    var date = new Date(day + "T00:00:00");
    return date.toLocaleDateString("en-IN", withWeekday ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" });
  }
  function svg(tag, attributes) {
    var node = document.createElementNS(SVG, tag);
    for (var name in attributes) node.setAttribute(name, attributes[name]);
    return node;
  }

  function load() {
    document.querySelectorAll(".range button").forEach(function (button) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.days) === days));
    });
    document.body.classList.add("loading");
    fetch("/api/summary?days=" + days)
      .then(function (response) { if (!response.ok) throw new Error(response.status); return response.json(); })
      .then(function (data) { current = data; render(data); })
      .catch(function () { $("total").textContent = "–"; $("total-label").textContent = "Could not load the numbers. Reload the page to try again."; })
      .finally(function () { document.body.classList.remove("loading"); });
  }

  function render(data) {
    $("total").textContent = number.format(data.total);
    $("total-label").textContent = "unique visitors in the last " + data.days + " days";
    var delta = $("delta");
    delta.className = "delta";
    if (data.previous > 0) {
      var change = Math.round((data.total - data.previous) / data.previous * 100);
      if (change === 0) {
        delta.textContent = "· same as the " + data.days + " days before";
      } else {
        delta.textContent = (change > 0 ? "↑ " : "↓ ") + Math.abs(change) + "% on the " + data.days + " days before";
        delta.classList.add(change > 0 ? "up" : "down");
      }
    } else {
      delta.textContent = "· no visitors in the " + data.days + " days before";
    }

    var daily = data.daily;
    var sum = daily.reduce(function (total, row) { return total + row.visitors; }, 0);
    var best = daily.reduce(function (top, row) { return row.visitors > top.visitors ? row : top; }, { visitors: 0 });
    $("today").textContent = daily.length ? number.format(daily[daily.length - 1].visitors) : "0";
    $("average").textContent = number.format(Math.round(sum / data.days));
    $("best").textContent = number.format(best.visitors);
    $("best-day").textContent = best.day ? dayLabel(best.day) : "";

    var table = $("table");
    table.replaceChildren();
    daily.slice().reverse().forEach(function (row) {
      var tr = document.createElement("tr");
      [dayLabel(row.day, true), number.format(row.visitors)].forEach(function (text) {
        var td = document.createElement("td"); td.textContent = text; tr.appendChild(td);
      });
      table.appendChild(tr);
    });

    drawChart(daily);
    drawList("sources", data.sources);
    drawList("systems", data.systems);
    drawList("browsers", data.browsers);
    drawList("countries", data.countries);
  }

  function niceTop(max) {
    if (max <= 4) return 4;
    var step = max / 2;
    var power = Math.pow(10, Math.floor(Math.log10(step)));
    var nice = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(function (factor) { return factor * power; }).find(function (value) { return value >= step; });
    return nice * 2;
  }

  function drawChart(daily) {
    var box = $("chart");
    box.replaceChildren();
    var width = box.clientWidth, height = box.clientHeight;
    var left = 34, bottom = 24, top = 8;
    var plotHeight = height - top - bottom, base = top + plotHeight;
    var max = niceTop(Math.max.apply(null, daily.map(function (row) { return row.visitors; }).concat(0)));
    var chart = svg("svg", { viewBox: "0 0 " + width + " " + height, role: "img", "aria-label": "Visitors per day. The table below has every number." });

    [0, max / 2, max].forEach(function (tick) {
      var y = Math.round(base - tick / max * plotHeight) + .5;
      chart.appendChild(svg("line", { class: "grid", x1: left, x2: width, y1: y, y2: y }));
      var label = svg("text", { x: left - 8, y: y + 4, "text-anchor": "end" });
      label.textContent = number.format(tick);
      chart.appendChild(label);
    });

    var slot = (width - left) / Math.max(daily.length, 1);
    var gap = slot >= 6 ? 2 : 1;
    var barWidth = Math.max(1, Math.min(24, slot - gap));
    var bars = svg("g", { class: "bars" });
    chart.appendChild(bars);
    var tip = document.createElement("div");
    tip.className = "tip"; tip.hidden = true;

    daily.forEach(function (row, index) {
      var x = left + index * slot + (slot - barWidth) / 2;
      var barHeight = row.visitors / max * plotHeight;
      var bar = null;
      if (row.visitors > 0) {
        var radius = Math.min(4, barWidth / 2, barHeight);
        var y = base - barHeight;
        bar = svg("path", { d: "M" + x + "," + base + "V" + (y + radius) + "Q" + x + "," + y + " " + (x + radius) + "," + y +
          "H" + (x + barWidth - radius) + "Q" + (x + barWidth) + "," + y + " " + (x + barWidth) + "," + (y + radius) + "V" + base + "Z" });
        bars.appendChild(bar);
      }
      // The hover target is the whole column, so even a 2px bar is easy to point at.
      var target = svg("rect", { x: left + index * slot, y: top, width: slot, height: plotHeight, fill: "transparent" });
      target.addEventListener("pointerenter", function () {
        bars.classList.add("hovering");
        if (bar) bar.classList.add("on");
        tip.replaceChildren();
        var count = document.createElement("b");
        count.textContent = number.format(row.visitors) + (row.visitors === 1 ? " visitor" : " visitors");
        tip.append(count, dayLabel(row.day, true));
        tip.style.left = Math.min(Math.max(left + index * slot + slot / 2, 70), width - 70) + "px";
        tip.hidden = false;
      });
      target.addEventListener("pointerleave", function () {
        bars.classList.remove("hovering");
        if (bar) bar.classList.remove("on");
        tip.hidden = true;
      });
      chart.appendChild(target);
    });

    [0, Math.floor((daily.length - 1) / 2), daily.length - 1].filter(function (index, position, list) {
      return daily[index] && list.indexOf(index) === position;
    }).forEach(function (index, position, list) {
      var anchor = list.length > 1 && position === 0 ? "start" : position === list.length - 1 && list.length > 1 ? "end" : "middle";
      var x = anchor === "start" ? left + index * slot : anchor === "end" ? left + (index + 1) * slot : left + index * slot + slot / 2;
      var label = svg("text", { x: x, y: height - 4, "text-anchor": anchor });
      label.textContent = dayLabel(daily[index].day);
      chart.appendChild(label);
    });

    box.append(chart, tip);
  }

  function drawList(id, rows) {
    var list = $(id);
    list.replaceChildren();
    if (!rows.length) {
      var empty = document.createElement("li"); empty.className = "empty"; empty.textContent = "No visitors yet";
      list.appendChild(empty);
      return;
    }
    var top = rows[0].visitors || 1;
    rows.forEach(function (row) {
      var item = document.createElement("li");
      var line = document.createElement("div");
      var name = document.createElement("span"); name.textContent = row.name; name.title = row.name;
      var count = document.createElement("span"); count.textContent = number.format(row.visitors);
      line.append(name, count);
      var track = document.createElement("div"); track.className = "track";
      var fill = document.createElement("i"); fill.style.width = Math.max(2, row.visitors / top * 100) + "%";
      track.appendChild(fill);
      item.append(line, track);
      list.appendChild(item);
    });
  }

  document.querySelectorAll(".range button").forEach(function (button) {
    button.addEventListener("click", function () {
      days = Number(button.dataset.days);
      history.replaceState(null, "", "?days=" + days);
      load();
    });
  });
  var resizeTimer;
  addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (current) drawChart(current.daily); }, 150);
  });
  load();
})();
</script>
</body>
</html>`;
