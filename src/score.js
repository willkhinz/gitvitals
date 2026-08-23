import { qualityScore } from "./metrics/quality.js";

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v)));

/**
 * Composite 0-100 health score with weighted components.
 * Weights: hygiene 25, bus factor 20, churn balance 20, momentum 15,
 * consistency 10, branch hygiene 10.
 */
export function computeScore({ quality, contributors, hotspots, activity, branchesReport }) {
  const commitHygiene = qualityScore(quality);

  const busFactor = clamp(((contributors.busFactor - 1) / 4) * 100);
  const busFactorValue = contributors.busFactor;

  const churnBalance =
    hotspots.totalChurn === 0
      ? 100
      : clamp(100 - Math.max(0, hotspots.top10ConcentrationPct - 40) * 1.66);

  const { last30, prev30 } = activity.momentum;
  let momentum;
  if (last30 > 0 && prev30 === 0) momentum = 90;
  else if (last30 === 0 && prev30 === 0) momentum = 25;
  else momentum = clamp((last30 / prev30) * 80);

  const weekly = activity.weekly.filter((w, i, a) => !(w === 0 && i === a.length - 1));
  const mean = weekly.length ? weekly.reduce((s, w) => s + w, 0) / weekly.length : 0;
  const variance = weekly.length
    ? weekly.reduce((s, w) => s + (w - mean) ** 2, 0) / weekly.length
    : 0;
  const cv = mean > 0 ? Math.sqrt(variance) / mean : 0;
  const consistency = mean === 0 ? 0 : clamp(100 - cv * 50);

  const nonCurrentTotal = Math.max(
    0,
    branchesReport.summary.total - (branchesReport.branches.some((b) => b.isCurrent) ? 1 : 0),
  );
  const staleRatio = nonCurrentTotal > 0 ? branchesReport.summary.stale / nonCurrentTotal : 0;
  const branchHygiene = clamp(100 - staleRatio * 150);

  const components = [
    { name: "Commit Hygiene", weight: 25, score: commitHygiene },
    { name: "Bus Factor", weight: 20, score: busFactor },
    { name: "Churn Balance", weight: 20, score: churnBalance },
    { name: "Momentum", weight: 15, score: momentum },
    { name: "Consistency", weight: 10, score: consistency },
    { name: "Branch Hygiene", weight: 10, score: branchHygiene },
  ];

  const total = components.reduce((s, c) => s + c.score * c.weight, 0) / 100;
  return {
    total: Math.round(total),
    grade: gradeFor(total),
    components,
    detail: { busFactor: busFactorValue },
  };
}

function gradeFor(score) {
  if (score >= 85) return "A";
  if (score >= 70) return "B";
  if (score >= 55) return "C";
  if (score >= 40) return "D";
  return "F";
}
