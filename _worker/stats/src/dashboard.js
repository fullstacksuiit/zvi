// The page itself. It keeps no key: it asks this Worker's /api/summary, which Cloudflare Access protects.
// Inside this template the page's own script must not use backticks or a dollar-brace pair.
export const DASHBOARD = String.raw`<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">
<link rel="icon" href="https://zainventures.in/logo-96.png">
<title>Visitors · Zain Ventures</title>
<style>
  :root {
    --page: #ffffff; --ink: #1d1d1f; --grey: #6e6e73; --hair: #e8e8ed; --track: #f0f0f3;
    --bar: #1a7548; --ghost: #aeaeb2; --up: #1f6b45; --down: #b3261e; --chip: #f5f5f7; --knob: #ffffff;
    --font: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", Inter, "Segoe UI", Roboto, sans-serif;
    --ease: cubic-bezier(.28, .11, .32, 1);
    color-scheme: light dark;
  }
  @media (prefers-color-scheme: dark) {
    :root { --page: #000000; --ink: #f5f5f7; --grey: #98989d; --hair: #2c2c2e; --track: #1c1c1e; --bar: #3fb27f; --ghost: #48484a; --up: #3fb27f; --down: #ff6961; --chip: #2c2c2e; --knob: #f5f5f7; }
  }
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; background: var(--page); color: var(--ink); font: 17px/1.47 var(--font); letter-spacing: -.011em; -webkit-font-smoothing: antialiased; }
  h1, h2, p, dl, dd { margin: 0; }
  :focus-visible { outline: 3px solid var(--bar); outline-offset: 3px; border-radius: 8px; }
  .wrap { max-width: 980px; margin: 0 auto; padding: 0 24px 72px; }

  .top { display: flex; align-items: center; justify-content: space-between; gap: 16px; height: 72px; }
  .brand { display: flex; align-items: center; gap: 10px; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
  .brand img { width: 28px; height: 28px; border-radius: 7px; }
  .brand a { display: flex; border-radius: 7px; }
  .range { display: inline-flex; padding: 3px; border-radius: 999px; background: var(--chip); }
  .range button { min-width: 64px; min-height: 32px; padding: 0 12px; border: 0; border-radius: 999px; background: none; color: var(--grey); font: 500 14px var(--font); cursor: pointer; transition: color .2s; }
  .range button:hover { color: var(--ink); }
  .range button[aria-pressed="true"] { background: var(--page); color: var(--ink); box-shadow: 0 1px 3px rgba(0,0,0,.12), 0 0 0 .5px rgba(0,0,0,.04); }

  .headline { margin-top: 40px; max-width: 15em; font-size: clamp(36px, 6.4vw, 64px); font-weight: 600; line-height: 1.06; letter-spacing: -.035em; text-wrap: balance; }
  .compare { margin-top: 14px; font-size: clamp(19px, 2.4vw, 24px); line-height: 1.3; letter-spacing: -.015em; color: var(--grey); }
  .compare.up { color: var(--up); } .compare.down { color: var(--down); }

  .chart-head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; margin-top: 44px; }
  .legend { display: flex; flex-wrap: wrap; gap: 6px 20px; font-size: 14px; color: var(--grey); }
  .legend[hidden] { display: none; }
  .legend span { display: inline-flex; align-items: center; gap: 8px; }
  .legend i { width: 10px; height: 10px; border-radius: 3px; background: var(--bar); }
  .legend i.then { background: var(--ghost); }
  .switch { display: inline-flex; align-items: center; gap: 10px; margin-left: auto; padding: 4px 0; border: 0; background: none; color: var(--ink); font: 400 15px var(--font); letter-spacing: -.01em; cursor: pointer; }
  .switch .knob { position: relative; flex: none; width: 40px; height: 24px; border-radius: 999px; background: var(--chip); box-shadow: inset 0 0 0 1px var(--hair); transition: background-color .25s var(--ease); }
  .switch .knob::after { content: ""; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: var(--knob); box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: transform .25s var(--ease); }
  .switch[aria-checked="true"] .knob { background: var(--bar); box-shadow: none; }
  .switch[aria-checked="true"] .knob::after { transform: translateX(16px); }
  .chart { position: relative; height: 300px; margin-top: 20px; }
  .chart svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .chart text { fill: var(--grey); font: 12px var(--font); font-variant-numeric: tabular-nums; }
  .chart text.value { fill: var(--ink); font-size: 13px; font-weight: 600; }
  .chart text.now { fill: var(--ink); font-weight: 600; }
  .grid { stroke: var(--hair); stroke-width: 1; shape-rendering: crispEdges; }
  .bars path { fill: var(--bar); transition: opacity .15s; }
  .comparing .bars path { stroke: var(--page); stroke-width: 4px; paint-order: stroke; }
  .ghosts path { fill: var(--ghost); animation: fade .35s var(--ease) both; }
  @keyframes fade { from { opacity: 0; } }
  .bars.picking path { opacity: .3; } .bars.picking path.picked { opacity: 1; }
  .bars.hovering path { opacity: .3; } .bars.hovering path.on { opacity: 1; }
  .chart rect.hit { cursor: pointer; outline: none; }
  .chart rect.hit:focus-visible { stroke: var(--bar); stroke-width: 2px; rx: 8px; }
  .grow .bars path { transform-box: fill-box; transform-origin: bottom; animation: grow .7s var(--ease) both; }
  @keyframes grow { from { transform: scaleY(0); } }
  @media (prefers-reduced-motion: reduce) { .grow .bars path, .ghosts path { animation: none; } .track i, .switch .knob, .switch .knob::after { transition: none; } }
  .tip { position: absolute; top: -8px; padding: 8px 12px; border-radius: 12px; background: var(--page); box-shadow: 0 6px 24px rgba(0,0,0,.14), 0 0 0 .5px rgba(0,0,0,.06); font-size: 13px; line-height: 1.35; color: var(--grey); white-space: nowrap; pointer-events: none; transform: translateX(-50%); }
  .tip b { display: block; font-size: 17px; color: var(--ink); font-weight: 600; letter-spacing: -.02em; }
  details { margin-top: 20px; font-size: 14px; color: var(--grey); }
  summary { cursor: pointer; width: max-content; }
  summary:hover { color: var(--ink); }
  table { margin-top: 12px; border-collapse: collapse; font-variant-numeric: tabular-nums; color: var(--ink); }
  td, th { padding: 6px 32px 6px 0; text-align: left; font-weight: 400; border-bottom: 1px solid var(--hair); }
  th { color: var(--grey); }

  .facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 48px; border-top: 1px solid var(--hair); border-bottom: 1px solid var(--hair); }
  .facts div { padding: 22px 0 24px; }
  .facts div + div { padding-left: 24px; border-left: 1px solid var(--hair); }
  .facts dt { font-size: 15px; color: var(--grey); }
  .facts dd { margin-top: 4px; font-size: clamp(28px, 4vw, 40px); font-weight: 600; line-height: 1.1; letter-spacing: -.03em; }
  .facts dd small { display: block; margin-top: 4px; font-size: 15px; font-weight: 400; letter-spacing: -.01em; color: var(--grey); }

  .scope { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 20px; margin-top: 64px; }
  .scope h2 { font-size: clamp(24px, 3vw, 32px); font-weight: 600; line-height: 1.15; letter-spacing: -.025em; }
  .scope p { font-size: 15px; color: var(--grey); }
  .scope button { padding: 0; border: 0; background: none; color: var(--bar); font: 400 15px var(--font); cursor: pointer; }
  .scope button:hover { text-decoration: underline; }
  .lists { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 48px; margin-top: 28px; transition: opacity .2s; }
  .lists.loading { opacity: .35; }
  h3 { margin: 0; font-size: 17px; font-weight: 600; letter-spacing: -.015em; }
  ol { list-style: none; margin: 18px 0 0; padding: 0; }
  li + li { margin-top: 16px; }
  .row { display: flex; align-items: baseline; gap: 12px; font-size: 15px; }
  .row .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row .count { font-variant-numeric: tabular-nums; font-weight: 500; }
  .row .share { width: 3.2em; text-align: right; font-variant-numeric: tabular-nums; color: var(--grey); }
  .track { height: 3px; margin-top: 8px; border-radius: 2px; background: var(--track); overflow: hidden; }
  .track i { display: block; height: 100%; border-radius: 2px; background: var(--bar); transform-origin: left; transition: transform .6s var(--ease); }
  .empty { font-size: 15px; color: var(--grey); }
  main { transition: opacity .2s; }
  .loading main { opacity: .35; }

  @media (max-width: 720px) {
    .wrap { padding: 0 20px 56px; }
    .top { height: 64px; }
    .brand span { display: none; }
    .range button { min-width: 0; }
    .headline { margin-top: 24px; }
    .chart-head { margin-top: 32px; }
    .switch { margin-left: 0; font-size: 14px; }
    .chart { height: 240px; }
    .facts div + div { padding-left: 14px; }
    .facts dt, .facts dd small { font-size: 13px; }
    .scope { margin-top: 48px; }
    .lists { grid-template-columns: minmax(0, 1fr); gap: 40px; margin-top: 24px; }
  }
</style>
</head>
<body class="loading">
<div class="wrap">
  <div class="top">
    <div class="brand"><a href="https://zainventures.in/"><img src="https://zainventures.in/logo-96.png" alt="Zain Ventures home page"></a><span>Visitors</span></div>
    <div class="range" role="group" aria-label="Period">
      <button type="button" data-days="1">Today</button><button type="button" data-days="7">7 days</button><button type="button" data-days="30">30 days</button><button type="button" data-days="90">90 days</button>
    </div>
  </div>
  <main>
    <h1 class="headline" id="headline" aria-live="polite">Counting visitors…</h1>
    <p class="compare" id="compare">&nbsp;</p>

    <div class="chart-head">
      <div class="legend" id="legend" hidden><span><i></i><span id="legend-now"></span></span><span><i class="then"></i><span id="legend-then"></span></span></div>
      <button type="button" class="switch" id="compare-switch" role="switch" aria-checked="false"><span class="knob" aria-hidden="true"></span><span id="compare-label">Compare with the period before</span></button>
    </div>
    <div class="chart" id="chart"></div>
    <details><summary id="table-label">Show the numbers</summary><table><thead><tr><th id="table-period">Day</th><th>Visitors</th><th id="table-then">Before</th></tr></thead><tbody id="table"></tbody></table></details>

    <dl class="facts">
      <div><dt id="fact-0">&nbsp;</dt><dd><span id="fact-0-value">–</span><small id="fact-0-note">&nbsp;</small></dd></div>
      <div><dt id="fact-1">&nbsp;</dt><dd><span id="fact-1-value">–</span><small id="fact-1-note">&nbsp;</small></dd></div>
      <div><dt id="fact-2">&nbsp;</dt><dd><span id="fact-2-value">–</span><small id="fact-2-note">&nbsp;</small></dd></div>
    </dl>

    <div class="scope">
      <h2 id="scope-title" aria-live="polite">&nbsp;</h2>
      <p id="scope-hint"></p>
      <button type="button" id="scope-reset" hidden></button>
    </div>
    <div class="lists" id="lists">
      <section><h3>Where they came from</h3><ol id="sources"></ol></section>
      <section><h3 id="places-title">Where they are</h3><ol id="places"></ol></section>
      <section><h3>What they used</h3><ol id="systems"></ol></section>
    </div>

  </main>
</div>
<script>
(function () {
  var number = new Intl.NumberFormat("en-IN");
  var SVG = "http://www.w3.org/2000/svg";
  var current = null;
  var picked = null;
  var pickedLists = null;
  var listsRequest = 0;
  var comparing = localStorage.getItem("compare") === "on";
  var requested = Number(new URLSearchParams(location.search).get("days"));
  var days = [1, 7, 30, 90].indexOf(requested) >= 0 ? requested : 7;

  function $(id) { return document.getElementById(id); }
  function parseDay(day) { return new Date(day + "T00:00:00"); }
  function dateLabel(day, options) { return parseDay(day).toLocaleDateString("en-IN", options); }
  function plural(count, word) { return number.format(count) + " " + word + (count === 1 ? "" : "s"); }
  function people(count) { return count === 1 ? "1 person" : number.format(count) + " people"; }
  function hourName(hour) { return (hour % 12 || 12) + (hour < 12 || hour === 24 ? " am" : " pm"); }
  function hourSpan(hour) { return hourName(hour) + " to " + hourName(hour + 1); }
  function currentHour() { return Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date())); }
  function addDays(day, count) { var date = new Date(day + "T00:00:00Z"); date.setUTCDate(date.getUTCDate() + count); return date.toISOString().slice(0, 10); }
  function svg(tag, attributes, text) {
    var node = document.createElementNS(SVG, tag);
    for (var name in attributes) node.setAttribute(name, attributes[name]);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function load() {
    document.querySelectorAll(".range button").forEach(function (button) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.days) === days));
    });
    picked = null; pickedLists = null; listsRequest++;
    document.body.classList.add("loading");
    fetch("/api/summary?days=" + days)
      .then(function (response) { if (!response.ok) throw new Error(response.status); return response.json(); })
      .then(function (data) { current = data; render(data, true); })
      .catch(function () {
        $("headline").textContent = "The numbers did not load.";
        $("compare").className = "compare";
        $("compare").textContent = "GoatCounter did not answer. Reload the page to try again.";
      })
      .finally(function () { document.body.classList.remove("loading"); });
  }

  function render(data, animate) {
    var isToday = data.days === 1;
    var period = isToday ? "today" : "in the last " + data.days + " days";
    var before = isToday ? "yesterday by this time" : "the " + data.days + " days before";
    var compare = $("compare");
    compare.className = "compare";
    if (data.total === 0) {
      $("headline").textContent = isToday ? "No visitors today yet." : "No visitors " + period + " yet.";
      compare.textContent = isToday && data.previous > 0 ? "By this time yesterday, " + people(data.previous) + " had visited."
        : isToday && data.previousWhole > 0 ? "Yesterday had " + plural(data.previousWhole, "visitor") + " in all."
        : "Visits show here a minute or two after they happen.";
    } else {
      $("headline").textContent = people(data.total) + " visited " + period + ".";
      if (data.previous === 0) {
        compare.textContent = isToday ? "Nobody had visited by this time yesterday." : "Nobody visited in the " + data.days + " days before.";
      } else {
        var change = Math.round((data.total - data.previous) / data.previous * 100);
        compare.textContent = change === 0 ? "The same as " + before + "."
          : Math.abs(change) + "% " + (change > 0 ? "more" : "fewer") + " than " + before + ".";
        if (change !== 0) compare.classList.add(change > 0 ? "up" : "down");
      }
    }

    var bars, previousBars;
    if (isToday) {
      var now = currentHour();
      bars = (data.hourly || []).map(function (visitors, hour) { return { hour: hour, visitors: hour <= now ? visitors : 0 }; });
      previousBars = (data.previousHourly || []).map(function (visitors, hour) { return { hour: hour, visitors: visitors }; });
    } else {
      bars = data.days === 90 ? weeks(data.daily) : data.daily;
      previousBars = data.days === 90 ? weeks(data.previousDaily) : data.previousDaily;
    }
    drawFacts(data, bars);

    $("compare-label").textContent = isToday ? "Compare with yesterday" : "Compare with the " + data.days + " days before";
    $("compare-switch").setAttribute("aria-checked", String(comparing));
    $("legend").hidden = !comparing;
    $("legend-now").textContent = isToday ? "Today" : "Last " + data.days + " days";
    $("legend-then").textContent = isToday ? "Yesterday" : "The " + data.days + " days before";
    drawTable(bars, previousBars, data.days);
    drawChart(bars, comparing ? previousBars : null, data.days, animate);
    drawScope();
    drawLists(pickedLists || data);
  }

  function drawFacts(data, bars) {
    var best = bars.reduce(function (top, bar) { return bar.visitors > top.visitors ? bar : top; }, { visitors: 0 });
    var facts;
    if (data.days === 1) {
      var now = currentHour();
      facts = [
        ["This hour", bars[now] ? bars[now].visitors : 0, hourSpan(now)],
        ["Busiest hour", best.visitors, best.visitors ? hourSpan(best.hour) : "No visits yet"],
        ["Yesterday", data.previous, "by this time, " + number.format(data.previousWhole) + " in all"],
      ];
    } else {
      var daily = data.daily;
      var bestDay = daily.reduce(function (top, row) { return row.visitors > top.visitors ? row : top; }, { visitors: 0 });
      var sum = daily.reduce(function (total, row) { return total + row.visitors; }, 0);
      var yesterday = daily.length > 1 ? daily[daily.length - 2].visitors : 0;
      facts = [
        ["Today", daily.length ? daily[daily.length - 1].visitors : 0, plural(yesterday, "visitor") + " yesterday"],
        ["Average", Math.round(sum / data.days), "a day"],
        ["Best day", bestDay.visitors, bestDay.day && bestDay.visitors ? dateLabel(bestDay.day, { weekday: "short", day: "numeric", month: "short" }) : "No visits yet"],
      ];
    }
    facts.forEach(function (fact, index) {
      $("fact-" + index).textContent = fact[0];
      $("fact-" + index + "-value").textContent = number.format(fact[1]);
      $("fact-" + index + "-note").textContent = fact[2];
    });
  }

  function barName(bar, rangeDays, long) {
    if (rangeDays === 1) return hourSpan(bar.hour);
    if (rangeDays === 90) return "Week from " + dateLabel(bar.day, { day: "numeric", month: long ? "long" : "short" });
    return dateLabel(bar.day, long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "short" });
  }

  function drawTable(bars, previousBars, rangeDays) {
    var unit = rangeDays === 1 ? "hour" : rangeDays === 90 ? "week" : "day";
    $("table-label").textContent = "Show the numbers by " + unit;
    $("table-period").textContent = rangeDays === 1 ? "Hour" : rangeDays === 90 ? "Week from" : "Day";
    $("table-then").textContent = rangeDays === 1 ? "Yesterday" : rangeDays === 90 ? "Week before" : rangeDays + " days before";
    var shown = rangeDays === 1 ? bars.slice(0, currentHour() + 1) : bars;
    var table = $("table");
    table.replaceChildren();
    shown.slice().reverse().forEach(function (bar) {
      var then = matching(previousBars, bars, bars.indexOf(bar));
      var tr = document.createElement("tr");
      [rangeDays === 1 ? hourSpan(bar.hour) : rangeDays === 90 ? dateLabel(bar.day, { day: "numeric", month: "short" }) : barName(bar, rangeDays),
        number.format(bar.visitors), then ? number.format(then.visitors) : "–"].forEach(function (text) {
        var td = document.createElement("td"); td.textContent = text; tr.appendChild(td);
      });
      table.appendChild(tr);
    });
  }

  // The earlier period lines up from its end, so the last bar of each period sits in the same place.
  function matching(previousBars, bars, index) {
    return previousBars[index - (bars.length - previousBars.length)] || null;
  }

  // 90 bars are too thin to read on a phone, so the 90-day view adds the days up into weeks.
  function weeks(daily) {
    var result = [];
    for (var end = daily.length; end > 0; end -= 7) {
      var slice = daily.slice(Math.max(0, end - 7), end);
      result.unshift({ day: slice[0].day, last: slice[slice.length - 1].day, visitors: slice.reduce(function (total, row) { return total + row.visitors; }, 0) });
    }
    return result;
  }

  function niceTop(max) {
    if (max <= 4) return 4;
    var step = max / 2;
    var power = Math.pow(10, Math.floor(Math.log10(step)));
    var nice = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(function (factor) { return factor * power; }).find(function (value) { return value >= step; });
    return nice * 2;
  }

  function xLabel(bars, index, rangeDays, nowIndex) {
    var bar = bars[index];
    if (index === nowIndex) return rangeDays === 1 ? "Now" : "Today";
    if (rangeDays === 1) return bar.hour % 6 === 0 && Math.abs(index - nowIndex) > 2 ? hourName(bar.hour) : "";
    if (rangeDays === 7) return dateLabel(bar.day, { weekday: "short" });
    if (rangeDays === 30) return (bars.length - 1 - index) % 7 === 0 ? dateLabel(bar.day, { day: "numeric", month: "short" }) : "";
    var previous = bars[index - 1];
    return !previous || parseDay(previous.day).getMonth() !== parseDay(bar.day).getMonth() ? dateLabel(bar.day, { month: "short" }) : "";
  }

  function drawChart(bars, previousBars, rangeDays, animate) {
    var box = $("chart");
    box.replaceChildren();
    box.classList.toggle("grow", Boolean(animate));
    box.classList.toggle("comparing", Boolean(previousBars));
    var isToday = rangeDays === 1;
    var nowIndex = isToday ? currentHour() : bars.length - 1;
    var width = box.clientWidth, height = box.clientHeight;
    var right = 36, bottom = 28, top = 22;
    var plotWidth = width - right, plotHeight = height - top - bottom, base = top + plotHeight;
    var values = bars.concat(previousBars || []).map(function (bar) { return bar.visitors; });
    var max = niceTop(Math.max.apply(null, values.concat(0)));
    var chart = svg("svg", { viewBox: "0 0 " + width + " " + height, role: "group", "aria-label": "Visitors per " + (isToday ? "hour" : rangeDays === 90 ? "week" : "day") + ". The table below has every number." });

    [0, max / 2, max].forEach(function (tick) {
      var y = Math.round(base - tick / max * plotHeight) + .5;
      chart.appendChild(svg("line", { class: "grid", x1: 0, x2: plotWidth, y1: y, y2: y }));
      chart.appendChild(svg("text", { x: width, y: y + 4, "text-anchor": "end", "aria-hidden": "true" }, number.format(tick)));
    });

    var slot = plotWidth / Math.max(bars.length, 1);
    var gap = slot >= 12 ? Math.min(slot * .3, 14) : slot >= 6 ? 2 : 1;
    var barWidth = Math.max(1, Math.min(40, slot - gap));
    // With the earlier period on, it sits behind as a wide grey bar and this period's bar narrows in front of it.
    var currentWidth = previousBars ? Math.max(1, Math.round(barWidth * .55)) : barWidth;
    var ghosts = svg("g", { class: "ghosts" });
    var group = svg("g", { class: "bars" + (picked ? " picking" : "") });
    chart.append(ghosts, group);
    var tip = document.createElement("div");
    tip.className = "tip"; tip.hidden = true;

    // Label only now and the best bar, so the numbers that matter stand out.
    var bestIndex = bars.reduce(function (topIndex, bar, index) { return bar.visitors > bars[topIndex].visitors ? index : topIndex; }, 0);
    var labelled = [nowIndex];
    if (Math.abs(nowIndex - bestIndex) > 1) labelled.push(bestIndex);

    function column(x, columnWidth, visitors) {
      var columnHeight = visitors / max * plotHeight;
      var radius = Math.min(columnWidth >= 16 ? 6 : 4, columnWidth / 2, columnHeight);
      var y = base - columnHeight;
      return svg("path", { d: "M" + x + "," + base + "V" + (y + radius) + "Q" + x + "," + y + " " + (x + radius) + "," + y +
        "H" + (x + columnWidth - radius) + "Q" + (x + columnWidth) + "," + y + " " + (x + columnWidth) + "," + (y + radius) + "V" + base + "Z" });
    }

    bars.forEach(function (bar, index) {
      var x = index * slot + (slot - barWidth) / 2;
      var barHeight = bar.visitors / max * plotHeight;
      var then = previousBars ? matching(previousBars, bars, index) : null;
      if (then && then.visitors > 0) ghosts.appendChild(column(x, barWidth, then.visitors));
      var path = null;
      var isPicked = Boolean(picked && !isToday && picked.from === bar.day);
      if (bar.visitors > 0) {
        path = column(x + (barWidth - currentWidth) / 2, currentWidth, bar.visitors);
        path.style.animationDelay = Math.round(index / bars.length * 250) + "ms";
        if (isPicked) path.classList.add("picked");
        group.appendChild(path);
      }
      if (labelled.indexOf(index) >= 0 && bar.visitors > 0 && barWidth >= 8) {
        chart.appendChild(svg("text", { class: "value", x: x + barWidth / 2, y: base - barHeight - 8, "text-anchor": "middle", "aria-hidden": "true" }, number.format(bar.visitors)));
      }
      var label = xLabel(bars, index, rangeDays, nowIndex);
      if (label) {
        var isNow = index === nowIndex;
        var anchor = rangeDays === 30 || rangeDays === 90 ? (isNow ? "end" : "middle") : "middle";
        chart.appendChild(svg("text", { class: isNow ? "now" : "", x: anchor === "end" ? x + barWidth : x + barWidth / 2, y: height - 6, "text-anchor": anchor, "aria-hidden": "true" }, label));
      }

      // The hover target is the whole column, so even a thin bar is easy to point at.
      var target = svg("rect", { x: index * slot, y: 0, width: slot, height: base, fill: "transparent" });
      function show() {
        group.classList.add("hovering");
        if (path) path.classList.add("on");
        var title = document.createElement("b");
        title.textContent = plural(bar.visitors, "visitor");
        var when = isToday ? hourSpan(bar.hour) : rangeDays === 90 ? barName(bar, 90) : index === nowIndex ? "Today" : barName(bar, rangeDays, true);
        tip.replaceChildren(title, when);
        if (then) {
          var earlier = document.createElement("div");
          earlier.textContent = isToday ? plural(then.visitors, "visitor") + " yesterday"
            : rangeDays === 90 ? plural(then.visitors, "visitor") + " the week before"
            : plural(then.visitors, "visitor") + " on " + dateLabel(then.day, { weekday: "short", day: "numeric", month: "short" });
          tip.appendChild(earlier);
        }
        tip.style.left = Math.min(Math.max(x + barWidth / 2, 80), width - 80) + "px";
        tip.hidden = false;
      }
      function hide() {
        group.classList.remove("hovering");
        if (path) path.classList.remove("on");
        tip.hidden = true;
      }
      target.addEventListener("pointerenter", show);
      target.addEventListener("pointerleave", hide);
      // Devices and places are kept by day, not by hour, so only day and week bars can be picked.
      if (!isToday) {
        target.setAttribute("class", "hit");
        target.dataset.index = index;
        target.setAttribute("tabindex", "0");
        target.setAttribute("role", "button");
        target.setAttribute("aria-pressed", String(isPicked));
        target.setAttribute("aria-label", barName(bar, rangeDays, true) + ", " + plural(bar.visitors, "visitor"));
        target.addEventListener("focus", show);
        target.addEventListener("blur", hide);
        target.addEventListener("click", function () { pick(isPicked ? null : bar, rangeDays, index); });
        target.addEventListener("keydown", function (event) {
          if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pick(isPicked ? null : bar, rangeDays, index); }
        });
      }
      chart.appendChild(target);
    });

    box.append(chart, tip);
  }

  function pick(bar, rangeDays, index) {
    var request = ++listsRequest;
    picked = bar ? { from: bar.day, to: bar.last || bar.day, name: barName(bar, rangeDays, true) } : null;
    pickedLists = null;
    render(current, false);
    // Drawing the chart again replaces the bar that had focus, so give focus back to the same bar.
    var again = index === undefined ? null : document.querySelector(".chart rect.hit[data-index='" + index + "']");
    if (again) again.focus({ preventScroll: true });
    if (!picked) return;
    $("lists").classList.add("loading");
    fetch("/api/lists?from=" + picked.from + "&to=" + picked.to)
      .then(function (response) { if (!response.ok) throw new Error(response.status); return response.json(); })
      .then(function (data) { if (request !== listsRequest) return; pickedLists = data; drawScope(); drawLists(data); })
      .catch(function () { if (request === listsRequest) $("scope-hint").textContent = "This day did not load. Pick it again to retry."; })
      .finally(function () { if (request === listsRequest) $("lists").classList.remove("loading"); });
  }

  function drawScope() {
    var isToday = days === 1;
    var reset = $("scope-reset");
    if (picked) {
      $("scope-title").textContent = picked.name;
      $("scope-hint").textContent = pickedLists ? plural(pickedLists.total, "visitor") : "";
      reset.textContent = "Show all " + days + " days";
      reset.hidden = false;
    } else {
      $("scope-title").textContent = isToday ? "Today" : "The last " + days + " days";
      $("scope-hint").textContent = isToday ? "" : "Pick a " + (days === 90 ? "week" : "day") + " in the chart to see only that " + (days === 90 ? "week" : "day") + ".";
      reset.hidden = true;
    }
  }

  function drawLists(data) {
    drawList("sources", data.sources, data.total);
    $("places-title").textContent = data.placesAre === "states" ? "Where they are in India" : "Where they are";
    drawList("places", data.places, data.total);
    drawList("systems", data.systems, data.total);
  }

  function drawList(id, rows, total) {
    var list = $(id);
    list.replaceChildren();
    if (!rows.length) {
      var empty = document.createElement("li"); empty.className = "empty"; empty.textContent = "No visits yet";
      list.appendChild(empty);
      return;
    }
    rows.forEach(function (row) {
      var share = total ? Math.min(100, Math.round(row.visitors / total * 100)) : 0;
      var item = document.createElement("li");
      var line = document.createElement("div"); line.className = "row";
      var name = document.createElement("span"); name.className = "name"; name.textContent = row.name; name.title = row.name;
      var count = document.createElement("span"); count.className = "count"; count.textContent = number.format(row.visitors);
      var percent = document.createElement("span"); percent.className = "share"; percent.textContent = share + "%";
      line.append(name, count, percent);
      var track = document.createElement("div"); track.className = "track";
      var fill = document.createElement("i"); fill.style.transform = "scaleX(0)";
      track.appendChild(fill);
      item.append(line, track);
      list.appendChild(item);
      requestAnimationFrame(function () { requestAnimationFrame(function () { fill.style.transform = "scaleX(" + Math.max(.02, share / 100) + ")"; }); });
    });
  }

  document.querySelectorAll(".range button").forEach(function (button) {
    button.addEventListener("click", function () {
      if (Number(button.dataset.days) === days) return;
      days = Number(button.dataset.days);
      history.replaceState(null, "", "?days=" + days);
      load();
    });
  });
  $("scope-reset").addEventListener("click", function () { pick(null, days); });
  $("compare-switch").addEventListener("click", function () {
    comparing = !comparing;
    localStorage.setItem("compare", comparing ? "on" : "off");
    if (current) render(current, false);
  });
  var resizeTimer;
  addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (current) render(current, false); }, 150);
  });
  load();
})();
</script>
</body>
</html>`;
