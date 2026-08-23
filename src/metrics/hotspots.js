/**
 * Hotspot analysis: files that change often AND carry large churn are where
 * bugs and refactoring cost concentrate (CodeScene-style, local & free).
 *
 * riskScore = sqrt(churn) * changeCount rewards both dimensions while
 * dampening a single huge-but-rare rewrite.
 */
export function computeHotspots(commits, { top = 15 } = {}) {
  const byPath = new Map();

  for (const commit of commits) {
    const seen = new Set();
    for (const f of commit.files) {
      if (!f.path || seen.has(f.path)) continue;
      seen.add(f.path);
      const entry = byPath.get(f.path) ?? {
        path: f.path,
        changes: 0,
        additions: 0,
        deletions: 0,
        authors: new Set(),
      };
      entry.changes += 1;
      entry.additions += f.add;
      entry.deletions += f.del;
      entry.authors.add(commit.authorEmail || commit.authorName);
      byPath.set(f.path, entry);
    }
  }

  for (const entry of byPath.values()) {
    entry.churn = entry.additions + entry.deletions;
    entry.authorCount = entry.authors.size;
    entry.riskScore = Math.round(Math.sqrt(entry.churn) * entry.changes);
  }

  const all = [...byPath.values()];
  const totalChurn = all.reduce((s, e) => e.churn, 0);
  const sorted = [...all].sort((a, b) => b.riskScore - a.riskScore);

  const topChurn = sorted.slice(0, 10).reduce((s, e) => s + e.churn, 0);
  const concentrationPct = totalChurn > 0 ? Math.round((topChurn / totalChurn) * 100) : 0;

  return {
    totalFiles: all.length,
    totalChurn,
    top10ConcentrationPct: concentrationPct,
    hotspots: sorted.slice(0, top),
  };
}
