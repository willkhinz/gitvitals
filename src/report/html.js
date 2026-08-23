const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const fmtNum = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

function heatColor(v, max) {
  if (v <= 0) return "#161b22";
  const t = Math.min(1, v / max);
  const alpha = 0.15 + t * 0.85;
  return `rgba(63,185,80,${alpha.toFixed(2)})`;
}

export function renderHtml(report) {
  const { meta, score, hotspots, contributors, activity, quality, branchesReport } = report;
  const maxHeat = Math.max(1, ...activity.heatmap.flat());
  const maxRisk = Math.max(1, ...hotspots.hotspots.map((h) => h.riskScore));
  const maxCommits = Math.max(1, ...contributors.contributors.map((c) => c.commits));
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const heatmapCells = activity.heatmap
    .map(
      (row, d) =>
        `<div class="hm-row"><span class="hm-label">${dayNames[d]}</span>` +
        row
          .map(
            (v, h) =>
              `<span class="hm-cell" style="background:${heatColor(v, maxHeat)}" title="${dayNames[d]} ${h}:00 — ${v} commits"></span>`,
          )
          .join("") +
        `</div>`,
    )
    .join("");

  const componentRows = score.components
    .map(
      (c) => `<tr><td>${esc(c.name)}</td><td class="num">${c.weight}%</td>
      <td class="bar"><div class="bar-track"><div class="bar-fill ${gradeClass(c.score)}" style="width:${c.score}%"></div></div></td>
      <td class="num strong">${c.score}</td></tr>`,
    )
    .join("");

  const hotspotRows = hotspots.hotspots
    .slice(0, 15)
    .map(
      (h) => `<tr><td class="mono" title="${esc(h.path)}">${esc(h.path)}</td>
      <td class="num">${h.changes}×</td><td class="num">${fmtNum(h.churn)}</td>
      <td class="bar"><div class="bar-track"><div class="bar-fill risk" style="width:${Math.round((h.riskScore / maxRisk) * 100)}%"></div></div></td>
      <td class="num strong">${h.riskScore}</td></tr>`,
    )
    .join("");

  const contributorRows = contributors.contributors
    .map(
      (c) => `<tr><td>${esc(c.name)}</td><td class="num">${c.commits}</td>
      <td class="num">+${fmtNum(c.additions)}/−${fmtNum(c.deletions)}</td>
      <td class="num">${c.fileCount}</td></tr>`,
    )
    .join("");

  const branchRows = branchesReport.branches
    .slice(0, 12)
    .map((b) => {
      const cls = b.ageDays > 90 ? "red" : b.ageDays > 30 ? "yellow" : "green";
      return `<tr><td class="${cls}">${b.isCurrent ? "● " : ""}${esc(b.name)}</td><td class="num">${b.ageDays}d</td></tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>gitvitals report — ${esc(meta.path)}</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#0d1117;color:#e6edf3;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;padding:40px 24px;max-width:960px;margin:0 auto}
h1{font-size:26px;margin-bottom:4px}
h1 .brand em{color:#3fb950;font-style:normal}
.sub{color:#8b949e;font-size:13px;margin-bottom:28px}
h2{font-size:16px;margin:32px 0 12px;padding-bottom:8px;border-bottom:1px solid #21262d;color:#79c0ff}
.card{display:flex;gap:20px;align-items:center;background:#161b22;border:1px solid #21262d;border-radius:10px;padding:24px}
.grade{font-size:56px;font-weight:800;width:110px;height:110px;display:flex;align-items:center;justify-content:center;border-radius:50%;flex-shrink:0}
.gA{color:#3fb950;background:rgba(63,185,80,.1);border:3px solid #3fb950}
.gB{color:#58a6ff;background:rgba(88,166,255,.1);border:3px solid #58a6ff}
.gC{color:#d29922;background:rgba(210,153,34,.1);border:3px solid #d29922}
.gD,.gF{color:#f85149;background:rgba(248,81,73,.08);border:3px solid #f85149}
.score-num{font-size:30px;font-weight:700}
table{width:100%;border-collapse:collapse}
th{text-align:left;color:#8b949e;font-size:12px;text-transform:uppercase;letter-spacing:.04em;padding:6px 10px;border-bottom:1px solid #21262d}
td{padding:7px 10px;border-bottom:1px solid #161b22;vertical-align:middle}
.num{text-align:right;font-variant-numeric:tabular-nums}
.strong{font-weight:600}
.mono,code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px}
.bar-track{background:#21262d;height:10px;border-radius:5px;overflow:hidden;width:180px}
.bar-fill{height:100%;border-radius:5px}
.b-green{background:#3fb950}.b-blue{background:#58a6ff}.b-yellow{background:#d29922}.b-red{background:#f85149}
.risk{background:linear-gradient(90deg,#d29922,#f85149)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}
.stat{background:#161b22;border:1px solid #21262d;border-radius:10px;padding:16px}
.stat .k{color:#8b949e;font-size:12px;text-transform:uppercase;letter-spacing:.04em}
.stat .v{font-size:24px;font-weight:700;margin-top:4px}
.hm-row{display:flex;align-items:center;gap:3px;margin-bottom:3px}
.hm-label{width:36px;color:#8b949e;font-size:11px}
.hm-cell{width:18px;height:18px;border-radius:3px;display:inline-block}
.warn{color:#d29922}
.red{color:#f85149}.yellow{color:#d29922}.green{color:#3fb950}
footer{margin-top:40px;color:#484f58;font-size:12px}
footer a{color:#58a6ff;text-decoration:none}
</style>
</head>
<body>
<h1 class="brand">git<em>vitals</em> — repository health report</h1>
<div class="sub mono">${esc(meta.path)} · ${meta.commitCount} commits analyzed · generated ${esc(new Date(meta.analyzedAt).toLocaleString())}</div>

<div class="card">
  <div class="grade g${esc(score.grade)}">${esc(score.grade)}</div>
  <div style="flex:1">
    <div class="score-num">${score.total}<span style="color:#8b949e;font-size:16px">/100</span></div>
    <div style="color:#8b949e;margin-bottom:10px">weighted composite of six health signals</div>
    <table>${componentRows}</table>
  </div>
</div>

<h2>Hotspots — where change concentrates</h2>
<div class="grid" style="margin-bottom:12px">
  <div class="stat"><div class="k">Files tracked</div><div class="v">${hotspots.totalFiles}</div></div>
  <div class="stat"><div class="k">Total churn (± lines)</div><div class="v">${fmtNum(hotspots.totalChurn)}</div></div>
  <div class="stat"><div class="k">Top-10 churn share</div><div class="v ${hotspots.top10ConcentrationPct > 60 ? "warn" : ""}">${hotspots.top10ConcentrationPct}%${hotspots.top10ConcentrationPct > 60 ? " ⚠" : ""}</div></div>
</div>
<table>
<tr><th>File</th><th class="num">Changes</th><th class="num">Churn</th><th>Risk</th><th class="num">Score</th></tr>
${hotspotRows}
</table>

<h2>Contributors</h2>
<div class="grid" style="margin-bottom:12px">
  <div class="stat"><div class="k">Contributors</div><div class="v">${contributors.totalContributors}</div></div>
  <div class="stat"><div class="k">Bus factor</div><div class="v ${contributors.busFactor <= 2 ? "red" : contributors.busFactor >= 5 ? "green" : "yellow"}">${contributors.busFactor}${contributors.busFactor <= 2 ? " ⚠ knowledge concentrated" : ""}</div></div>
</div>
<table>
<tr><th>Name</th><th class="num">Commits</th><th class="num">Lines</th><th class="num">Files touched</th></tr>
${contributorRows}
</table>

<h2>Activity</h2>
<div class="grid" style="margin-bottom:12px">
  <div class="stat"><div class="k">Last 30 days</div><div class="v">${activity.momentum.last30} commits</div></div>
  <div class="stat"><div class="k">Prior 30 days</div><div class="v">${activity.momentum.prev30} commits</div></div>
  <div class="stat"><div class="k">Peak window</div><div class="v">${dayNames[activity.peak.day]}s ~${activity.peak.hour}:00</div></div>
</div>
<div style="overflow-x:auto;padding:16px;background:#161b22;border-radius:10px;border:1px solid #21262d">
${heatmapCells}
</div>

<h2>Commit quality</h2>
<table>
<tr><th>Metric</th><th>Share of commits</th><th class="num">%</th></tr>
<tr><td>Conventional-commit style</td><td class="bar"><div class="bar-track"><div class="bar-fill b-green" style="width:${quality.conventionalPct}%"></div></div></td><td class="num strong">${quality.conventionalPct}%</td></tr>
<tr><td>Subject length in healthy range</td><td class="bar"><div class="bar-track"><div class="bar-fill b-blue" style="width:${quality.goodSubjectPct}%"></div></div></td><td class="num strong">${quality.goodSubjectPct}%</td></tr>
<tr><td>Includes descriptive body</td><td class="bar"><div class="bar-track"><div class="bar-fill b-yellow" style="width:${quality.bodyPct}%"></div></div></td><td class="num strong">${quality.bodyPct}%</td></tr>
</table>

<h2>Branches</h2>
<div class="grid" style="margin-bottom:12px">
  <div class="stat"><div class="k">Local branches</div><div class="v">${branchesReport.summary.total}</div></div>
  <div class="stat"><div class="k">Stale (&gt;90d)</div><div class="v red">${branchesReport.summary.stale}</div></div>
  <div class="stat"><div class="k">Aging (31–90d)</div><div class="v yellow">${branchesReport.summary.aging}</div></div>
</div>
<table>
<tr><th>Branch</th><th class="num">Age since last commit</th></tr>
${branchRows}
</table>

<footer>Generated by gitvitals — local-first repository analytics. All data computed from your local git history; nothing leaves this machine.</footer>
</body>
</html>`;
}
