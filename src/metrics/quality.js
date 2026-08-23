const CONVENTIONAL_RE =
  /^(feat|fix|chore|docs|style|refactor|perf|test|build|ci|revert|merge|release)(\([^)]+\))?!?:\s/i;

/**
 * Commit message quality heuristics (no AI, fully local):
 * - conventional-commit style prefixes
 * - subject length in a sane range
 * - descriptive body present
 */
export function computeQuality(commits) {
  if (commits.length === 0) {
    return {
      total: 0,
      conventionalPct: 0,
      goodSubjectPct: 0,
      bodyPct: 0,
      avgSubjectLen: 0,
      samples: { unconventional: [] },
    };
  }

  let conventional = 0;
  let goodSubject = 0;
  let withBody = 0;
  let subjectLenSum = 0;
  const unconventional = [];

  for (const c of commits) {
    const s = c.subject.trim();
    const isConventional = CONVENTIONAL_RE.test(s);
    if (isConventional) conventional += 1;
    else if (unconventional.length < 5 && !/^(Merge|Revert)\b/.test(s)) {
      unconventional.push({ hash: c.hash.slice(0, 8), subject: s });
    }

    const len = s.length;
    subjectLenSum += len;
    if (len >= 10 && len <= 72) goodSubject += 1;
    if (c.body.length > 0) withBody += 1;
  }

  const n = commits.length;
  return {
    total: n,
    conventionalPct: Math.round((conventional / n) * 100),
    goodSubjectPct: Math.round((goodSubject / n) * 100),
    bodyPct: Math.round((withBody / n) * 100),
    avgSubjectLen: Math.round(subjectLenSum / n),
    samples: { unconventional },
  };
}

export function qualityScore(q) {
  if (q.total === 0) return 0;
  return Math.round(0.5 * q.conventionalPct + 0.3 * q.goodSubjectPct + 0.2 * q.bodyPct);
}
