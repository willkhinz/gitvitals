import { collectCommits, collectBranches, isRepo } from "./git.js";
import { computeHotspots } from "./metrics/hotspots.js";
import { computeContributors } from "./metrics/contributors.js";
import { computeActivity } from "./metrics/activity.js";
import { computeQuality } from "./metrics/quality.js";
import { computeBranches } from "./metrics/branches.js";
import { computeScore } from "./score.js";

/**
 * Full repository analysis. Pure data in / data out — rendering happens
 * separately (terminal or HTML), JSON export uses this object directly.
 */
export async function analyze(repoPath, { since, weeks = 12, topFiles = 15 } = {}) {
  if (!(await isRepo(repoPath))) {
    const err = new Error(`"${repoPath}" is not inside a git repository.`);
    err.hint = "Run gitvitals from within a repo, or pass a path: gitvitals analyze <path>";
    throw err;
  }

  const commits = await collectCommits(repoPath, { since });
  const branches = await collectBranches(repoPath);

  const hotspots = computeHotspots(commits, { top: topFiles });
  const contributors = computeContributors(commits);
  const activity = computeActivity(commits, { weeks });
  const quality = computeQuality(commits);
  const branchesReport = computeBranches(branches);
  const score = computeScore({ quality, contributors, hotspots, activity, branchesReport });

  return {
    meta: {
      path: repoPath,
      analyzedAt: new Date().toISOString(),
      commitCount: commits.length,
      firstCommit: commits.length ? commits[commits.length - 1].timestamp : null,
      lastCommit: commits.length ? commits[0].timestamp : null,
      since: since ?? null,
    },
    score,
    hotspots,
    contributors,
    activity,
    quality,
    branchesReport,
  };
}
