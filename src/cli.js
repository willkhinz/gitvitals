#!/usr/bin/env node
import { analyze } from "./analyze.js";
import { renderTerminal } from "./report/terminal.js";
import { renderHtml } from "./report/html.js";
import { GitVitalsError } from "./errors.js";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pkg = require("../package.json");

const HELP = `
  gitvitals v${pkg.version} — local-first repository health analytics

  Usage
    $ gitvitals [command] [path] [options]

  Commands
    analyze <path>     Full health report in the terminal (default)
    html [path]        Write a self-contained HTML report
    branches [path]    Branch staleness report only

  Options
    --since <date>     Limit analysis to commits after this date (e.g. --since=2025-01-01)
    --json             Output raw JSON instead of the rendered report
    -o, --out <file>   Output file for html command (default: ./gitvitals-report.html)
    --no-color         Disable colored output
    -h, --help         Show this help
    -v, --version      Show version

  Examples
    $ gitvitals                          # report for current directory
    $ gitvitals analyze ~/work/api       # report for another repo
    $ gitvitals html -o report.html      # export shareable HTML report
    $ gitvitals --since=3.months.ago     # last quarter only
`;

function parseArgs(argv) {
  const opts = { _: [], json: false, color: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") opts.json = true;
    else if (a === "--no-color" || process.env.NO_COLOR) opts.color = false;
    else if (a === "-o" || a === "--out") opts.out = argv[++i];
    else if (a.startsWith("--out=")) opts.out = a.slice(6);
    else if (a === "--since") opts.since = argv[++i];
    else if (a.startsWith("--since=")) opts.since = a.slice(8);
    else if (a === "-h" || a === "--help") opts.help = true;
    else if (a === "-v" || a === "--version") opts.version = true;
    else if (!a.startsWith("-")) opts._.push(a);
    else {
      throw new GitVitalsError(`Unknown option: ${a}`, { exitCode: 2 });
    }
  }
  return opts;
}

export async function run(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    console.error(`gitvitals: ${e.message}`);
    process.exitCode = e.exitCode ?? 1;
    return;
  }

  if (opts.version) {
    console.log(pkg.version);
    return;
  }
  if (opts.help || opts._.length === 0) {
    console.log(HELP);
    return;
  }

  const command = ["analyze", "html", "branches"].includes(opts._[0]) ? opts._[0] : "analyze";
  const repoPath =
    command === "analyze" && !opts._[0].startsWith("-") ? (opts._[0] ?? ".") : (opts._[1] ?? ".");
  // If first arg was not a known command it IS the path.
  const pathArg = ["analyze", "html", "branches"].includes(opts._[0]) ? (opts._[1] ?? ".") : (opts._[0] ?? ".");

  try {
    const target = pathArg === "." ? process.cwd() : pathArg;

    if (opts.json) {
      const report = await analyze(target, { since: opts.since });
      console.log(JSON.stringify(report, null, 2));
      return;
    }

    if (command === "html") {
      const report = await analyze(target, { since: opts.since });
      const outPath = opts.out ?? "gitvitals-report.html";
      const { writeFileSync } = await import("node:fs");
      writeFileSync(outPath, renderHtml(report));
      console.log(
        `\n  ✓ HTML report written to ${outPath} (${report.meta.commitCount} commits analyzed)\n`,
      );
      return;
    }

    if (command === "branches") {
      const { collectBranches, isRepo } = await import("./git.js");
      const { computeBranches } = await import("./metrics/branches.js");
      if (!(await isRepo(target))) {
        throw new GitVitalsError(`"${target}" is not inside a git repository.`);
      }
      const report = computeBranches(await collectBranches(target));
      console.log(renderTerminal({ ...emptyReport(), branchesReport: report }));
      return;
    }

    const report = await analyze(target, { since: opts.since });
    console.log(renderTerminal(report));
  } catch (e) {
    console.error(`\n  ✗ gitvitals: ${e.message}`);
    if (e.hint) console.error(`    ${e.hint}`);
    console.error("");
    process.exitCode = e instanceof GitVitalsError ? (e.exitCode ?? 1) : 1;
  }
}

function emptyReport() {
  return {
    meta: { path: "", analyzedAt: new Date().toISOString(), commitCount: 0 },
    score: { total: 0, grade: "-", components: [] },
    hotspots: { totalFiles: 0, totalChurn: 0, top10ConcentrationPct: 0, hotspots: [] },
    contributors: { totalContributors: 0, busFactor: 0, contributors: [], all: [] },
    activity: { heatmap: [], weekly: [], peak: { day: 0, hour: 0, count: 0 }, momentum: {} },
    quality: { total: 0, conventionalPct: 0, goodSubjectPct: 0, bodyPct: 0, avgSubjectLen: 0, samples: {} },
  };
}
