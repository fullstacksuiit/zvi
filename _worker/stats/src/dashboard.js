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
  .row .icon { flex: none; align-self: center; width: 16px; height: 16px; margin-right: -2px; fill: var(--ink); }
  .row .icon .line { fill: none; stroke: var(--ink); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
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
      <section><h3>Where they are</h3><ol id="places"></ol></section>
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

  // Brand marks come from Simple Icons (CC0). The plain line icons are drawn here.
  var ICONS = {
    google: { fill: "M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" },
    instagram: { fill: "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077" },
    facebook: { fill: "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z" },
    whatsapp: { fill: "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" },
    youtube: { fill: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" },
    x: { fill: "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z" },
    telegram: { fill: "M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" },
    android: { fill: "M18.4395 5.5586c-.675 1.1664-1.352 2.3318-2.0274 3.498-.0366-.0155-.0742-.0286-.1113-.043-1.8249-.6957-3.484-.8-4.42-.787-1.8551.0185-3.3544.4643-4.2597.8203-.084-.1494-1.7526-3.021-2.0215-3.4864a1.1451 1.1451 0 0 0-.1406-.1914c-.3312-.364-.9054-.4859-1.379-.203-.475.282-.7136.9361-.3886 1.5019 1.9466 3.3696-.0966-.2158 1.9473 3.3593.0172.031-.4946.2642-1.3926 1.0177C2.8987 12.176.452 14.772 0 18.9902h24c-.119-1.1108-.3686-2.099-.7461-3.0683-.7438-1.9118-1.8435-3.2928-2.7402-4.1836a12.1048 12.1048 0 0 0-2.1309-1.6875c.6594-1.122 1.312-2.2559 1.9649-3.3848.2077-.3615.1886-.7956-.0079-1.1191a1.1001 1.1001 0 0 0-.8515-.5332c-.5225-.0536-.9392.3128-1.0488.5449zm-.0391 8.461c.3944.5926.324 1.3306-.1563 1.6503-.4799.3197-1.188.0985-1.582-.4941-.3944-.5927-.324-1.3307.1563-1.6504.4727-.315 1.1812-.1086 1.582.4941zM7.207 13.5273c.4803.3197.5506 1.0577.1563 1.6504-.394.5926-1.1038.8138-1.584.4941-.48-.3197-.5503-1.0577-.1563-1.6504.4008-.6021 1.1087-.8106 1.584-.4941z" },
    apple: { fill: "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" },
    direct: { line: "M7 17 17 7M9 7h8v8" },
    web: { line: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" },
    email: { line: "M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM3.5 7l8.5 6 8.5-6" },
    computer: { line: "M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 20h6M12 16v4" },
  };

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

  // GoatCounter files places and devices by UTC day, which starts at 5:30 am in India, so before then today has none yet.
  function beforeUtcDay() {
    var parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date());
    var get = function (type) { return parts.find(function (part) { return part.type === type; }).value; };
    var today = get("year") + "-" + get("month") + "-" + get("day");
    var onlyToday = picked ? picked.from === today && picked.to === today : days === 1;
    return onlyToday && Number(get("hour")) * 60 + Number(get("minute")) < 330;
  }

  function drawLists(data) {
    var waiting = beforeUtcDay() ? "Shows from 5:30 am. GoatCounter files places and devices by UTC day." : "No visits yet";
    drawList("sources", data.sources, data.total, "No visits yet");
    drawList("places", data.places, data.total, waiting);
    drawList("systems", data.systems, data.total, waiting);
  }

  function icon(spec) {
    var mark = svg("svg", { class: "icon", viewBox: "0 0 24 24", "aria-hidden": "true" });
    mark.appendChild(spec.fill ? svg("path", { d: spec.fill }) : svg("path", { d: spec.line, class: "line" }));
    return mark;
  }

  function drawList(id, rows, total, emptyText) {
    var list = $(id);
    list.replaceChildren();
    if (!rows.length) {
      var empty = document.createElement("li"); empty.className = "empty"; empty.textContent = emptyText;
      list.appendChild(empty);
      return;
    }
    rows.forEach(function (row) {
      var share = total ? Math.min(100, Math.round(row.visitors / total * 100)) : 0;
      var item = document.createElement("li");
      var line = document.createElement("div"); line.className = "row";
      var name = document.createElement("span"); name.className = "name"; name.textContent = row.name; name.title = row.name;
      if (ICONS[row.icon]) line.appendChild(icon(ICONS[row.icon]));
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
