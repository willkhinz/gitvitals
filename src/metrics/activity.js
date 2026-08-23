const DAY = 86400;

/**
 * Activity analytics: weekday x hour heatmap, weekly trend, momentum.
 */
export function computeActivity(commits, { weeks = 12 } = {}) {
  const heatmap = Array.from({ length: 7 }, () => new Array(24).fill(0));

  for (const c of commits) {
    const d = new Date(c.timestamp * 1000);
    heatmap[d.getDay()][d.getHours()] += 1;
  }

  let peakDay = 0;
  let peakHour = 0;
  let peakCount = 0;
  for (let day = 0; day < 7; day++) {
    for (let hour = 0; hour < 24; hour++) {
      if (heatmap[day][hour] > peakCount) {
        peakCount = heatmap[day][hour];
        peakDay = day;
        peakHour = hour;
      }
    }
  }

  // Weekly buckets ending "now".
  const nowSec = Math.floor(Date.now() / 1000);
  const currentWeekStart = Math.floor((nowSec - (weeks - 1) * 7 * DAY) / (7 * DAY)) * 7 * DAY;
  const weekly = new Array(weeks).fill(0);
  for (const c of commits) {
    const idx = Math.floor((c.timestamp - currentWeekStart) / (7 * DAY));
    if (idx >= 0 && idx < weeks) weekly[idx] += 1;
  }

  const last30End = nowSec;
  const last30Start = nowSec - 30 * DAY;
  const prev30Start = nowSec - 60 * DAY;
  let last30 = 0;
  let prev30 = 0;
  for (const c of commits) {
    if (c.timestamp > last30Start && c.timestamp <= last30End) last30 += 1;
    else if (c.timestamp > prev30Start && c.timestamp <= last30Start) prev30 += 1;
  }

  return {
    heatmap,
    weekly,
    peak: { day: peakDay, hour: peakHour, count: peakCount },
    momentum: { last30, prev30 },
  };
}
