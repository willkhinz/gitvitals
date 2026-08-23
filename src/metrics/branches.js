const DAY = 86400;

/**
 * Branch staleness report for local branches.
 */
export function computeBranches(branches, nowSec = Math.floor(Date.now() / 1000)) {
  const enriched = branches
    .map((b) => {
      const ageDays = Math.max(0, Math.floor((nowSec - b.lastCommit) / DAY));
      return { ...b, ageDays };
    })
    .sort((a, b) => a.ageDays - b.ageDays);

  const nonCurrent = enriched.filter((b) => !b.isCurrent);
  const stale = nonCurrent.filter((b) => b.ageDays > 90);
  const aging = nonCurrent.filter((b) => b.ageDays > 30 && b.ageDays <= 90);
  const fresh = nonCurrent.filter((b) => b.ageDays <= 30);

  const stalePct = nonCurrent.length > 0 ? stale.length / nonCurrent.length : 0;

  return {
    branches: enriched,
    summary: {
      total: enriched.length,
      fresh: fresh.length,
      aging: aging.length,
      stale: stale.length,
      stalePct,
    },
    stalest: [...nonCurrent].sort((a, b) => b.ageDays - a.ageDays).slice(0, 5),
  };
}
