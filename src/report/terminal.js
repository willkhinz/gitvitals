const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const hasColor = () => process.stdout.isTTY && !process.env.NO_COLOR;

const C = {
  reset: "\x1b[0m",
  bold: (s) => (hasColor() ? `\x1b[1m${s}\x1b[0m` : s),
  dim: (s) => (hasColor() ? `\x1b[2m${s}\x1b[0m` : s),
  red: (s) => (hasColor() ? `\x1b[31m${s}\x1b[0m` : s),
  green: (s) => (hasColor() ? `\x1b[32m${s}\x1b[0m` : s),
  yellow: (s) => (hasColor() ? `\x1b[33m${s}\x1b[0m` : s),
  cyan: (s) => (hasColor() ? `\x1b[36m${s}\x1b[0m` : s),
  magenta: (s) => (hasColor() ? `\x1b[35m${s}\x1b[0m` : s),
};

const HEAT = ["░", "▒", "▓", "█"];
const HEAT_EMPTY = "·";

function scoreColor(score, text) {
  if (score >= 85) return C.green(text);
  if (score >= 70) return C.cyan(text);
  if (score >= 55) return C.yellow(text);
  return C.red(text);
}

function bar(pct, width = 24, fillChar = "█") {
  const filled = Math.round((Math.max(0, Math.min(100, pct)) / 100) * width);
  return `${fillChar.repeat(filled)}${"░".repeat(width - filled)}`;
}

function fmtNum(n) {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

function relTime(unixSec) {
  const days = Math.floor((Date.now() / 1000 - unixSec) / 86400);
  if (days < 1) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${(days / 365).toFixed(1)}y ago`;
}

function section(title) {
  return `\n${C.bold(C.cyan(`── ${title} `))}${C.dim("─".repeat(Math.max(4, 62 - title.length)))}`;
}

export function renderTerminal(report) {
  const { meta, score, hotspots, contributors, activity, quality, branchesReport } = report;
  const out = [];

  // Header
  out.push("");
  out.push(
    C.bold(`  gitvitals`) +
      C.dim(` — repository health report`) +
      `\n` +
      C.dim(`  ${meta.path}`),
  );
  out.push(
    C.dim(
      `  ${meta.commitCount} commits analyzed · generated ${new Date(meta.analyzedAt).toLocaleString()}`,
    ),
  );

  // Score
  out.push(section("HEALTH SCORE"));
  out.push("");
  out.push(`   ${C.bold(scoreColor(score.total, ` ${score.grade} ${String(score.total).padStart(3)} `))}  ${bar(score.total, 40, score.total >= 55 ? "█" : "▓")}`);
  out.push("");
  for (const comp of score.components) {
    out.push(
      `   ${comp.name.padEnd(16)}${C.dim(String(comp.weight).padStart(2) + "% ")} ${scoreColor(comp.score, bar(comp.score, 20))} ${String(comp.score).padStart(3)}`,
    );
  }

  // Hotspots
  out.push(section("HOTSPOTS — where change concentrates"));
  out.push("");
  if (hotspots.hotspots.length === 0) {
    out.push(C.dim("   No file changes found."));
  }
  const maxRisk = Math.max(1, ...hotspots.hotspots.map((h) => h.riskScore));
  for (const h of hotspots.hotspots.slice(0, 10)) {
    const riskBarPct = (h.riskScore / maxRisk) * 100;
    out.push(
      `   ${h.path.slice(-46).padStart(46)}  ${scoreColor(riskBarPct, bar(riskBarPct, 12, "▓"))} ${String(h.changes).padStart(3)}×  ${fmtNum(h.churn).padStart(5)}±`,
    );
  }
  out.push("");
  out.push(
    C.dim(
      `   ${hotspots.totalFiles} files tracked · top-10 files carry ${hotspots.top10ConcentrationPct}% of total churn` +
        (hotspots.top10ConcentrationPct > 60
          ? ` ${C.yellow("⚠ refactor candidates")}`
          : ""),
    ),
  );

  // Contributors
  out.push(section("CONTRIBUTORS"));
  out.push("");
  const maxCommits = Math.max(1, ...contributors.contributors.map((c) => c.commits));
  for (const c of contributors.contributors.slice(0, 8)) {
    const pct = (c.commits / maxCommits) * 100;
    out.push(
      `   ${c.name.slice(0, 22).padEnd(22)} ${C.magenta(bar(pct, 14, "▮"))} ${String(c.commits).padStart(4)} commits`,
    );
  }
  const bf = contributors.busFactor;
  const bfNote =
    bf <= 2
      ? C.red(`bus factor ${bf} ⚠ knowledge concentrated`)
      : bf >= 5
        ? C.green(`bus factor ${bf}`)
        : C.yellow(`bus factor ${bf}`);
  out.push(
    C.dim(
      `\n   ${contributors.totalContributors} contributors · ${bfNote}` +
        ` · ${fmtNum(contributors.contributors.reduce((s, c) => s + c.additions + c.deletions, 0))}± total`,
    ),
  );

  // Activity
  out.push(section("ACTIVITY"));
  out.push("");
  const heatCounts = activity.heatmap.flat();
  const maxHeat = Math.max(1, ...heatCounts);
  out.push(`   ${C.dim("hour→  ")}${Array.from({ length: 24 }, (_, h) => (h % 3 === 0 ? String(h % 10) : " ")).join("")}`);
  for (let d = 0; d < 7; d++) {
    let row = "";
    for (let hour = 0; hour < 24; hour++) {
      const v = activity.heatmap[d][hour];
      row += v === 0 ? HEAT_EMPTY : HEAT[Math.min(HEAT.length - 1, Math.floor((v / maxHeat) * HEAT.length))];
    }
    out.push(`   ${DAY_NAMES[d]}     ${row}`);
  }
  const { last30, prev30 } = activity.momentum;
  const trend =
    prev30 === 0 && last30 > 0
      ? C.green("▲ new activity")
      : last30 > prev30
        ? C.green(`▲ +${last30 - prev30}`)
        : last30 < prev30
          ? C.red(`▼ ${last30 - prev30}`)
          : C.dim("— flat");
  out.push(
    `\n   last 30d: ${last30} commits (${trend}) · peak: ${DAY_NAMES[activity.peak.day]}s around ${activity.peak.hour}:00`,
  );
  const wkMax = Math.max(1, ...activity.weekly);
  out.push(
    `   weekly:  ${activity.weekly
      .map((w) => {
        const lvl = w === 0 ? 0 : Math.ceil((w / wkMax) * 4);
        return ["·", "▁", "▃", "▅", "█"][lvl];
      })
      .join("")}  ${C.dim("(last " + activity.weekly.length + " weeks)")}`,
  );

  // Commit quality
  out.push(section("COMMIT QUALITY"));
  out.push("");
  out.push(
    `   conventional style  ${bar(quality.conventionalPct, 20)} ${quality.conventionalPct}%\n` +
      `   subject length ok   ${bar(quality.goodSubjectPct, 20)} ${quality.goodSubjectPct}%\n` +
      `   with body           ${bar(quality.bodyPct, 20)} ${quality.bodyPct}%`,
  );
  out.push(C.dim(`\n   avg subject length: ${quality.avgSubjectLen} chars`));
  if (quality.samples.unconventional.length > 0) {
    out.push(C.dim("   e.g. non-conventional:"));
    for (const s of quality.samples.unconventional.slice(0, 3)) {
      out.push(C.dim(`     ${s.hash}  "${s.subject.slice(0, 50)}"`));
    }
  }

  // Branches
  out.push(section("BRANCHES"));
  out.push("");
  const b = branchesReport.summary;
  out.push(
    `   ${b.total} local branches — ${C.green(`${b.fresh} fresh`)} · ${C.yellow(`${b.aging} aging`)} · ${C.red(`${b.stale} stale (>90d)`)}\n`,
  );
  for (const br of branchesReport.stalest.slice(0, 5)) {
    out.push(`   ${C.red("●")} ${br.isCurrent ? C.bold(br.name) : br.name}  ${C.dim(`last commit ${relTime(br.lastCommit)}`)}`);
  }

  // Footer
  out.push(section(""));
  out.push(
    C.dim(`   Export: gitvitals html -o report.html · JSON: gitvitals analyze --json\n`),
  );

  return out.join("\n");
}
