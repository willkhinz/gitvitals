/**
 * Contributor analytics + bus factor (how many people carry >=50% of commits).
 */
export function computeContributors(commits, { top = 10 } = {}) {
  const byKey = new Map();

  for (const c of commits) {
    const key = (c.authorEmail || c.authorName).toLowerCase();
    const entry = byKey.get(key) ?? {
      key,
      names: new Set(),
      commits: 0,
      additions: 0,
      deletions: 0,
      files: new Set(),
      firstCommit: c.timestamp,
      lastCommit: c.timestamp,
    };
    entry.names.add(c.authorName);
    entry.commits += 1;
    for (const f of c.files) {
      entry.additions += f.add;
      entry.deletions += f.del;
      entry.files.add(f.path);
    }
    entry.firstCommit = Math.min(entry.firstCommit, c.timestamp);
    entry.lastCommit = Math.max(entry.lastCommit, c.timestamp);
    byKey.set(key, entry);
  }

  const all = [...byKey.values()].map((e) => ({
    name: [...e.names].sort((a, b) => a.localeCompare(b))[0] ?? e.key,
    commits: e.commits,
    additions: e.additions,
    deletions: e.deletions,
    fileCount: e.files.size,
    firstCommit: e.firstCommit,
    lastCommit: e.lastCommit,
  }));
  all.sort((a, b) => b.commits - a.commits);

  // Bus factor: minimum number of contributors covering >=50% of all commits.
  let busFactor = 0;
  if (all.length > 0) {
    const total = all.reduce((s, c) => s + c.commits, 0);
    let acc = 0;
    for (const c of all) {
      busFactor += 1;
      acc += c.commits;
      if (acc / total >= 0.5) break;
    }
  }

  return { totalContributors: all.length, busFactor, contributors: all.slice(0, top), all };
}
